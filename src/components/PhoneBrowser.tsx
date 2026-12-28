"use client";
import { MoreRow } from "@/components/MoreRow";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { facetDefs, facetValue, isSort, PAGE_SIZE, SORT_FNS, SORTS, unpackGrid, type GridFile, type GridItem, type GridProps } from "@/lib/browse";
import { categoryById } from "@/lib/categories";
import { search } from "@/lib/search";
import { FilterIcon, SearchIcon } from "./icons";
import { WallView } from "./list/WallView";
import { PhoneCard } from "./PhoneCard";
import { RegionTag } from "./RegionTag";
import { useRegion } from "@/lib/use-region";

type Band = [string, number | undefined, number | undefined];
const PRICE_BANDS: Record<string, Band[]> = {
  default: [
    ["Under $300", undefined, 300],
    ["$300 – $700", 300, 700],
    ["$700 – $1,200", 700, 1200],
    ["$1,200 – $2,000", 1200, 2000],
    ["$2,000+", 2000, undefined],
  ],
  tvs: [
    ["Under $800", undefined, 800],
    ["$800 – $1,500", 800, 1500],
    ["$1,500 – $3,000", 1500, 3000],
    ["$3,000 – $5,000", 3000, 5000],
    ["$5,000+", 5000, undefined],
  ],
  monitors: [
    ["Under $250", undefined, 250],
    ["$250 – $500", 250, 500],
    ["$500 – $1,000", 500, 1000],
    ["$1,000+", 1000, undefined],
  ],
  "graphics-cards": [
    ["Under $500", undefined, 500],
    ["$500 – $1,000", 500, 1000],
    ["$1,000 – $2,000", 1000, 2000],
    ["$2,000+", 2000, undefined],
  ],
  small: [
    ["Under $100", undefined, 100],
    ["$100 – $250", 100, 250],
    ["$250 – $500", 250, 500],
    ["$500 – $1,000", 500, 1000],
    ["$1,000+", 1000, undefined],
  ],
  laptops: [
    ["Under $800", undefined, 800],
    ["$800 – $1,500", 800, 1500],
    ["$1,500 – $2,500", 1500, 2500],
    ["$2,500+", 2500, undefined],
  ],
};
const STORAGE = [128, 256, 512, 1024];
/** Categories where most products cost under $500, so price bands start lower. */
const SMALL_TICKET = new Set(["headphones", "speakers", "ssds", "ram", "routers", "printers", "cpus", "motherboards", "smartwatches", "soundbars"]);

/**
 * Full lists by URL, kept for the visit. `lists` is read during render, so a grid that mounts
 * again (back to a category already seen) has its list at once instead of flashing a skeleton.
 */
const lists = new Map<string, GridItem[]>();
const loading = new Map<string, Promise<GridItem[]>>();
function loadList(src: string): Promise<GridItem[]> {
  let p = loading.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => {
        if (!r.ok) throw new Error(`${src}: ${r.status}`);
        return r.json() as Promise<GridFile>;
      })
      .then((file) => {
        const items = unpackGrid(file);
        lists.set(src, items);
        return items;
      })
      .catch((e) => {
        loading.delete(src);
        throw e;
      });
    loading.set(src, p);
  }
  return p;
}

type Params = Pick<URLSearchParams, "get" | "toString">;
const NO_PARAMS: Params = new URLSearchParams();
type Props = GridProps & { fixedBrand?: string; category?: string; showCategory?: boolean; midAd?: React.ReactNode };

/** The page's ad row (midAd) goes after this many cards. */
export const MID_AD_AFTER = 8;

/**
 * The product grid with its filters. A prerendered page can't know its query string, so
 * useSearchParams() sends the server to the Suspense fallback: the same grid in its default view
 * (first page, most compared first), which is what crawlers and the first paint get. The browser
 * then renders it with the real query string. On a filtered deep link (/phones?max=500) the root
 * layout's head script marks <html class="gq"> before first paint, and globals.css shows the
 * fallback's skeleton instead of its unfiltered cards, so nobody sees the wrong products first.
 */
export function PhoneBrowser(props: Props) {
  return (
    <Suspense fallback={<Browser {...props} params={NO_PARAMS} fallback />}>
      <WithParams {...props} />
    </Suspense>
  );
}

function WithParams(props: Props) {
  const params = useSearchParams();
  return <Browser {...props} params={params} />;
}

function Browser({ initial, total, options, src, fixedBrand, category = "phones", showCategory, midAd, params, fallback }: Props & { params: Params; fallback?: boolean }) {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState(false);
  useEffect(() => {
    if (panel) sheet.current?.showModal();
  }, [panel]);
  // Big categories have thousands of products: render a page at a time.
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [, setLoadedCount] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);

  const full = src ? lists.get(src) : undefined;
  const phones = full ?? initial;
  const complete = !!full || !src || initial.length >= total;

  const q = params.get("q") ?? "";
  const region = useRegion();
  const brandParam = params.get("brand") ?? "";
  const brands = useMemo(() => brandParam.split(",").filter(Boolean), [brandParam]);
  const min = params.get("min") ? Number(params.get("min")) : undefined;
  const max = params.get("max") ? Number(params.get("max")) : undefined;
  const storage = params.get("storage") ? Number(params.get("storage")) : undefined;
  const fold = params.get("fold") === "1";
  const only5g = params.get("5g") === "1";
  const stock = params.get("stock") === "1";
  const multi = params.get("multi") === "1";
  const catParam = params.get("cat") ?? "";
  const sortParam = params.get("sort") ?? "";
  // Only a sort we offer; anything else (?sort=valueOf included) is the default for the view.
  const sort = isSort(sortParam) ? sortParam : q ? "relevance" : "popular";
  const defs = facetDefs(category);
  const facetParam = (key: string) => `f.${key.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const facetSel = useMemo(
    () => Object.fromEntries(defs.map((f) => [f.key, params.get(facetParam(f.key))?.split("|").filter(Boolean) ?? []])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params, category],
  );

  // Only the address changes: Next.js hands it to useSearchParams, and no request goes out for a page we already have. It is read from the
  // address bar, not from the last render, so two quick taps never lose the first one.
  const show = (next: URLSearchParams) => window.history.replaceState(null, "", `${pathname}${next.size ? `?${next}` : ""}`);
  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    show(next);
  };
  // The box shows what was typed at once; the address (and so `q`) follows. Anything else that changes `q` fills it.
  const box = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState(q);
  useEffect(() => {
    if (document.activeElement !== box.current) setTyped(q);
  }, [q]);

  // /brands/sony#cat=headphones (the menu's and the category pages' brand links) is the same list as ?cat=headphones. The link
  // carries a fragment so crawlers may follow it to the brand page; here it becomes the ordinary filter.
  useEffect(() => {
    const apply = () => {
      const m = /^#cat=([a-z0-9-]+)$/.exec(window.location.hash);
      if (m) set({ cat: m[1] });
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const results = useMemo(() => {
    let r = q ? search(phones, q, 500) : phones;
    r = r.filter(
      (p) =>
        (!brands.length || brands.includes(p.brand)) &&
        (min === undefined || p.bestPrice >= min) &&
        (max === undefined || p.bestPrice <= max) &&
        (!storage || p.storages.some((s) => s >= storage)) &&
        (!fold || p.foldable) &&
        (!only5g || p.network === "5G") &&
        (!stock || p.inStock) &&
        (!multi || p.retailerCount >= 2) &&
        (!catParam || p.category === catParam) &&
        defs.every((f) => !facetSel[f.key]?.length || facetSel[f.key].includes(facetValue(p, f))),
    );
    return sort === "relevance" ? r : [...r].sort(SORT_FNS[sort]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phones, q, brands, min, max, storage, fold, only5g, stock, multi, sort, facetSel, catParam]);

  const active =
    brands.length +
    (min !== undefined || max !== undefined ? 1 : 0) +
    (catParam ? 1 : 0) +
    (storage ? 1 : 0) +
    [fold, only5g, stock, multi].filter(Boolean).length +
    Object.values(facetSel).reduce((n, v) => n + v.length, 0);
  const isPhone = category === "phones";

  // The first page of the default view is `initial` itself; anything else needs the full list.
  const isDefault = !q && !active && sort === "popular";
  const needAll = !complete && (!isDefault || limit > initial.length);
  const attempt = `${src}|${needAll}`;
  useEffect(() => {
    if (complete || !src || failed === attempt) return;
    let live = true;
    const go = () => loadList(src).then(
      (items) => live && setLoadedCount(items.length),
      () => live && setFailed(attempt),
    );
    if (needAll) {
      go();
      return () => {
        live = false;
      };
    }
    // Otherwise as soon as the page is idle, so the next filter, sort or "Show more" is instant.
    // (Safari has no requestIdleCallback.)
    const idle = typeof window.requestIdleCallback === "function";
    const id = idle ? window.requestIdleCallback(go, { timeout: 4000 }) : window.setTimeout(go, 1500);
    return () => {
      live = false;
      if (idle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, [src, complete, needAll, failed, attempt]);
  // A filtered or sorted view shows nothing until the list arrives, so ask while rendering rather
  // than after the first commit. loadList is idempotent; the effect above takes the answer.
  if (needAll && src && failed !== attempt && typeof window !== "undefined") loadList(src).catch(() => {});
  const waiting = needAll && failed !== attempt;
  const gaveUp = needAll && failed === attempt;
  /** How many products the view holds, when it's known: the full count for the default view before the list arrives. */
  const count = complete || gaveUp ? results.length : isDefault ? total : undefined;

  const bands = PRICE_BANDS[category] ?? (SMALL_TICKET.has(category) ? PRICE_BANDS.small : PRICE_BANDS.default);
  const clear = () => {
    setTyped("");
    show(new URLSearchParams());
  };
  const band = ([label, lo, hi]: Band) => {
    const on = min === lo && max === hi;
    return (
      <button key={label} type="button" className="deck-price" aria-pressed={on} onClick={() => set(on ? { min: undefined, max: undefined } : { min: lo?.toString(), max: hi?.toString() })}>
        {label}
      </button>
    );
  };
  const pickBrand = (b: string) => set({ brand: (brands.includes(b) ? brands.filter((x) => x !== b) : [...brands, b]).join(",") || undefined });
  // The row above the bar: a brand's page sorts by category, every other list by its biggest brands.
  const pills =
    showCategory && options.cats && options.cats.length > 1
      ? options.cats.map(([c, n]) => ({ id: c as string, name: categoryById(c)?.name ?? c, n, on: catParam === c, pick: () => set({ cat: catParam === c ? undefined : c }) }))
      : fixedBrand
        ? []
        : (options.brands ?? []).slice(0, 12).map(([b, n]) => ({ id: b, name: b, n, on: brands.includes(b), pick: () => pickBrand(b) }));

  const filters = (
    <>
      {showCategory && options.cats && options.cats.length > 1 && (
        <Group title="Category">
          <div>
            {options.cats.map(([c, n]) => (
              <button key={c} type="button" className="deck-price" aria-pressed={catParam === c} onClick={() => set({ cat: catParam === c ? undefined : c })}>
                {categoryById(c)?.name ?? c} <small>{n}</small>
              </button>
            ))}
          </div>
        </Group>
      )}
      {!fixedBrand && (
        <Group title="Brand">
          <div>
            {(options.brands ?? []).map(([b, n]) => {
              const on = brands.includes(b);
              return (
                <button key={b} type="button" className="deck-price" aria-pressed={on} onClick={() => pickBrand(b)}>
                  {b} <small>{n}</small>
                </button>
              );
            })}
          </div>
        </Group>
      )}
      <Group title="Price">
        <div>{bands.map(band)}</div>
      </Group>
      {options.facets.map((f) => (
        <Group key={f.key} title={f.label}>
          <div>
            {f.opts.map(([v, n]) => {
              const sel = facetSel[f.key] ?? [];
              const on = sel.includes(v);
              return (
                <button key={v} type="button" className="deck-price" aria-pressed={on} onClick={() => set({ [facetParam(f.key)]: (on ? sel.filter((x) => x !== v) : [...sel, v]).join("|") || undefined })}>
                  {v} <small>{n}</small>
                </button>
              );
            })}
          </div>
        </Group>
      ))}
      {(isPhone || category === "tablets" || category === "ssds") && (
      <Group title="Storage">
        <div>
          {STORAGE.map((s) => (
            <button key={s} type="button" className="deck-price" aria-pressed={storage === s} onClick={() => set({ storage: storage === s ? undefined : String(s) })}>
              {s >= 1024 ? "1TB" : `${s}GB`}+
            </button>
          ))}
        </div>
      </Group>
      )}
      <Group title="Features">
        <div className="!block space-y-1">
          <Toggle label="In stock somewhere" on={stock} onChange={(v) => set({ stock: v ? "1" : undefined })} />
          <Toggle label="Sold by 2+ stores" on={multi} onChange={(v) => set({ multi: v ? "1" : undefined })} />
          {isPhone && <Toggle label="5G only" on={only5g} onChange={(v) => set({ "5g": v ? "1" : undefined })} />}
          {isPhone && <Toggle label="Foldables & flips" on={fold} onChange={(v) => set({ fold: v ? "1" : undefined })} />}
        </div>
      </Group>
    </>
  );

  const grid =
    waiting && !isDefault ? (
      <Skeleton />
    ) : results.length ? (
      <>
        <div className="kit-wall">
          {results.slice(0, limit).flatMap((p, i) => {
            const card = <PhoneCard key={p.href} p={p} priority={i < 4} showCategory={showCategory} />;
            // The page's eBay row after the first eight cards (two rows on a desktop, four on a phone), when more follow.
            return midAd && i === MID_AD_AFTER - 1 && results.length > MID_AD_AFTER ? [card, <div key="mid-ad" className="col-span-full">{midAd}</div>] : [card];
          })}
        </div>
        {(count ?? 0) > limit && (
          <div className="deck-more">
            {waiting ? (
              <button type="button" disabled aria-busy>Loading more…</button>
            ) : (
              <button type="button" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                Show more <span className="text-ink-mute">({((count ?? 0) - limit).toLocaleString()} left)</span>
              </button>
            )}
          </div>
        )}
      </>
    ) : (
      <div className="deck-none">
        <p className="text-lg font-bold text-ink">Nothing matches</p>
        <p className="mt-1">Try fewer filters or a different search.</p>
        <button type="button" className="mt-3" onClick={clear}>Clear search and filters</button>
      </div>
    );

  return (
    <div data-grid-fallback={fallback ? "" : undefined}>
      {pills.length > 1 && (
        <MoreRow>
          <div className="deck-row" role="group" aria-label={showCategory ? "Category" : "Brand"}>
            {pills.map((x) => (
              <button key={x.id} type="button" className="type-pill" aria-pressed={x.on} onClick={x.pick}>
                {x.name} <small>{x.n}</small>
              </button>
            ))}
          </div>
        </MoreRow>
      )}
      <div className="deck-bar">
        <label className="deck-search">
          <SearchIcon className="h-5 w-5 shrink-0" />
          <input
            ref={box}
            type="search"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              set({ q: e.target.value || undefined });
            }}
            placeholder={fixedBrand ? `Search ${fixedBrand}` : "Search by name or model"}
            aria-label={fixedBrand ? `Search ${fixedBrand}` : "Search by name or model"}
          />
        </label>
        <div className="deck-steps">
          {bands.slice(0, 2).map(band)}
          <button type="button" className="deck-price" aria-pressed={stock} onClick={() => set({ stock: stock ? undefined : "1" })}>In stock</button>
          <button type="button" className="deck-all" aria-haspopup="dialog" onClick={() => setPanel(true)}>
            <FilterIcon /> {active > 0 ? `Filters · ${active}` : "All filters"}
          </button>
        </div>
      </div>
      <div className="deck-status">
        <p role="status">
          {count === undefined ? (
            <>Loading all {total} products…</>
          ) : fallback ? (
            <>
              <span data-unfiltered><b>{count.toLocaleString()}</b> {count === 1 ? "product" : "products"}</span>
              <span data-filtered-only>Loading products…</span>
            </>
          ) : (
            <>
              <b>{count.toLocaleString()}</b> {count === 1 ? "product" : "products"}
              <RegionTag region={region} className="ml-3" />
            </>
          )}
          {(active > 0 || q) && count !== 0 && <button type="button" onClick={clear}>Clear filters</button>}
        </p>
        <div>
          <select value={sort === "relevance" ? "popular" : sort} onChange={(e) => set({ sort: e.target.value === "popular" ? undefined : e.target.value })} className="deck-sort" aria-label="Sort">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <WallView />
        </div>
      </div>
      {gaveUp && (
        <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
          <span className="text-ink-soft">Couldn&apos;t load all {total} products, so this only covers the first {initial.length}.</span>
          <button className="font-semibold text-brand hover:underline" onClick={() => setFailed(null)}>Try again</button>
        </div>
      )}
      <div className="deck-list">
        {fallback ? (
          <>
            <div data-unfiltered>{grid}</div>
            <div data-filtered-only>
              <Skeleton />
            </div>
          </>
        ) : (
          grid
        )}
      </div>

      {panel && (
        <dialog ref={sheet} className="deck-sheet" aria-label="Filters" onClose={() => setPanel(false)} onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}>
          <div className="deck-panel">
            <div className="deck-top">
              <p>Filters</p>
              {active > 0 ? <button type="button" onClick={() => show(new URLSearchParams(q ? { q } : {}))}>Clear all</button> : <button type="button" onClick={() => sheet.current?.close()}>Close</button>}
            </div>
            {filters}
            <div className="deck-done">
              <button type="button" className="btn-primary" onClick={() => sheet.current?.close()}>{count === undefined ? "Show results" : `Show ${count.toLocaleString()} ${count === 1 ? "product" : "products"}`}</button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}

/** Stands in for the grid while a filtered or sorted view waits for the full list. */
function Skeleton() {
  return (
    <div className="kit-wall" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="kit">
          <div className="kit-i animate-pulse" />
          <div className="kit-b space-y-2">
            <div className="h-4 w-2/3 animate-pulse rounded bg-bg-sunk" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-bg-sunk" />
            <div className="h-6 w-2/5 animate-pulse rounded bg-bg-sunk" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className="flex min-h-[2.5rem] w-full items-center justify-between text-sm" onClick={() => onChange(!on)} role="switch" aria-checked={on}>
      <span className="text-ink-soft">{label}</span>
      <span className={`relative h-5 w-9 rounded-full transition ${on ? "bg-brand" : "bg-line"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

"use client";
// A small region switch for the places a visitor reads prices: under a list page's title, above an item's price rows, in the quick view and in the
// footer (owner, 2027-01-02: "there should be some more small areas that helps the users switch regions in our websites").
// It goes where the header's menu goes (lib/region-target.ts) and remembers the pick. The countries are the live ones the root layout names
// (data-regions): one added or dropped needs no change here.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { isNeutralPath, REGION_IDS, REGIONS, type RegionId } from "@/lib/region";
import { regionTarget } from "@/lib/region-target";
import { rememberRegion, useRegion } from "@/lib/use-region";
import { Flag } from "./Flag";

/** Which of the small switches was used (GA4 region_line). Best-effort. */
function told(to: string, place: string) {
  try {
    (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.("event", "region_line", { to, place });
  } catch {
    /* blocked */
  }
}

/** The flag and name of the region, with the browser's own menu laid over them: 44px to a finger, 32px to the eye. */
function Pill({ place, flag, name, value, options, onPick }: { place: string; flag: ReactNode; name: string; value: string; options: { id: string; name: string }[]; onPick: (to: string) => void }) {
  return (
    <label data-region-select={place} title="Change region" className="relative inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold normal-case tracking-normal transition-colors border-line bg-bg-card text-ink focus-within:border-brand hover:border-brand/50">
      {flag}
      {name}
      <svg viewBox="0 0 20 20" width="12" height="12" className="text-ink-mute" aria-hidden="true">
        <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <select
        aria-label="Change region"
        value={value}
        onChange={(e) => {
          told(e.target.value, place);
          onPick(e.target.value);
        }}
        className="absolute inset-x-0 -inset-y-1.5 w-full cursor-pointer text-base opacity-0"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** path: the product a quick view shows, else the page itself. */
export function RegionSelect({ place, path }: { place: string; path?: string }) {
  const router = useRouter();
  const page = usePathname() ?? "/";
  const region = useRegion();
  const [live, setLive] = useState<RegionId[]>([region]);
  useEffect(() => {
    const named = (document.documentElement.dataset.regions ?? "").split(" ");
    setLive(REGION_IDS.filter((r) => named.includes(r)));
  }, []);
  const from = path ?? page;
  const go = (to: string) => {
    rememberRegion(to as RegionId);
    // A page of no country (about, guides) has no other address: it reads the remembered country again.
    if (isNeutralPath(from)) window.location.reload();
    else router.push(regionTarget(from, to as RegionId));
  };
  const options = (live.includes(region) ? live : [region, ...live]).map((r) => ({ id: r, name: REGIONS[r].name }));
  return <Pill place={place} flag={<Flag code={region} />} name={REGIONS[region].name} value={region} options={options} onPick={go} />;
}

/** "Your region" on a list and in the footer, "Prices for" above a product's rows. */
export function RegionLine({ place = "list", className = "mt-3" }: { place?: "list" | "prices" | "footer"; className?: string }) {
  return (
    <div data-region-line={place} className={`flex min-h-8 items-center gap-2 text-sm text-ink-mute ${className}`}>
      <span>{place === "prices" ? "Prices for" : "Your region"}</span>
      <RegionSelect place={place} />
    </div>
  );
}

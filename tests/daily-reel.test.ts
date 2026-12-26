// The daily reel (social/reels): what it is about rotates by week, how it looks never repeats, and every story only
// says what the data backs (owner, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error plain ESM script, no types
import { pickLook, weekPlan, season, lookKey } from "../social/reels/looks.mjs";
// @ts-expect-error plain ESM script, no types
import { dealsFrom, trendFrom, storesFrom, moversFrom } from "../social/reels/data-rift.mjs";

const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 86400000).toISOString().slice(0, 10));

test("a look is never used twice, and the skin, cover and chart change every day", () => {
  for (const account of ["empire", "rift"]) {
    const history: { day: string; key: string; format: string }[] = [];
    for (const day of days("2026-11-30", 200)) {
      const format = ["deals", "trend", "stores"][history.length % 3];
      const look = pickLook({ account, day, format, history });
      assert.ok(!history.some((h) => h.key === look.key), `${account} ${day} reused ${look.key}`);
      const prev = history.at(-1)?.key.split("|");
      if (prev) {
        assert.notEqual(look.skin, prev[0].split(".")[0]);
        assert.notEqual(look.cover, prev[1]);
        assert.notEqual(look.chart, prev[2]);
      }
      assert.equal(look.key, lookKey(look));
      history.push({ day, key: look.key, format });
    }
  }
});

test("the same day picks the same look (a rerun posts the same reel)", () => {
  const a = pickLook({ account: "rift", day: "2026-12-03", format: "deals", history: [] });
  const b = pickLook({ account: "rift", day: "2026-12-03", format: "deals", history: [] });
  assert.deepEqual(a, b);
});

test("the week's formats: every format each week, never two days running, reshuffled weekly", () => {
  const formats = ["deals", "trend", "stores", "movers", "gifts"];
  let prev = "";
  const weeks = new Set<string>();
  for (const day of days("2026-11-30", 364)) {
    const { today, order } = weekPlan("rift", day, formats);
    assert.ok(formats.includes(today));
    assert.notEqual(today, prev, `${day} repeats ${prev}`);
    assert.equal(new Set(order).size, formats.length);
    prev = today;
    if (new Date(day).getUTCDay() === 1) weeks.add(order.join(","));
  }
  assert.ok(weeks.size > 20, "the order changes from week to week");
});

test("seasons: Black Friday, Christmas gifts, Boxing Day, then nothing", () => {
  assert.equal(season("2026-11-29").id, "blackfriday");
  assert.equal(season("2026-12-10").id, "christmas");
  assert.equal(season("2026-12-26").id, "boxing");
  assert.equal(season("2026-03-10").id, "none");
});

test("deals: 15-60% under the median, with a photo, one market, 2+", () => {
  const item = (region: string, savingPct: number, title: string) => ({ kind: "deal", region, title, image: "x", cents: 100 - savingPct, refCents: 100, savingPct, currency: "USD", store: "S" });
  const got = dealsFrom({ items: [item("US", 70, "a"), item("US", 40, "b"), item("US", 20, "c"), item("US", 10, "d"), item("AU", 30, "e")] });
  assert.equal(got.region, "US");
  assert.deepEqual(got.deals.map((d: { title: string }) => d.title), ["b", "c"]);
  assert.equal(dealsFrom({ items: [item("US", 40, "b")] }), null);
});

test("trend: 20+ days of one product, no jump of 25% in a day", () => {
  const file = (d: number, v: number, w = v) => ({ day: `2026-11-${String(d).padStart(2, "0")}`, prices: { "RAD|Booster Box": { US: v }, "VEN|Booster Box": { US: w } } });
  const smooth = Array.from({ length: 25 }, (_, i) => file(i + 1, 10000 + i * 100, i === 12 ? 20000 : 9000));
  const t = trendFrom(smooth, "2026-11-25");
  assert.equal(t.product, "Radiance Booster Box");
  assert.equal(t.first, 10000);
  assert.equal(t.now, 12400);
  assert.equal(trendFrom(smooth.slice(0, 10), "2026-11-10"), null);
});

test("stores: 6+ US stores in stock, mismatched listings dropped, the dearest drawn last", () => {
  const l = (retailerName: string, priceCents: number, extra = {}) => ({ groupKey: "RAD|Booster Box", setCode: "RAD", productType: "Booster Box", country: "US", inStock: true, retailerName, priceCents, ...extra });
  const rows = [l("a", 10000), l("b", 10500), l("c", 11000), l("d", 11500), l("e", 12000), l("f", 13000), l("g", 2000), l("h", 9000, { inStock: false })];
  const s = storesFrom(rows);
  assert.equal(s.storeCount, 6);
  assert.equal(s.cheapest, 10000);
  assert.equal(s.dearest, 13000);
  assert.deepEqual(s.rows.map((r: { label: string }) => r.label), ["a", "b", "c", "d", "e", "f"]);
  assert.equal(storesFrom(rows.slice(0, 4)), null);
});

test("movers: US$5+, 10%+, never more than double", () => {
  const cards = ["a", "b", "c", "d", "e"].map((id) => ({ id, name: id, setName: "S", imageUrl: "x" }));
  const now = { day: "2026-11-29", prices: { a: 1500, b: 1200, c: 3000, d: 400, e: 1100 } };
  const before = { day: "2026-11-22", prices: { a: 1000, b: 1000, c: 1000, d: 300, e: 1000 } };
  const m = moversFrom(now, before, cards);
  assert.deepEqual(m.moves.map((x: { title: string }) => x.title), ["a", "b", "e"]);
});

test("TCG Prices' reel: card sites only, Pokémon most often, every link tcgprices.app", async () => {
  // @ts-expect-error plain ESM script, no types
  const tcg = await import("../social/reels/data-tcg.mjs");
  const card = ["dex", "mtg", "rift", "op", "ygo", "lorcana", "gundam", "cyberpunk"];
  for (const id of [...tcg.DEAL_SITES, ...tcg.INSIGHT_SITES]) assert.ok(card.includes(id), id);
  const count = (id: string) => tcg.GAMES.filter((g: { site: string }) => g.site === id).length;
  assert.ok(count("dex") >= count("mtg") && count("mtg") > count("op"));
  // Every big card game gets a turn in every eight game reels, whatever the formats.
  for (const id of ["dex", "mtg", "op", "ygo", "rift", "lorcana"]) assert.ok(count(id) >= 1, id);
  const hist = (n: number) => Array.from({ length: n }, (_, i) => ({ format: ["deals", "gifts", "stores", "insight"][i % 4] }));
  assert.equal(tcg.turn(hist(8)), 6, "insight reels don't use a turn");
  assert.ok(!tcg.DEAL_SITES.includes("gundam"), "model kits are not a card game");
  assert.equal(tcg.BRAND.host, "tcgprices.app");
});

test("TCG Prices' store spread: every big card game in turn, US stores only, 6+ in stock, outliers out", async () => {
  // @ts-expect-error plain ESM script, no types
  const tcg = await import("../social/reels/data-tcg.mjs");
  const lines = new Set(tcg.GAMES.map((g: { line: string }) => g.line));
  for (const l of ["pkm", "mtg", "op", "ygo", "rb", "lor"]) assert.ok(lines.has(l), l);
  const stores = [..."abcdefg"].map((k) => ({ key: k, name: k.toUpperCase(), market: "US" })).concat([{ key: "uk", name: "UK", market: "UK" }]);
  const catalog = { sets: [{ id: 1, line: "pkm", releasedOn: "2026-09-01" }, { id: 2, line: "mtg", releasedOn: "2026-09-01" }],
    products: [{ id: 10, setId: 1, name: "Box", sealedType: "Booster Box", image: "https://x/10_200w.jpg" }] };
  const o = [["a", 10000, 1], ["b", 10500, 1], ["c", 11000, 1], ["d", 11500, 1], ["e", 12000, 1], ["f", 13000, 1], ["g", 99000, 1], ["uk", 5000, 1], ["tcgplayer", 9000, 1], ["b", 9999, 0]];
  const s = tcg.storesFrom({ catalog, stores, prices: { 1: { 10: { o } } } }, "pkm", "2026-11-29");
  assert.equal(s.storeCount, 6, "the 250%-of-median listing, the UK store, TCGplayer and an out-of-stock row are out");
  assert.equal(s.cheapest, 10000);
  assert.equal(s.imgUrl, "https://x/10_in_1000x1000.jpg");
  assert.equal(tcg.storesFrom({ catalog, stores, prices: { 1: { 10: { o } } } }, "mtg", "2026-11-29"), null);
});

// Owner, 2026-12-19: "the automated Instagram posts are a bit spammy". Captions stay short and human.
test("captions: at most three hashtags, no daily boilerplate, no kicker outside gift reels", async () => {
  // @ts-expect-error plain ESM script, no types
  const { caption, ACCOUNTS } = await import("../social/reels/pick.mjs");
  const mk = (day: string, format: string, account = "rift") => ({
    account, day, dateLabel: day, host: "tcgprices.app", season: { kicker: "Christmas gift ideas" },
    story: { format, hook: "48% off. Same box.", sub: "3 real deals today.", captionLines: ["1. Box: $10 at Store"], basis: "US store prices", tags: "#a #b #c #d #e" },
  });
  const seen = new Set<string>();
  for (let d = 1; d <= 28; d++) {
    const day = `2026-12-${String(d).padStart(2, "0")}`;
    const c: string = caption(mk(day, "deals") as any, ACCOUNTS.rift);
    seen.add(c);
    assert.ok((c.match(/#\w+/g) || []).filter((t) => t !== "#ad").length <= 3, `hashtags on ${day}`);
    assert.ok(!/Free, no sign-up|Follow @tcgprices\.app|Which game or box should we price next/.test(c), `boilerplate on ${day}`);
    assert.ok(!c.startsWith("Christmas gift ideas"), "kicker only on gift reels");
    assert.ok(!c.includes("COMPEMP5") || new Date(day + "T00:00:00Z").getUTCDay() === 6, "Cardboard Hero code only on Saturdays");
  }
  assert.ok(seen.size > 10, "captions vary day to day");
  assert.ok(caption(mk("2026-12-19", "gifts", "empire") as any, ACCOUNTS.empire).startsWith("Christmas gift ideas: "), "gift reels keep their kicker");
});

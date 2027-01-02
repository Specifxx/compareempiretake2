# Decisions

## 2026-10-23: Skip builds that can't change the site

Every push to the production branch rebuilt ~10,800 static pages, docs-only commits included.
`scripts/vercel-ignore-build.sh` (vercel.json `ignoreCommand`) now skips non-production builds and
commits touching only docs, README/COST/DECISIONS or `.github/`. Data commits still build, because the
pages are generated from `data/`.

## 2026-10-23: Analytics counts real visitors only

Web Analytics is billed per event. `src/components/SiteAnalytics.tsx` keeps @vercel/analytics but drops
events from localhost, `*.vercel.app` previews, automated browsers, bot user agents and the owner
(`?notrack=1` sets a localStorage flag). It is mounted once, in the root layout.

## 2026-10-23: Block SEO scrapers in robots.txt

SEO-tool and bulk crawlers (Ahrefs, Semrush, MJ12, DotBot, Petal, Bytespider, DataForSeo, BLEX, CCBot,
barkrowler, Seekport) send no visitors. They are disallowed; search engines are not. `/admin` and
`/api/` are disallowed for everyone. robots.txt is advisory, so the Vercel Firewall's bot rules do the
enforcing (see COST.md).

## 2026-10-24: One "buy_click" event per store click

Every outbound store or marketplace link carries `data-buy="<retailer>"` (plus product, price, kind and
rank where known). One capturing listener in `SiteAnalytics.tsx` sends a Vercel Analytics custom event
`buy_click` with those properties, so Analytics → Events shows which retailers people click through to.
It uses the same real-visitor filter as pageviews, and middle-clicks count too. One listener rather than
an onClick per link keeps server components (EbayStrip, brands page) server-only.

## 2026-10-25: Amazon Associates (AU) links, without Amazon prices

To earn the three qualifying sales Amazon requires before approving the Associates account
(tag `compareempire-22`, overridable with `AMAZON_AU_TAG`), every Amazon AU link is built by
`amazonAuLink()` in `src/lib/amazon.ts`: `/dp/<ASIN>` when we know one, otherwise an amazon.com.au
search, always straight to Amazon with our tag (no shortener or redirect) and
`rel="sponsored nofollow noopener"`. Our data has no ASINs yet, so links are searches for the
product name. We show no Amazon price, rating or stock (that needs the Product Advertising API, which
comes after approval); buttons say "Check price on Amazon". Placements, all Australia only: a labelled
"Amazon AU" row under the store list on product pages, a row in the compare table, a search link in
the search box, and "Top picks on Amazon AU" on the home page and eight top categories. The footer
carries Amazon's required sentence on every page, `/affiliate-disclosure` explains it, and the first
Amazon link on a page has the short disclosure beside it. Clicks send `buy_click` (Vercel) and, once
`NEXT_PUBLIC_GA_ID` is set, a GA4 `amazon_click` event with product, placement and page.

## 2026-10-25: eBay prices: spend 5,000 calls on the products people click

The eBay Browse API (5,000 calls a day) runs once a day in the price job (`scripts/ebay-prices.ts`),
never from a page. Keys live only in GitHub secrets (`EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`). It
spends 4,950 searches, one per product, on products with a best price of at least 10 in their currency.
About 28,700 products qualify across AU, US and UK, so it ranks them by demand (stores stocking it,
newness, category weight, price, and a US boost), checks the top quarter of the budget every day and
rotates the rest stalest-first. Each search is new, Buy It Now, in-country, priced within 45–135% of
our best store price, and the listing title must contain the product's identifying words, so cases and
parts don't match. The cheapest passing listing, with eBay's affiliate URL for campaign 5339155912, goes
to `data/<region>/ebay.json`. Listings older than five days are dropped. Product pages show it as a
labelled "eBay · Ad · New" row beside, never among, the store rows, and cards show "eBay $X".

eBay requires a Marketplace Account Deletion endpoint for production keys:
`/api/ebay/account-deletion` answers the challenge with sha256(code + EBAY_VERIFICATION_TOKEN +
endpoint) and acknowledges deletion notices. We store no eBay user data, so there is nothing to delete.

## 2026-10-25: The daily job finishes: stores in parallel, JB Hi-Fi on a time budget

Runs on 23 and 24 Oct were cancelled at the time limit inside the AU category scrape: JB Hi-Fi's
scraper fetched thousands of product JSON files and retried every 429 with backoff. JB now pauses
all its workers together on a 429, stops after 40 minutes (`JB_BUDGET_MIN`), keeps yesterday's file for
any category it couldn't finish, and starts at a different category each day. The runner scrapes
four stores at once.

## 2026-10-25: Indexing: one www host, a tiered sitemap index, and crawlable browse pages

`compareempire.com` already 308-redirects to `www`, but canonicals, OG URLs and the robots.txt
Sitemap line used the bare domain, so every canonical pointed at a redirect. `SITE` now always resolves
to `https://www.compareempire.com` (a bare-domain `NEXT_PUBLIC_SITE_URL` is upgraded).

85% of the ~28K product pages are sold by one store: thin for a brand-new site. `/sitemap.xml` is now
a sitemap index of sections (`/sitemaps/<section>.xml`, `src/lib/seo.ts`). `SITEMAP_TIER` (Vercel env,
default 1) decides what's submitted: tier 1 is hubs, categories, guides and products at 3+ stores
(about 1,470 URLs), tier 2 adds 2-store products, brands, category deals and comparisons, and tier 3
is everything. Raise it once Search Console shows the tier indexed. Pages outside the sitemap stay
live and indexable, and every one is linked from the A-to-Z `/browse/<category>` pages (200 a page,
in every region), because category grids load most products in the browser.

Product pages gained a price summary (cheapest, range, options, lowest recorded, stores in stock),
category "Before you buy" tips, a data-driven FAQ, and BreadcrumbList and FAQPage JSON-LD; product
names that repeat in a region get their model code in the title. Category pages gained a buying guide,
price range, top brands and an FAQ. No ratings or reviews are marked up: we have none of our own.

## 2026-10-26: Product pages render on request, held by Vercel's CDN; the build prerenders hubs only

Deploys took 13–17 minutes and grew with the catalogue (1m10s at 3.9k products on 22 Oct, about
4 min at 10k). `next build` prerendered 29,065 pages; 28,204 were product pages (97%), holding 3.5 of
the 3.94 GB of output, and Vercel then uploaded about 87,000 files. About half of each page's render
was the root layout and Footer rebuilding the nav and footer data for all three regions.

The three product routes (`src/app/[category]/[slug]`, `us/…`, `uk/…`) are now `force-dynamic`: a
product page renders on its first request and Vercel's CDN keeps that copy for a day
(`Vercel-CDN-Cache-Control: public, s-maxage=86400, stale-while-revalidate=86400`, from
`next.config.mjs`; browsers still get `private, no-store`). Every deploy starts a fresh CDN cache, so a
copy never outlives the data it was rendered from: Vercel's cache key includes the unique deployment
URL (Vercel docs, "Purging Vercel CDN Cache", Cache keys), which also means a cached page only ever
references its own deployment's `/_next/static` chunks. Every other page is prerendered exactly as before,
with `dynamicParams = false`. Measured locally (4 vCPU, cold): 861 pages instead of 29,065,
`.next/server/app` 0.25 GB instead of 3.94 GB (2,738 files instead of 87,350), `next build` 1m08s
instead of 9m14s. Vercel deploys should take about 2–3 min; confirm it from the first one.

The rule: product pages are functions cached at the CDN, and nothing is ISR. No `revalidate`, no
`generateStaticParams` on the product routes, no `unstable_cache`, no middleware, and no data or
workflow change. Not ISR because on-demand ISR would write every crawled product page, and every 404
probe, into the ISR cache once per deploy, and ISR writes were the largest Vercel line on the owner's
other sites. `tests/routes.test.ts` pins it: product routes force-dynamic, every other `[param]` route
`dynamicParams = false`, no `revalidate` or `unstable_cache` in `src/`, the exact header rules and
tracing, nothing in the cached tree reading the request, and `prefetch={false}` on product links.

- **Header sources** are `/:category(<CATEGORY_IDS>)/:slug` and `/:region(us|uk)/:category(<CATEGORY_IDS>)/:slug`,
  never a bare `/:a/:b`, which would CDN-cache `GET /api/reviews`, `/api/alerts` and the other API
  routes. A new category must be added to `CATEGORY_IDS`; the test fails until it is. A bogus slug in a
  real category is a cached 404; other two-segment junk (`/wp-admin/x.php`) is an uncached function 404.
  The rules also need the request to have no `RSC` header (`missing: rsc`): only the HTML document is
  cached, never an RSC payload. Vercel's key already honours Next's `Vary: rsc, …`, so this is a
  backstop against one flight payload being served for a product URL for a day. Client navigations
  lose little by it, since their `_rsc` key changes with the page they start from.
- **These 404s have an empty body without JavaScript.** A `notFound()` in a page rendered on request
  escapes React's server shell, so Next sends its error shell (`<html id="__next_error__">`): status
  404 and the not-found head (title, `noindex`), but the header, "We couldn't find that page" and the
  footer are drawn in the browser from the inlined RSC data. Before, unknown product URLs got the
  prerendered `_not-found` page (about 13 KB of markup). This covers product URLs that drop out of the
  daily data and every unknown two-segment path. Accepted: status and `noindex` are right, so search
  is unaffected, and visitors with JavaScript see the full page. Not a `loading.tsx` or Suspense above
  `notFound()`, which would make these soft 200s, nor a redirect to the category page; a 404 that works
  without JavaScript would need an edge check before the function, which isn't worth an invocation on
  every request.
- **Missing data fails as a 500, never a cached 404.** `catalog.ts` treats a missing catalogue as an
  empty category, so a function bundle without its traced data would 404 every product URL, and the CDN
  would keep those for a day while the build stays green. ProductView throws instead when the region
  has no products at all; Vercel's CDN caches only 200, 404, 410 and redirects, never a 500. (Next's
  own trace of `catalog.ts` already lists the catalogues for every page that imports it, product routes
  included; `outputFileTracingIncludes` adds them to `/admin`, which reads them only through the root
  layout, and makes the product routes independent of that.)
- **`htmlLimitedBots: /./`** makes metadata block, in `<head>`, for every user agent, so the one cached
  copy suits every crawler. With no user agent at all Next streams the metadata into `<body>` anyway,
  so the CDN header is only added when the request has one (`has: user-agent .+`): that render is
  served but never cached.
- **`prefetch={false}`** on every `<Link>` to a product page (cards, deal cards, Amazon picks, compare,
  guides, browse, home, search results, the alert page): a prefetched product link is a function
  invocation each time it scrolls into view, 48 per grid and 200 per browse page. The `<a>` markup is
  unchanged; hub pages differ from before only by `"prefetch":false` in their RSC payload.
- **The offer table now renders on the server.** `PhoneOffers` (`useSearchParams` inside Suspense)
  bailed out to client rendering in the static HTML; product HTML now carries the h1, store rows and
  price check (iPhone 17 Pro: 104 KB → 136 KB). The eBay row's "checked" date formats in the region's
  time zone, so the server (UTC) and the visitor's browser agree, and `shortDate` (price check card and
  texts) takes its "this year" from the catalogue's day, not the clock, so a copy cached over New Year
  hydrates without a mismatch.
- **In-process memo.** The root layout's nav, the Footer's data and `getVsPairs()` are computed once
  per server process (the data only changes with a deploy), and ProductView reads `regionUpdatedAt()`
  instead of `getCatalog(undefined, region)`, which scanned every offer. Warm product renders take about
  14 ms; a cold instance first parses about 53 MB of JSON (0.55 s locally, ~300 MB RSS).
- **Tracing.** `outputFileTracingIncludes` lists the catalogues for the product routes and `/admin`,
  whose root layout read them but traced none; `raw/`, `history/` and `archive/` are excluded
  everywhere. The test matches the keys exactly as `collect-build-traces` does, against
  `normalizeAppPath(entryName)` (`/app/[category]/[slug]`, `/app/admin`; the root is `/app`).
  `scripts/vercel-ignore-build.sh` now also skips pushes that touch only those folders (backfills), and
  judges everything since the last successful deploy (`VERCEL_GIT_PREVIOUS_SHA`, falling back to
  `HEAD^`), so a docs commit on top of a code commit no longer skips the code
  (`tests/vercel-ignore-build.test.ts`); `tests/` and `scripts/` still build, because `next build`
  typechecks them.
- **A product render bug is now a runtime 500, not a failed build.** After any change to ProductView
  or what it renders, crawl every product URL against `next start` and compare heads with the
  prerendered pages. For this change all 28,204 returned 200 with title, meta, canonical, hreflang and
  JSON-LD identical to the prerendered ones, Googlebot and Bingbot got them in `<head>`, and UTC and
  Sydney servers returned byte-identical product HTML.

Check after the first deploy, and again after the next daily data deploy (none can be run locally):

- `curl -sI` one AU, one US and one UK product twice: `x-vercel-cache` MISS then HIT, `age` counting
  up. After the next data deploy the same URLs must be MISS again with `age` reset. Vercel documents
  this (the deployment is part of the cache key); if a copy ever survived a deploy, visitors would get
  yesterday's prices and chunk hashes the new deployment no longer serves: turn on Skew Protection and
  lower `s-maxage`, or purge the CDN from `refresh-prices.yml` after the deploy.
- `curl -sI -H 'RSC: 1'` a product twice, then the same URL without it: the last must be `text/html`.
- Usage → Functions (invocations, Active CPU) and Fast Origin Transfer a week in (COST.md). Confirm the
  plan: on Hobby (1M invocations, 4 h Active CPU, 10 GB Fast Origin Transfer a month) a daily crawl of
  ~24,000 long-tail product URLs is close to the limits. If so, shrink the crawl surface (sitemap tier,
  IndexNow) or the cold start; don't reintroduce ISR.

Rollback: `git revert` the commit; full prerendering returns with no data or URL change.

Follow-ups, none of which moves deploy time: a `data/summary.json` plus per-category lazy loading in
`catalog.ts` to cut the cold-start parse from 53 MB to about 2.5 MB (needs an equality test for
`updatedAt`, region-wide duplicate names and brand order); slimmer `/compare` (19.6 MB HTML), `/saved`
(8.2 MB) and category grid payloads; one region's nav and footer per page, or a lazily loaded nav,
instead of all three (~15 KB a page); trimmed `PhoneOffers` props; `preferredRegion` for Australian
time to first byte on CDN misses; plain `<a>` product links if client-side navigations (whose `_rsc`
key changes with the page they start from, so they mostly miss the CDN) show up as a large share of
invocations.

## 2026-10-26: No prerendered page carries a catalogue; grids send one page, the rest is a static file

Vercel refused the production deploy: "ISR page compare is 20.11 MB, over the 20 MB limit"
(`FALLBACK_BODY_TOO_LARGE`). `/compare` passed every Australian product, whole, to `CompareView`
(19.55 MB of HTML), `/saved` every summary to `SavedList` (8.2 MB), and every category and brand page its
whole list to `PhoneBrowser` (`uk/laptops` 3.6 MB, `us/headphones` 2.3 MB, `brands/hp` 785 KB). The
grids also bailed out to client rendering (`useSearchParams`), so their HTML had no product cards at all.

- **Category and brand grids** (`src/lib/browse.ts`, `PhoneBrowser`): the page sends the first 48
  products in the default order ("Most compared"), the total, and the filter chips with their counts
  (computed on the server over the whole list; they never depend on the active filters). The whole list
  is a static file per region and category, or per brand, with more than 48 products
  (`/api/grid/<region>/<category>`, `/api/grid/brands/<brand>`: `force-static`, `dynamicParams = false`,
  89 files, the largest `uk/laptops` at 1.84 MB, 264 KB gzipped). `PhoneBrowser` loads it on
  `requestIdleCallback` (a timeout in Safari), or at once when someone filters, sorts, searches or presses
  "Show more"; until then a filtered view shows a skeleton and "Loading all N products…", and if the file
  can't be loaded it says so, filters what it has, and offers "Try again". URL filters and deep links
  (`/phones?max=500`, `/brands/hp?cat=laptops`) work as before. The file is trimmed to what the grid
  reads (no slug, offer count or top price, only the category's own filter facets, false flags left out),
  with `category`, `region` and the brand-plus-model `name` sent once (`packGrid`/`unpackGrid`, about a
  quarter smaller). Its URL carries `?v=<GRID_FORMAT>.<import time>.<commit>`, so a browser never mixes a
  cached list with newer data or code; bump `GRID_FORMAT` when the file's shape changes.
- **The first page is in the HTML now.** `PhoneBrowser` wraps the `useSearchParams()` half in Suspense
  with the same grid, unfiltered, as its fallback, so the static HTML carries the toolbar, the filters and
  48 product cards with their links, for crawlers and for the first paint; the browser then renders the
  real thing over it. Layout shift on category and brand pages fell from 0.56–0.62 to 0 (local Chromium),
  and the compressed `/laptops` document from 164 KB to 28.5 KB. Small grids (48 or fewer) have no file.
  `robots.txt` already disallows `/api/`, so crawlers that obey it never fetch the lists; they see the same
  48 cards a visitor's first screen shows.
- **`/compare` and `/saved` pass nothing.** `CompareView` fetches the chosen products from
  `/api/products?p=<path>,<path>` and searches the region's `/search-index.json` (loaded on focus, as the
  header search does) to add one. `SavedList` asks for `&view=summary`, in requests of at most 50 paths and
  6,000 characters (the list holds 100). `/compare/[pair]` pages were already server components with their
  two products. Both also work for US and UK products now: before, a `/us/…` path in the tray or saved list
  matched nothing on these Australian-only pages.
- **`/api/products` is a function, cached like a product page**: `force-dynamic`, `Cache-Control: public,
  max-age=300`, `Vercel-CDN-Cache-Control: public, s-maxage=86400, stale-while-revalidate=86400`, so each
  distinct query is rendered once per CDN region per deploy. Input is checked strictly
  (`src/lib/product-refs.ts`): each path must match `^(/(us|uk))?/<category id>/[a-z0-9-]+$`, at most 50 and
  6,000 characters; anything else is a 400 with `no-store` and one of four fixed messages, never the input.
  Unknown paths are left out of the answer. The browser sorts and deduplicates the paths so one set is one
  CDN key. It throws (a 500, never cached) if a region it was asked about has no catalogue, like
  ProductView. It traces the catalogues (`outputFileTracingIncludes`), and `tests/routes.test.ts` now
  expects exactly the product routes, `/api/products` and `/admin` to.
- **`/brands`** (674 KB, of which 404 KB was the RSC copy of every card's element tree) draws its cards
  in a small client component, `BrandList`, given one row per brand: identical markup, 394 KB.
- **A filtered deep link never paints the wrong products.** The prerendered fallback is the unfiltered
  first page, so `/phones?max=500` used to show 210 products and $2,000 phones until hydration. The root
  layout's head script (beside the theme one) adds `html.gq` when `location.search` carries a grid key
  (`q`, `brand`, `min`, `max`, `storage`, `fold`, `5g`, `stock`, `multi`, `cat`, `f.*`, or a `sort` other
  than `popular`), and `globals.css` then shows the fallback's skeleton and "Loading products…" in place of
  its cards and count (`[data-grid-fallback]`, `[data-unfiltered]`, `[data-filtered-only]`). Crawlers and
  visitors without JavaScript never get the class, so they still see the 48 cards; a test checks the
  script's keys against every `params.get()` in `PhoneBrowser`. A view that needs the whole list also asks
  for it while rendering rather than after the first commit. With a 4x slower CPU, `/phones?max=500` now goes
  skeleton → "87 products" with layout shift 0.0008.
- **The compare tray keeps one region and one category** (`compareGroup` in `product-refs.ts`: `"us/tvs"`).
  The old guard split the path on "/", so every US or UK product counted as the category "us" or "uk", and
  a US TV could join US headphones once `/compare` rendered US products. `CompareView` also keeps only the
  first product's region and category from a hand-made or old link (its rows, currency and search are that
  product's) and keys columns by path, since a slug can exist in two regions.
- **Smaller fixes from review.** `?sort=` takes only the sorts we offer (`isSort`, own keys only):
  `?sort=valueOf` used a built-in as the comparator and crashed the grid. `/saved` says "Couldn't load N
  saved products. Try again" when one of a big list's requests fails, rather than quietly showing the rest.
  A failed product fetch is retried when its page mounts again; before, it stayed failed for the visit.
- **The build checks its own output** (`scripts/check-prerender-size.mjs`, run by `npm run build` after
  `next build`, and `npm run check:size`): it lists the 15 largest `.html`, `.rsc` and `.body` files in
  `.next/server/app`, warns over 1 MB of HTML or 2 MB of anything else, and fails over 15 MB, a quarter under
  Vercel's limit (Vercel counted `/compare` as 20.11 MB against a 19.55 MB file). A failed build leaves the
  last deploy live, as Vercel's refusal does, but says which file and why. It fails only near the limit,
  not at the warning sizes, because a failed daily build also holds back that day's prices.

Measured locally (`next build`, about 40 s): 846 HTML pages, the largest now `/brands` (394 KB), then
`/uk/deals` and `/deals` (~355 KB); category pages 83–254 KB (median 211 KB), none over 300 KB; nothing
over 600 KB. Before, 17 were over 600 KB and 10 over 1 MB. Total prerendered HTML 139.6 → 102.3 MB.
`/compare` 19.55 MB → 45 KB, `/saved` 8.2 MB → 47 KB, `uk/laptops` 3.6 MB → 223 KB, `brands/hp` 785 KB → 185
KB. Small grids grew (`brands/hyperx` 81 → 181 KB) because their cards are now in the HTML. Every
prerendered page's title, meta tags, canonical, hreflang, JSON-LD and h1 are byte-identical to the
previous build. `tests/client-data.test.ts` pins the endpoint's input rules and answers (run against the
real route with today's data), the list files, the first page matching the default order, and that no
server component passes a loader's product list to a client component except through `gridProps`.

Follow-ups: the search index is the next file to watch, a single prerendered body like these
(`uk/search-index.json` 4.8 MB, AU 3.4 MB) that grows with the catalogue toward the same 20 MB limit (the
build's size check warns about both today); split it per category or trim its entries before uk passes
about 10 MB. Brand pages key on a lower-cased slug while `getBrands()` groups by the raw name, so 20
brands that differ only in case (BlueAnt/Blueant/BLUEANT) share one URL that shows only the largest
variant; group by slug, or normalise brand case at import. The root layout still sends the nav and
footer for all three regions (~15 KB a page); one region's would need region layouts or route groups,
not worth the restructure on its own.

## 2026-10-27: No email per feedback or review

The owner, across the sites: "stop sending me emails for every single feedback … and every single
rating … I can check in the admin dashboard." `/api/feedback` and `/api/reviews` no longer call
`notifyOwner`. Both wait in `/admin`, whose overview counts unresolved feedback and reviews to approve.

## 2026-10-27: Compare Empire family links

The owner, once YGO Compare existed: "our website should all have all of our
compare websites now in the suite of websites … just try to backlink all of
it." Every site's footer now links the other eight: RiftCompare, OP Compare,
DexCompare, MTG Compare, Gundam Compare, Lorcana Compare, YGO Compare
(ygocompare.com), CamCompare (www.camcompare.app) and Compare Empire
(www.compareempire.com, Australian tech prices), each on the host it already
uses (no apex or www change). Plain followed links, never sponsored: they are
our own sites. The link text says what each compares ("Yu-Gi-Oh! card prices",
"Camera and lens prices"), with the site's name after it, rather than the
brand alone. MTG Compare is sealed-only since 2026-10-21, so its anchor now
says "Magic: The Gathering sealed prices" everywhere.

Footer only. In-page blocks ("Compare other TCGs" on card and product pages,
the article blocks) keep to card games, and the two sites that are not card
games are labelled as the wider family, so nine look-alike sites linked from
every page body never read as a link network.

`FAMILY_SITES` in `src/lib/site.ts`, drawn as one row above the footer's
legal line (`tests/family-sites.test.ts`).

## 2026-10-27: The apex is the canonical host again

`www.compareempire.com` has had no DNS record since the 2026-10-26 outage
(checked from GitHub's runners against 8.8.8.8 and 1.1.1.1), while
`compareempire.com` serves every page. Every canonical, sitemap and robots URL
still said www, so Google could crawl none of them. `SITE` is now the apex and
moves a www `NEXT_PUBLIC_SITE_URL` to it; IndexNow and alert emails follow.
The eBay account-deletion endpoint keeps its www default because eBay signs
its challenge with the registered URL; it is overridable with
`EBAY_DELETION_ENDPOINT`. Moving back to www means restoring its DNS, waiting
for Vercel to show both domains Valid, then changing `SITE` and the redirect
together.

## 2026-10-29: Guides carry live store data, and category titles say "price comparison"

Search Console (90 days to 2026-10-28) showed the site barely visible: 43
clicks, while `/us/robot-vacuums` had 7,609 impressions for "robot vacuum
price comparison" at position ~6 and no clicks, and the few guides there were
already earned impressions. Two changes follow.

Category pages are titled "<Category> Price Comparison <Australia|US|UK>" and
their h1 says "price comparison", because that is the phrase people search.

The guides grew from 11 to 52, each aimed at one search intent (best picks,
head-to-head, where to buy, buying guides, shopping smarter) so they don't
split a query between themselves. No guide types a price: every number comes
from the catalogue at build time through shortcodes in `GuideBody`
(`[[top:]]`, `[[stores:]]`, `[[by:]]`, `[[deals:]]`, `[[plans:]]`,
`[[build:]]`, `{{count:}}`, `{{storecount:}}`; pure logic in
`src/lib/guide-data.ts`). Store claims in prose are dated ("when we wrote
this, October 2026"); the "who is cheapest" tables recompute daily. MSY and
Umart share one price list, so they count as one store (`PRICE_TWINS`).
`npx tsx scripts/check-guides.ts` warns when a block would render empty;
`tests/guides.test.ts` pins front matter and internal links. Guides are in the
sitemap through the existing guides section. Re-check Search Console around
2026-11-17.

## 2026-10-30: The blog leads the home page, and an "Our take" shelf for opinion

The owner asked for many more posts, including opinion on the year's big launches (the iPhone Duo, Samsung's
foldables), and for them to be featured on the home page so they are highly indexable. Eight guides were
added, all with live prices through the existing shortcodes. Opinion pieces get their own section, `opinion`
("Our take"), so they don't crowd "Best picks". The home page's guide block moved from near the bottom to
just under the categories: six cards (the newest, with a `featured: true` guide leading its day) and the
next twelve as plain links. Facts about products that are new or not widely reviewed are attributed to the
maker's announcement ("according to Apple's announcement"), and launch RRPs are labelled as RRPs; live store
prices always come from the catalogue.

The phone parser now treats "iPhone Duo" as a foldable (`scripts/build-catalog.ts`), so the Duo joins
foldable filters from the next daily import.

## 2026-10-30: eBay is pinned above the stores on product pages, and links use campaign 5339155911

The eBay Browse job (2026-10-25 entry) was live and finding a new listing for about 1,400 products a
day, but the row sat under every store row, so on a phone with a dozen stores almost nobody saw it. The
owner wants eBay to earn, and the sister sites already pin it first (WargameCompare, 2026-10-28). So on
product pages:

- the eBay listing row now sits ABOVE the store rows, labelled "Ad · New · Shown first". When the job has
  no listing for a product, a labelled "Search eBay" row (new, Buy It Now, in-country, cheapest first) takes
  its place, so every product page has an eBay link above the fold;
- an "eBay $X" (or "Check eBay") button labelled "Ad" sits beside the best price.

The store rows keep their price order, and the cheapest store keeps the "Cheapest" badge and the best price:
eBay is never counted as a store, never the best price and never a deal. The home page gets the same labelled
eBay box the category pages have. Each placement has its own `customid` (`p-<cat>-<slug>-pinned`, `-top`,
`home`) so EPN reports show which one earns.

The daily call budget is now the repository variable `EBAY_DAILY_CALLS` (code default 4,950 while the
current keyset is ours alone); set it to 2500 when the job moves to the owner's new shared keyset (owner,
2026-10-30: 2,500 a day for Compare Empire).

The EPN campaign moves from 5339155912 (CamCompare's) to 5339155911, the family campaign WargameCompare,
FigureCompare and K Young use, so CamCompare's report is its own. Listings already in `ebay.json` carry the
old campaign until the job re-checks them (at most five days); both campaigns pay the same account.

## 2026-10-30: Amazon first, eBay second, the marketplaces box above the stores, in colour

The owner asked for every paid row on a product page at "the very, very top", always shown and bright
rather than black. So the price table now opens with, in this order and on both the "Buy outright" and
"On a plan" tabs:

1. the Amazon row, in every region (Amazon AU carries our tag; US and UK link as before), tinted Amazon
   orange with an orange "Check price on Amazon" button;
2. the eBay row from the entry above, tinted eBay blue;
3. "Also check the marketplaces" (new, refurbished and used eBay searches), in a brand-tinted box with a
   purple heading, where it used to sit in grey under everything.

They keep the store rows' card shape so the table reads as one list, and each is labelled "Ad". The stores
below keep their price order, the "Cheapest" badge and the best price; nothing pinned is counted as a store.

## 2026-10-30: One eBay campaign for every Compare site, hard-coded

**Decided (owner).** Every Compare site now sends eBay clicks to ONE EPN campaign, 5339155912 (RiftCompare's,
already set up), hard-coded in the code: no variable overrides it any more, so a forgotten secret or Vercel
value can't split the sites again. The sites are told apart by the `customid` prefix alone, which comes first
in every tag; this site's is `ce-`. Every Compare Empire customid now starts with `ce-` (`ebayCustomId`), stored listings are re-tagged on load, and the eBay job's reference id is `ce-<region>-<category>`. Reverses the move to 5339155911 earlier the same day.
Replaced: 5339155911 (WargameCompare, FigureCompare, Compare Empire, K Young), 5339231473 (Lorcana),
5339231474 (Gundam), 5339234013 (YGO). Old secrets/variables (`EBAY_AFFILIATE_CAMPAIGN`,
`NEXT_PUBLIC_EBAY_CAMPAIGN_ID`, `EBAY_CAMPAIGN_ID`) are no longer read and can be deleted.

## 2026-10-30: quick view on every product card (from K Young); eBay pinned first, Amazon second

Owner: "I really like the kaeyoung quick view pop ups, can we do that for … all the other sites". A plain click on a
product card now opens K Young's quick view at once with what the card shows (photo, brand, model), then reads the
product from `/api/products` (the compare table's own endpoint, CDN-cached for a day, so no new function) and draws
the product page's own pieces: the storage picker, `PinnedMarketplaces` (compact: no marketplace-search box) and
`OutrightRow` for every store, cheapest in stock first; carrier plans are left to the full page. Clicks on a card's
own buttons (save, compare) never open it. The card is still a real link, so crawlers, new tabs and modified clicks
reach the product page, whose server HTML keeps every price. The two pinned rows swap, on the page too: eBay first,
Amazon second, as on every sister site (owner, 2026-10-30).

## Feedback emailed to the business inbox — 2026-10-30

The owner: "make sure that contact information is really clear on all of our websites so that any feedback feeds
into the respective emails". `/api/feedback` saved rows for `/admin` and emailed nobody. It now emails each saved
message to the site inbox (`notifyInbox`: `INBOX_EMAIL`, else `CONTACT_EMAIL`, compareempire@outlook.com), Reply-To
the visitor when they left an address, at most 25 a day (counted from the table). Reviews and ratings still send
nothing. The footer and `/contact` already show the address.

## 2026-10-31: Home appliances: six new categories

The owner asked to expand past tech into "popular things people are always buying", appliances and the like.
Ranked by Australian search demand, how many stores we can already read, and affiliate reach, six categories
went in first, in three new departments:

- **Vacuums & Cleaning:** stick, handheld, barrel and upright vacuums (`vacuums`; robots stay in `robot-vacuums`).
- **Kitchen:** air fryers and coffee machines.
- **Fridges & Laundry:** fridges and freezers, washing machines and dryers, dishwashers.

Why these: they are the appliances Australians search by model and buy online, the price differences between
stores are large (whitegoods especially, where a few hundred dollars is normal), and every store we already
read for tech sells them. Kettles, toasters, blenders and fans were left out: cheap, bought on impulse, and
mostly no model code to match on. Ovens, cooktops and air conditioners were left out for now: they need
installation, so the shelf price isn't what the buyer pays.

Stores, from a probe run in GitHub Actions on 2026-10-30: The Good Guys, JB Hi-Fi, Betta and Costco list all
six; SharkNinja (Shark vacuums, Ninja air fryers and coffee machines), Tefal (air fryers) and BISSELL
(vacuums) sell direct on Shopify and were added as official stores. Harvey Norman has served GitHub's runners
a bot page since 2026-10-22 (its files for every category are from that day), so it isn't scraped for these.
Not readable: Appliances Online (client-side), Bing Lee, Kmart, Kogan, Retravision, Kitchen Warehouse and
Dyson (403), Big W (times out). Godfreys sells mostly its own brands; the coffee specialists (Di Pacci,
Coffee Machine Warehouse, Alternative Brewing) are mostly commercial machines, used stock and grinder
bundles; both were left out.

Matching: every appliance is matched by the maker's model code (`CODE_FIRST`), which every store prints
(Good Guys in the URL, Betta on the page, Costco and Tefal in the title, the brand stores as the SKU). Colours
have their own codes (Breville BES870BSS and BES870BTR), so each colour is its own product, which is what the
stores price separately anyway. Dyson's part numbers are all digits ("626439-01") and are read where a store
prints them. Accessories, consumables, spare parts, damaged-carton and refurbished stock are refused by the
shared title checks in `scripts/scrapers/appliances.ts`, plus a minimum price per category.

eBay gets a small share of the daily budget for whitegoods (weight 0.3: most eBay fridges are pick-up or
second-hand) and a normal share for vacuums and coffee machines.

## 2026-10-31: wrong-price reports and store suggestions go to a private GitHub repo

**Owner:** "for all of these websites … we must have the ability to report any prices that are wrong, for users to
suggest a store … it's just stored within the GitHub … a daily job that checks for that."

* Every Compare Empire site now has the same two forms: **Report a wrong price** (a quiet link under the price table
  that opens in place, never a pop-up) and **Suggest a store**. Both POST to `/api/report`
  (`src/lib/reports-github.ts`, `src/components/ReportForms.tsx`: the same two files in every site repo).
* They are filed in ONE **private** repository, `Specifxx/compare-reports`: one new JSON file per report at
  `inbox/<site>/<day>/…json`, created through GitHub's contents API with `REPORTS_GITHUB_TOKEN` (a fine-grained token
  with Contents read/write on that repo only, Vercel only). Private because the site repos are public and a note is a
  stranger's free text; the K Young reviews branch is public because reviews are meant to be read.
* Nothing about the visitor is stored: no email field, no IP, no hash of one (the per-visitor limit, 6 an hour, lives
  in the function's memory), and email addresses, IP addresses and phone-like numbers in a note are blanked before
  the write. A honeypot field swallows bots.
* Each write creates a new file (no read, no sha), so reports never race, and the commit subject never carries
  `[deploy]`/`[preview]`. The route is POST only: no page view or crawler runs it, so it costs nothing at rest.
* A daily job in that repo (`triage.yml`) keeps one issue per site listing what is still open, flags repeat
  reports of the same product and store, and warns before the token expires. A handled report is moved to
  `done/<site>/`. Until the token is set the route answers 503 and the form says to email the site's address.
* Compare Empire AU only: `/api/report` also saves each report to the `feedback` table (kind `wrong-price` or
  `store`, no email, no IP hash) and emails the site inbox under the 25-a-day cap, so /admin sees it as before; and
  a `wrong-price` or `store` message sent through the general feedback box is copied to the reports repo as kind
  `other` (without its email or IP hash).

## Visitor reports live on each site's own `reports` branch, not a private repo — 2026-10-31

**Owner:** "we don't need a private repo for this … just build it into each site … inside the public GitHub, it's
fine. As long as it's not reflected on the front end." This replaces the private `Specifxx/compare-reports` repo
of the entry before it; everything else in that entry (the forms, no email/IP, redaction, new file per report,
POST only, 503 until the token is set) still holds.

* Each site writes its reports to **its own repo**, on an orphan branch named `reports` (`SITE_REPOS` in
  `src/lib/reports-github.ts`): `inbox/<site>/<day>/…json`, moved to `done/<site>/…` once handled. The branch is
  never merged into `main` and never deploys: `git.deploymentEnabled.reports = false` in `main`'s `vercel.json`
  (pinned by `tests/reports-github.test.ts`) and the branch's own `vercel.json` turns deploys off as well.
* Nothing on any site reads the branch, so no report ever shows on a page. The branch is public with the source,
  which is why nothing about the visitor is stored and notes are redacted before the write.
* One token, `REPORTS_GITHUB_TOKEN` (fine-grained, Contents read/write on the twelve site repos only), set in each
  Vercel project for Production.
* The daily triage moved to RiftCompare (`Specifxx/TCGEmpire`): `.github/workflows/reports-triage.yml` reads all
  twelve `reports` branches through the API and keeps one issue per site there, plus a once-a-day "Reports digest"
  comment. Those issues are public, so they link to each report's file and never quote a note. It fails (and
  GitHub emails the owner) when a site has no `reports` branch, or the token stops working or expires within 14
  days (checked only when the token is also a TCGEmpire Actions secret). The ops monitor's job list watches it.

## 2026-10-31 — Every product link opens the quick view

Owner, 2026-10-31: "Whenever I click on any item … I want a quick view open like K Young." Only `PhoneCard` carried
`data-qv`, so the home page's lists, deal rows, category tables and other product links went straight to the product
page. `QuickView.tsx` now opens for any plain click on a link whose path `parseHref` accepts (`[/us|/uk]/<category>/<slug>`),
with the link's own photo and text until `/api/products` brings the product's brand, model and photo. A card's own
buttons, links inside the quick view and on the product's own page, and modified, middle and new-tab clicks navigate
as before.

## eBay rows only with stated postage; the phone menu closes on a tap (2026-10-31)

A WargameCompare visitor's feedback (the owner passed it on for every sister site): eBay rows whose postage was overseas
or unknown made "a lot of wasted clicks". Compare Empire's search already asked for local sellers
(`itemLocationCountry`). It now also asks for delivery to the region (`deliveryCountry`) and sends the buyer's country
and a central postcode as `contextualLocation`, so eBay quotes real postage; a listing whose postage eBay does not state
is never kept, and the cheapest delivered (item + postage) wins. Stored rows without postage (317 AU, 279 US, 40 UK on
the day) are hidden (`catalog.ts`) and age out within five days. The phone menu closed on a route change but stayed open
after tapping the page already shown, so every link in it now closes it too.

## Christmas theme: 1 November to Boxing Day (2026-11-01)

Owner, 2026-11-01: every Compare site gets a Christmas theme after the Halloween one, each its own take. Snow behind the home hero, corner trees and gifts, a Santa hat on the logo, and a "Christmas sale check" pill to real price drops only. Pages stay static; the boot script decides whether the markup shows.

The season window is fixed in `src/lib/season.ts`: 1 November to 26 December, every year, by the visitor's own
date, stamped on `<html data-season>` by an inline boot script before first paint. `?season=christmas` previews it out
of season and `?season=off` hides it in season. Every decoration is CSS-gated on that attribute, `aria-hidden`,
`pointer-events: none`, painted under the content (never over a price or a button), animated with `transform`
only, and stopped under `prefers-reduced-motion`. The page's content and links stay in the server HTML; the season
adds no request, no script beyond the boot line and no database or data read. The shared rules sit between
`xmas-common:start` and `xmas-common:end` in `globals.css` (identical on every sister site); this site's colours sit in
the `xmas-site` block after it. Art is eight small SVGs in `public/xmas/`. To end it early, move the `to` date; after
Boxing Day it switches itself off.

## 2026-11-01 — Category titles use the searched word; three US router stores

Search Console (90 days to 29 Oct): "router price comparison" 2,286 impressions at position 8 on `/us/routers` (rising
from nothing to ~330 a day in the last week), one click; "robot vacuum price comparison" ~22,000 impressions at 5–6 on
`/us/robot-vacuums`, no clicks. The router page's title said "Wi-Fi & Networking Price Comparison US" and its description
"Compare 10 wi-fi & networking across 1 US stores".

- Categories carry an optional `searchName` (`SEARCH_NAMES`, `lib/categories.ts`): "Router", "SSD", "RAM",
  "Fridge"… Titles and h1s use it ("Router Price Comparison US: 4 Stores Compared"); menus keep the category's name.
  Descriptions lead with the same words and today's lowest in-stock price.
- US routers had one store (Abt). Added three official Shopify stores, each read through `_shopify.ts`: GL.iNet
  (www.gl-inet.com, USD; only the US/NA plug variant, "CN warehouse" note dropped via the new `clean` option),
  Firewalla (security gateways and access points; no switches, warranties or rack mounts) and AmpliFi (Ubiquiti's
  consumer mesh store). A test build took the page from 10 products to 48. Probed and refused: Cudy (every price is a
  9999 placeholder), Netgear, TP-Link, ASUS, Ubiquiti's main store, eero (not Shopify); Micro Center, B&H, Adorama,
  Newegg and Crutchfield answer 403.

## 2026-11-01: A beta community forum, no accounts, posts in this repo

The owner asked for "user forums ... you don't need to be able to sign in ...
put your name down ... it'll save your name ... all of this is public data ...
keep it within each website's repository", on every site, to give the sites a
reason to come back that search rankings alone don't. `/forum` (docs/forum.md):

- **Storage:** `forum.json` on this repo's public orphan branch `forum`
  (never deployed: its own vercel.json, plus `deploymentEnabled.forum: false`
  here). Written only by `POST /api/forum` with the visitor-reports token;
  a write reads the file's sha and retries when two posts race.
- **Cost:** pages read the file from raw.githubusercontent.com inside their
  normal cache life, never per visit; the browser fetches the newest copy from
  GitHub directly, so a new post shows in minutes with no deploy, no function
  and no database. Rebuilding pages for posts would have meant a build per post.
- **Spam:** honeypot, a 2.5 s minimum on the form, per-visitor limits (4 per
  10 min, 20 a day, 4 threads a day) and a per-instance cap, all in memory; no
  IP, email or hash is stored, and emails/IPs/phone numbers in posts are
  blanked. Links to other sites and slurs or strong profanity are HELD (filed
  under `held/` and flagged in the daily reports triage), never published.
- **Not dead when empty:** the site's topics with a line and a few prompts;
  never an invented post.
- **SEO:** threads are in the server HTML; a thread is noindex until it has a
  reply, the forum page until any thread has one; indexed threads carry
  DiscussionForumPosting JSON-LD.
- **Moderation:** the owner asks Claude; a post is removed by an edit to
  `forum.json` (`removeFromForum` in `src/lib/forum/core.ts`).

## 2026-11-01: eBay quota follows Google search demand

Compare Empire earned its first eBay commission on 1 November, and the owner asked that the daily eBay calls
go first to what people search for and to expensive products, never to anything under $10. About 29,500
products are over the A$10 floor (the floor stays), and the key allows ~4,950 searches a day, so the order
matters. Until now it ranked by stores stocking a product, newness, category and the log of the price.

- **Search demand first.** TCGEmpire's `sister-demand.yml` writes Search Console's page clicks and impressions
  (56 days, no queries) to this repo's `demand` branch every day before the price job; the eBay step fetches
  it. A product's own page (clicks × 20 + impressions), any `/compare/a-vs-b` page naming it (half each), and
  its category's page (much smaller weight) raise its demand. On 1 November 1,000 pages had impressions; the
  US robot vacuum page alone had 22,000.
- **Price counts as its square root**, not its log: commission is a share of the sale, so a A$1,000 product is
  worth about four times a A$60 one, not twice. It stops adding at 4,000, and anything over 15,000 is skipped:
  the first dry run put three US earbuds "priced" 9,999,999.99 (a store placeholder) and a A$160,000 Dell
  server at the top of the queue.
- **The daily tier grew from 25% to 35%** of the budget, so searched products are refreshed every day; the
  rest still rotates stalest first.
- **One budget per eBay quota day (Pacific).** On 1 November a second run the same eBay day hit the rate
  limit after 54 calls. `data/ebay-status.json` now records `quotaDay` and `quotaSpent`; a later run that day
  spends only what is left, or nothing after a 429.
- Without the demand file (branch missing, file older than two weeks) the ranking falls back to the store
  signals, so a broken export costs precision, not prices.

## 2026-11-01: LEGO, matched by set number, and the sitemap moves to tier 2

The owner asked which big retail categories Compare Empire is missing, Walmart- and eBay-style. eBay's largest
categories we don't cover are motor parts, fashion and collectibles (the card sites own those), toys, home and
garden, and health and beauty. A probe from GitHub's runners on 1 November checked which Australian stores we
can read for each:

- **LEGO (added).** Toys R Us, Toyworld, Kidstuff and Hobbyco are on Shopify with full LEGO collections
  (about 1,600 listings). Every box carries a set number and every store prints it (in the SKU, "LEG-42171",
  or the title), so a set is matched by that number and nothing else (`scripts/scrapers/lego.ts`,
  `parseLego` in `src/lib/match-more.ts`): no number, or two, and the listing is left out; keychains, lights,
  display frames, storage, blind-bag boxes and other brands are refused. The URL is the number
  (`/lego/lego-75447`) because stores word names differently. First scrape: 1,066 sets, 695 in two or more
  stores, 466 in three. New sealed LEGO is one of eBay's biggest toy categories, so its eBay weight is 1.4 and
  the eBay search is "LEGO <set number>" with the number required in the listing title. Big W, Target, Myer,
  Mr Toys, Zing, EB Games and lego.com were not readable (403, time-out or no feed).
- **Next, in order:** hair care (Betta's hair dryer, styler and shaver collections; JB's Dyson range), small
  kitchen (microwaves, stand mixers, blenders) and air treatment (purifiers, heaters, fans) at Betta and The Good
  Guys, and BBQs (The Good Guys, 259 listings with Weber model codes). Bunnings, Total Tools, Chemist Warehouse,
  Shaver Shop, Kitchen Warehouse and My Haircare refuse the runners, which rules out tools and pharmacy for now.

`SITEMAP_TIER` now defaults to 2: products at two or more stores (about 4,900 across the three regions),
brand pages, category deal pages and comparisons. A week of tier 1 left over 5,400 pages with Search Console
impressions, so Google is crawling past the sitemap anyway; the sitemap should say which pages matter.
## 2026-11-01 — The visitor's own region by default; the root is the US home

Owner, 2026-11-01: "the default region is the region that the visitor is located in. And if they can't determine it,
then the default should be the US … anywhere that says Australia … needs to change to the US if the US region is
selected … It's probably better for US to be on the indexing. And if anything, no region at all." Australia was the
site root, so an American who typed compareempire.com, or clicked an Australian page in Google, got AUD prices from
JB Hi-Fi with nothing saying there was a US edition.

* **The root is the US home; Australia's home moved to `/au`** (`HOME_PATH`, `lib/region.ts`). `/us` 301s to `/`. Every
  other Australian URL (`/phones`, `/phones/<slug>`, guides, brands) is unchanged, so their rankings are untouched; only
  the AU home moved, and it never earned clicks of its own (43 for the whole site in the 90 days to 28 October).
  The root's title names no country; the AU and UK homes keep theirs.
* **Visitors are moved, crawlers never are.** `REGION_BOOT_SCRIPT` runs inline before first paint: the visitor's region
  is the one they last picked in the header (`ce-region`), else their time zone's (Australia/* → AU, Europe/London → UK),
  else the US. On a page of another region it reads the page's own hreflang alternates and `location.replace`s to that
  region's copy; `<main>` is hidden until then (at most 1.5 s). A user agent that looks like a crawler, a link preview
  or an audit tool (`BOT_UA`) is never moved and never sees anything hidden, so Google indexes each regional page as
  itself, and hreflang (now with `x-default` = the US copy) tells it which to show where. Time zone, not
  `x-vercel-ip-country`: the pages are static, it costs no function call, and the answer is the same for our three
  regions with the US as the fallback. No cookie, no request.
* **Hubs gained hreflang** (deals, a category's deals, browse, a category's A–Z page) so the move works there too.
* **Pages with no copy in the visitor's region** (guides, brands, comparisons: Australian only) stay put and show one
  line, `RegionNotice`: "In the US? This page compares Australian prices (AUD). See US prices · Stay on Australia".
  Never a pop-up.
* **Pages of no region** (about, contact, legal, reviews, forum, saved, alerts: `isNeutralPath`) render for the US on
  the server and their header and footer move to the visitor's region in the browser; their copy no longer says
  "Australian". The layout's default title and description name no country, `<html lang>` is `en`, the Organization
  serves AU, US and GB, and "Made in Australia" shows on Australian pages only.
* US coverage is the weak point this exposes: 8 US phones from one store, no US PC parts or appliances. That is the
  next job, not this entry's.

## 2026-11-01 — More US coverage: Apple iPhones and LG appliances

Bill wants US visitors (see "Default to the visitor's region" above). The US catalogue had 8 phones from one store and no whitegoods. Apple US now adds its iPhones (73 offers: each model page's `"products"` JSON, carrier-locked entries skipped) and LG US adds fridges (79), washers and dryers (77) and dishwashers (41) from the same JSON-LD listings it already reads, with filters, pedestals and parts refused. The sandbox can no longer reach stores, so `.github/workflows/probe-stores.yml` (run by hand) tries scrapers and candidate URLs from GitHub's network and commits nothing. The big US PC-parts and appliance retailers (Best Buy, Newegg, B&H, Micro Center, Home Depot, Lowe's, AJ Madison) are still behind bot protection and stay out (docs/stores/us.md).

## 2026-11-01: eBay and Amazon rows look like the other price rows

The owner: "the ebay and amazon links should blend in and look exactly the same as the other price rows … reflect that
change on the other sites that require it." Paid marketplace rows (eBay, Amazon, and TCGplayer where it is pinned) keep
their place and their "Ad"/paid-link label, but lose their brand tints and brand-coloured buttons: they use the same row
and the same button as a store. They are still never counted as a store and never re-ranked by commission. This
reverses the 2026-10-30 "bright, catchy colour" pinned rows; eBay ad strips and panels outside the price rows keep
their own look.

## 2026-11-01 — 69 more stores through one reader, and eBay covers every product before repeating one

Bill: "we need to do a scan, and we got to aim for a 100+ stores. Across all regions. I can see that the US we have less stores than Australia … Same as the UK." And for eBay: "prioritize the US first … aim for coverage … for some products, maybe the price gets refreshed once a week … we're not just using our eBay code on the same thing every day."

**Stores.** 677 candidate stores were surveyed from GitHub's network (`scripts/probe-auto.ts`, run by *Probe stores* with a `survey` file; the lists are `docs/stores/candidates*.txt`). Most of the big chains are custom-built or behind bot protection and stay out (docs/stores/us.md, uk.md). Of those that serve a public product feed (Shopify's `/products.json` or WooCommerce's Store API) in the region's currency, 69 sell new product in our categories and were added: 41 in the US, 15 in the UK and 13 in Australia (counts with data: US 29 → 70, UK 21 → 36, AU 34 → 47; 153 in all). They include the US's first PC-parts store (Xidax), its first appliance-and-electronics generalist (Beach Camera), espresso specialists (Whole Latte Love, Seattle Coffee Gear), hi-fi and headphone dealers, camera shops and the brand stores; the UK's Appliance City and Gerald Giles (whitegoods), Audio Emotion and Home AV Direct; Australia's Billy Guyatts and Austin Computers.

* **One reader, one line per store** (`scripts/scrapers/auto-shopify.ts`). The store file names only its categories. Every listing still goes through the shared title checks every other store uses (`IS`, `junk`, `badPrice`), plus a per-category `GUARD` for what generic shops sell that electronics shops don't (valve-amp "vacuum tubes", espresso "kits", power stations, IEMs called "monitors", speaker cables, store bundles, `(SOLD)` trade-ins, "BAD BOX" stock, maintenance plans). A listing that fails is left out, never guessed into a category. Categories were chosen per store from the survey's samples, not from what the checks happened to take: the survey showed, for example, that a toy store's "laptops" are toy laptops.
* **A vendor that is the store's own name is no brand** (Pauls TV, Mymemory), nor is a distributor list; brand stores name their brand.
* **Left out on purpose:** dropshippers selling unbranded or furniture lines (Oz Appliances), stores whose survey showed mostly parts or PA gear in our categories (Paul's TV, GPD Store, Advexure), shops whose currency is not the region's (Edifier US and Kanto bill in CAD, Lefant in EUR), and every store that returned 403, a challenge or a timeout (never worked around).

**eBay: coverage first, the US first** (`plan` in `scripts/ebay-prices.ts`). The 35% daily tier is gone. Each run's queue is: every product never priced on eBay, then every product due again (seven days after its last check, three when it has Google impressions), each group the US first, then Australia, then the UK, most in demand first within a region; only spare calls go to the stalest of the rest. Nothing is searched twice before every product over the floor has been searched once. With about 30,700 products over the floor and 4,950 calls a day, a full round takes about six days, so "once a week" holds; a listing is kept until nine days old (it was five, which would have dropped weekly prices before their next check). The new stores' products are never-priced, so they go first, the US's first.

After the first test scrape the reader also refuses store-made bundles in every category ("… Bundle", "w/ …",
"Protection Pack", "2 Pack", "+ 3 Year"), graphics cards in cameras, microphones in headphones, and 100 V, pendant
and wall-hanging speakers. Categories that held fewer than three real products at a store were dropped from it
(Moon Audio and Upscale Audio soundbars, Len Wallis TVs, Home AV Direct speakers).

## 2026-11-01 — Store survey round 2: 43 more stores (US 70→88, UK 36→48, AU 47→60)

A second list of 457 candidates went through the same survey (`docs/stores/candidates3.txt`); 43 stores read cleanly
and passed a test scrape. The samples showed new kinds of wrong product, so the shared guards now also refuse:
furniture "consoles" (media and record storage, recliners), amplifiers, turntables, valve and guitar bodies and
security cameras in cameras, microphones in washing machines, robot vacuums sold with a camera or scale, car vacuums,
drone service plans, cases and lights, and anything sold "repackaged", "reconditioned" or as an international
version. Left out: Leica Store Miami (mostly accessories), Di Bartoli (the store stopped answering mid-read), and
6th Ave's own kits (only its plain cameras and watches are read).

## 2026-11-01 — Store survey round 3: 17 more stores (US 88→92, UK 48→54, AU 60→67)

399 more candidates (`docs/stores/candidates4.txt`) gave 17 clean stores, mostly hi-fi dealers and two big LEGO shops
(Brickville, Toyworld Bendigo). The Audio Tailor and Aussie Hi-Fi are one stock on two domains, so only The Audio
Tailor is read. "Floor stock", "pre-loved" and "ex-floor" now count as not new, and speaker "packages" (a pair plus
an amplifier) are refused. Yield is falling (from 10% to 4%), so later rounds use brand dealer lists and
regional brand stores rather than guessed domains.

## 2026-11-01 — Store survey round 4: 28 more stores (US 92→100, UK 54→67, AU 67→74)

Guessed domains had run dry, so this round's 173 candidates (`docs/stores/candidates5.txt`) came from published lists:
Lelit's UK dealer list, a list of independent UK LEGO shops, La Marzocco Home's Australian roaster partners, and the
regional stores of brands already read. Independent LEGO shops turned out to be the richest UK source (ten shops,
3,100 sets), and roasters that sell home machines the richest Australian one. A lone minifigure ("NJO0366") carries
digits that look like a set number, so the reader now refuses minifigure codes; coffee-machine servicing and
"value"/"power" packs are refused too. The US reaches 100 stores with data.

## 2026-11-01 — Store survey round 5: 17 more stores (UK 67→73, AU 74→85)

161 candidates (`docs/stores/candidates6.txt`) came from more published lists: UK and Australian hi-fi dealer
locators, specialty coffee roasters that sell home machines, independent LEGO shops and Toyworld franchise stores
(toyworld<town>.com.au). Coffee roasters and hi-fi dealers gave most of the clean stores. Clumsy Goat, Rave Coffee and
Lakeland show UK prices without VAT on their feeds, so they are left out: a price a buyer cannot pay is worse than
no price. "+" bundles and loose motors are now refused in vacuums, and Haden is read only for the categories that held
three real products (its dishwashers did not).

## 2026-11-01 — Store survey round 6: 4 more stores (UK 73→75, AU 85→87)

109 candidates (`docs/stores/candidates7.txt`) gave nine readable stores, and four passed: Kiss the Hippo and Horsham
Coffee Roaster (UK coffee machines), Sydney Hi-Fi Mona Vale and Klapp AV (AU speakers, soundbars, headphones). Left
out: Workshop Coffee (every machine is sold with its own coffee subscription, a store bundle), Willow (one brand's
own appliances, which no other store sells), Audio Concept (custom-size soundbars), and roasters with one machine.
The two AU hi-fi shops skip in-wall and in-ceiling speakers, single left or right earbuds, isolators, "packages"
and speakers sold "(each)", which would compare one speaker with another store's pair.

## 2026-11-01 — Store survey rounds 7–10: 22 more stores (UK 75→89, AU 87→95)

Four more lists (`docs/stores/candidates8.txt` to `candidates11.txt`, 731 candidates) gave 22 stores that passed a
test scrape: UK hi-fi dealers (Holburn, HiFi Lounge, Hi-Fi Stereo), coffee roasters that sell machines, Fenwick,
Zatu Games and Appliance Superstore, brand stores (COSORI, Levoit, Audeze UK; KitchenAid and Tefal AU) and Australian
hi-fi shops. Mirrors are read once: Bentalls is Fenwick's own stock, The Coffee Collective's products are The Espresso
Shop's, Townsville Hi-Fi is Gold Coast Hi-Fi's, and Shark (sharkclean.com.au), Dreame and Narwal AU were already read
under other ids. The candidate check now also skips every site in the retailer registries. Left out: Workshop
Coffee-style machine + subscription bundles, a drone shop selling training courses, an espresso parts shop, a radio
shop, a games shop whose "speakers" were Magic cards, and Appliance Superstore's vacuum drawers, hobs and hoods.

## 2026-11-01 — Store survey rounds 11–14: UK and AU pass 100 stores (UK 89→103, AU 95→101)

Guessed domains had stopped working (round 11: 228 candidates, 2 stores). Rounds 12–14 found shops instead by
searching for popular products ("Sonos Era 300 buy UK", "LEGO 10316 Rivendell", "Dyson V15 Detect") and surveying
whoever sold them (`docs/stores/candidates13.txt` to `candidates15.txt`). This turned up the largest new stores of
the whole survey: Atlantic Electrics, RDO, London Appliances and Stuart Westmoreland (UK appliances), BiRite (AU
appliances) and AJ Toys, Toys N Tuck, Brick-a-Brac, Sam Turner and The Playroom (LEGO). 20 stores were added: UK +14
(Doug Brady Hi-Fi, AJ Toys, Atlantic Electrics, AOL Cookshop, RDO, Stuart Westmoreland, London Appliances, Toys N Tuck,
Balance Coffee, Brick-a-Brac, Potters Cookshop, Start Fitness, Sam Turner, Let's Run) and AU +6 (The Audio Room,
Custom Home Theatre, BiRite, Videoguys, The Playroom, BuyMobile). "Box opened" and ex-display stock is refused at the
appliance stores.

Left out: shops that show prices without VAT (Audio Gold, Total Cards, the trade CCTV and catering suppliers WME and
Canmac), resellers with marketplace-style listings (Gadcet, ScreenMoove), and The Appliance Guys AU, whose prices
include delivery, installation and removal. Next time, search for products first: it found more real stores in 60
candidates than guessing did in 700.

## 2026-11-02 — Black Friday page

`/black-friday`, `/us/black-friday` and `/uk/black-friday` show the region's deals (`DealsView`) under a Black Friday
heading with the year's dates, at one URL kept every year so links and rankings carry over. Black Friday is the biggest
tech-buying search of the year and the page has to be indexed weeks before the day (27 November 2026), so it ships now.
Sitemap tier 1 with the other hubs; footer links in every region. Never a "was" price we can't back up, a countdown,
"ends soon" or an invented sale. Dates are pure (`src/lib/black-friday.ts`, tested). Part of the passive-growth plan
(owner, 2026-11-02: no daily Reddit posts).

## 2026-11-02 — Free price widgets

`/embed` lists two free things a reviewer, blogger or forum can keep: a live price badge (`/embed/price?p=<product
address>`, an iframe plus one plain text link to the product page, the part search engines credit) and a plain-HTML
category link with no iframe. The daily outreach offers these instead of asking for a link (passive-growth plan, owner
2026-11-02). The badge is a route handler with no dynamic segment (the address is the `p` query), so the "every
[segment] is prerendered" rule doesn't apply and it renders on request like a product page: it traces the catalogues,
sets its own day-long `Vercel-CDN-Cache-Control` and `frame-ancestors *` (only this response can be framed; nothing in
`next.config.mjs` changed except the trace), and is noindex. A region with no data throws instead of caching a 404.
`/embed` is a neutral page (header follows the visitor's region) built with the deploy.

## 2026-11-02 — Self-updating price report

`/price-report` is one neutral page, kept at one URL and built with each deploy from that day's catalogue: per region,
stores and products priced, how often the cheapest store is 10%+ under the dearest for the same model and size, and
that share per category. It leads with the 10% share, not the median gap, because many products sell at one list
price everywhere (the US median is 0%), and the share is the honest "does comparing pay" number. It is the citable
asset the daily outreach offers tech writers (passive-growth plan, owner 2026-11-02). Pure numbers in
`src/lib/price-report.ts` (tested): in-stock outright prices only, one gap per product from the variant most stores sell.

## 2026-11-02 — Seasonal sale pages

`/boxing-day`, `/january-sales` and `/lunar-new-year`, with `/uk/…` and `/us/…` (owner-approved growth plan,
2026-11-02): one URL per region, kept every year like `/black-friday`, built weeks ahead so they are indexed
before the day. Each is the region's deals page under the event's heading (`DealsView` with `sale`). The intro
states where the day is a sale day as a fact, never as the page's region. Dates, the year a page is about (it
rolls over a week after the event) and the intro are pure in `src/lib/sale-seasons.ts`
(`tests/sale-seasons.test.ts`); Lunar New Year is a published-date table to 2040 (6 February 2027). Footer and
sitemap. Never a "was" price, a countdown or an invented sale.

## 2026-11-02 — Four new categories: small kitchen, coffee gear, hair tools, BBQs

From the approved consolidation plan (owner, 2026-11-02): Compare Empire is the general store for broad categories,
so hair care, small kitchen, BBQs and coffee gear come here as categories, in every region, rather than as new sites.

- **What each holds.** Small Kitchen Appliances: stand and hand mixers, blenders, food processors, kettles, toasters,
  microwaves, juicers, benchtop cookers and contact grills. Coffee Grinders & Gear: burr grinders, pour-over kettles,
  scales, manual brewers (AeroPress, V60, Chemex, plungers, moka pots) and milk frothers. Hair Dryers & Stylers:
  dryers, straighteners, curlers, hot brushes and stylers (Airwrap, FlexStyle) and hair clippers. BBQs & Pizza Ovens:
  gas, charcoal, pellet and kamado BBQs, smokers, griddles and outdoor pizza ovens. Two new departments, "Hair &
  Beauty" and "BBQs & Outdoor"; the kitchen two join "Kitchen".
- **They are appliance categories** (`scripts/scrapers/appliances.ts`): new-only, parts refused, model code first.
  Accessory nouns are tested only on the part of a title before "with" / "incl." / "+", so "Supersonic Hair Dryer
  with Diffuser" is a dryer and "Diffuser for Supersonic" is not. Each category refuses the others' look-alikes:
  a gooseneck kettle is coffee gear, never a kettle; a kitchen brand's "grill" is a benchtop grill unless the title
  says gas, charcoal, pellet or outdoor; a bag of coffee whose grind option names a brewer is not a brewer.
  Manual brewers (AeroPress, Chemex, drippers) left Coffee Machines for Coffee Gear.
- **Brands without renames.** The new brands (Weber, Wilfa, Moccamaster, ghd…) live in their own table, read only
  for the four categories: added to the shared one they renamed, and so re-URLed, existing coffee-machine and
  air-fryer products. Every existing catalogue was rebuilt before and after and compared: no slug changed.
- **Small kitchen keeps its type nouns** in the product key: a range's kettle and toaster share every other word.
- **JB Hi-Fi** is read for hair tools and grinders only: its kettles, toasters and blenders run to a thousand-odd
  product pages inside the 40-minute budget the older categories share.
- **Stores** come from re-surveying every store already read (one catalogue read gives every category, so this costs
  no extra requests), the earlier candidates with kitchen, coffee, hair or BBQ names, and 139 shops found by
  searching for popular products (`docs/stores/candidates16-*.txt` to `candidates18.txt`).
  The survey's samples drove a second round of refusals: built-in ovens and range cookers "with grill", espresso
  machines' drip grills, cookware grill pans (Le Creuset, Staub, Lodge…), coffee sold "ground for" a brewer, gift
  and tasting packs, trade-ins, ex-display stock, and any part named for the product it fits ("Gas Burner for
  Ooni Karu"). Left out: Salons Direct (trade prices ex VAT), The Espresso Shop .com (mirror of .co.uk), Espresso
  Underground (parts), Electricals Online (sensor lights), Coffee Compass (beans only).
- **First count** (test scrape, 2026-11-02, stores with 3+ offers): AU bbqs 12, coffee gear 35, hair 8, small
  kitchen 11 (plus JB Hi-Fi, The Good Guys and Betta); UK 14 / 36 / 6 / 18; US 12 / 17 / 8 / 16. Hair tools and
  BBQs are the thin ones; the next survey should target salon suppliers that show VAT-inclusive prices and BBQ
  specialists.

## 2026-11-02 — Share buttons and shared saved lists

Word of mouth (owner, 2026-11-02). The product page's Share button now names the real gap (cheapest and dearest
in-stock outright price from two different stores, one currency) and the quick view has one too: the phone's share
sheet, else copy the link, no pop-up, no reward (`src/components/ShareButton.tsx`). The saved list can be shared:
`/saved?l=/phones/a,/us/tvs/b` carries up to 50 product paths in the link, nothing is stored, the shared view is
read-only with "Keep this list", and each item says its cheapest store (`bestStore`, added by `/api/products` only, so
no page grows). `/saved` stays noindex and out of robots. Every shared link carries `utm_source=share&utm_medium=<product|list>`
(`src/lib/share-link.ts`, tested); the button sends a Vercel `share` event and `ShareArrival` one `share_visit` per
tab, which RiftCompare's weekly growth report counts. No new function and no per-product share image.

## Sites that grow each other: the family feed, cluster blocks and short footers (2026-11-02)

Owner, 2026-11-02: "We need each site to help each other grow as a team effort", and the
footer family lists were "a bit convoluted … I'm wondering if it actually helps". Plan:
"Sites that grow each other" in the consolidation doc (https://claude.ai/artifact/QjrWGrfBqH4sKctwdjwptK).

- **Three clusters** (`src/lib/family-network.ts`, the same file in every repo): card games
  (Rift, OP, Dex, MTG, Gundam, Lorcana, YGO, Cyberpunk), hobby (Wargame, Figure, Gunpla on
  Gundam Compare) and tech (Compare Empire, CamCompare). KaeYoung stays out.
- **The family feed.** Each site's own daily data job writes `family-feed.json` (its best real
  deals and pre-orders today, per region) beside the data it already commits, and copies its
  cluster sisters' feeds from raw.githubusercontent.com into `family-cluster.json`. Pages read
  the committed file: no database of another site, no request-time fetch, no new function. A
  feed older than four days, from the wrong site, with a link off its own host or a saving that
  isn't the arithmetic of its two prices is dropped (`validFeed`), so a block shows less, never a guess.
- **One block per page**, on the deals, Black Friday and pre-order pages: one tile per sister with
  its best item in the visitor's region, else the US price in its own currency. Labels never name
  a country. Plain followed links inside a cluster.
- **Footers: one short line.** The sites of our own cluster by name, then one "A Compare Empire
  site" link to https://compareempire.com/network, which lists every site. Why: nothing counts
  footer clicks, footer links get few, and Google gives little weight to sitewide links between
  one owner's look-alike sites (12 sites all cross-linked in every footer is the pattern it can
  read as a link scheme). Cross-traffic should come from the price blocks, which people have a
  reason to click.
- **Here:** `/network` is the network page; the deals and Black Friday pages (all categories) show
  CamCompare's three best camera deals for the region; a camera's page links the same model on
  CamCompare when `sameProduct` finds exactly one (a kit, a combo or two candidates is no link);
  and our feed lists every camera page so CamCompare links back. The cluster file is traced into
  the product function (`next.config.mjs` RUNTIME_DATA).

## 2026-11-02 — Amazon Associates: following the Operating Agreement's Dos and Don'ts

The owner sent Amazon's own "Operating Agreement: Top Dos and Don'ts" page (2026-11-02: "make sure you
are following these instructions for all amazon affiliates"), and every site was audited against it.
The rules we keep, on every Compare Empire site:

- **Disclosure beside every Amazon link** ("Ad" / "Paid link"), and Amazon's statement "As an Amazon
  Associate I (we) earn from qualifying purchases." in the footer of every page.
- **Amazon's trademark notice** in the footer of every page: "Amazon and the Amazon logo are trademarks
  of Amazon.com, Inc. or its affiliates." No Amazon logo, screenshot, review or Amazon's own colours
  (its orange): the page "Don't use style or color of Amazon site which may cause confusion".
- **Links lead to a specific product** (an ASIN, or a search for that exact product's name), never a
  category or generic search: "All the links or buttons on your site should take customers to specific
  products on Amazon."
- **No Amazon link in a pop-up or layer**: the quick views show none; product pages carry the row.
- **Never Amazon prices in price tracking or alerts** ("Don't track prices or set price alerts"), and no
  Amazon link or trademark in any email, SMS or printed material.
- Every link tagged, rel="sponsored nofollow"; no incentive (cashback, discount) for buying through it.
- Here: no Amazon link in the search box or palette (free text, in an overlay) or the quick view; the
  Amazon row lost its orange dot and orange hover; the footer carries the trademark line.

## 2026-11-02 — The country chooser in the home hero, with drawn flags

Owner: "the region switcher must be more prevalent on all sites, on the main home page hero etc … and have
the flags as well". Every country's home (`HomeView`) has a "Prices for" row of flag chips above its search
(`HomeRegionPicker`): plain links to each live country's home, the current one marked with its currency,
and each click remembered (`rememberRegion`) so `region-boot` does not move the visitor back to their time
zone's home. The header switcher stays.

- **Flags are inline SVG (`src/components/Flag.tsx`), not the `REGIONS[].flag` emoji and not image files.**
  Windows draws a flag emoji as two letters ("AU"); image files would be new requests and hosting. The
  header switcher, its menu, the region notice, the stores page and the price report draw it too. The same
  file is in every Compare Empire repo that has a region switcher; keep the copies identical.

## 2026-11-02: Nobody is moved to another region on a guess

Since 2026-11-01 a visitor on another region's page was moved in the browser to their time zone's copy (`REGION_BOOT_SCRIPT`).
Crawlers were excluded, but Search Console then reported `/us/routers` as "Duplicate, Google chose different canonical"
(`/routers`), and Google's own guidance is not to redirect automatically on a guessed location. Now only a visitor who
PICKED a region (header switcher or the notice's buttons, kept in localStorage) is moved; everyone else stays on the URL
they opened and `RegionNotice` offers "Switch to <region> prices", linking the page's own hreflang alternate (their
region's home when the page has none). The owner's 2026-11-01 rule still holds: the visitor's region is the default
everywhere it is chosen without a URL (neutral pages, the switcher), and the root stays the US home.

## 2026-11-02 — At most one production build every 12 hours, and no branch but production deploys

**Why.** The owner capped Vercel spend at $5–6 a day across every site. 1 November cost $11.82 (normally
$2–4), and Build CPU was the largest line ($4.26), followed by CDN requests and ISR writes, which every
build multiplies (a deploy empties the page cache, so the next crawl re-renders and re-writes every page).
The `[deploy]` gate itself held; its premise did not: sessions landed 7–14 `[deploy]` commits a day per site
(manual "release now" runs and `[deploy]` in merge subjects), RiftCompare, OP, MTG and DexCompare alike.
Compare Empire's site built on every push to its production branch (84 commits that day) and CamCompare on
every three-hourly price commit, because neither had the gate.

**What.**
- `scripts/vercel-ignore-build.sh` skips a production `[deploy]` commit when the last production
  deployment (`VERCEL_GIT_PREVIOUS_SHA`, set by Vercel in that step) is under 12 hours old; the commit
  rides the next release. `[urgent]` in the SUBJECT overrides it, and only when the owner says a release
  cannot wait. An unset or unreadable last deployment builds (fail open). `tests/deploy-gap.test.ts` pins it,
  and the file is the same in every Compare Empire repo.
- `vercel.json` `git.deploymentEnabled` starts with `"**": false` and enables only the production branch
  (Vercel: when a branch matches several rules, any `true` wins). No preview is built for any branch or pull
  request, `[preview]` included; the older per-branch `false` entries stay for orphan commits' own copies.
- So "push to prod" means land on the production branch; the release reaches visitors within a day.

## 2026-11-02 — No link prefetching, no crawling of query URLs, a lighter search index

**Why.** This project was the team's most expensive this cycle ($11.08: Fast Origin Transfer 50 GB, Fluid CPU
16 h, 1.95M CDN requests, 3.1M ISR reads, 24 h of build CPU). Builds are now capped (entry above). The rest is
pages rendered or read from storage instead of served from the CDN:
- 74 of 93 `next/link`s prefetched. A category or deals page put dozens of product links in view, and each
  prefetch is an RSC request, which `next.config.mjs` deliberately never CDN-caches, so every one was a full
  server render of a product page (~150 KB), or an ISR read for a static page.
- Crawlers walked `?v=`/`?utm_` variants of product pages. Each query string is its own CDN entry, so each was a
  fresh render, and every deploy (up to 8 a day until today) emptied all of them.
- The search index was every product in a region with its image URL: 8.4 MB (1.5 MB gzipped) in the UK, fetched
  whole by each visitor who opens search.

**What.** Every `<Link>` carries `prefetch={false}` (`tests/cost-rules.test.ts`). `robots.ts` disallows `/*?` with
allows for `/_next/`, `/og` (share images) and icons, plus RiftCompare's scraper list. The search index keeps
thumbnails for the 2,500 most popular products only (`SEARCH_IMAGE_LIMIT`), cutting it by about a third. Google
still reads every page: sitemap URLs carry no query and canonicals are clean.

## 2026-11-03 — Footers link only card sites to card sites; every other site lists no sisters

The owner asked whether linking every Compare Empire site together helps or is a risk for search and for how the
sites look. Verdict: a sitewide footer link between sites one person owns carries little ranking value (Google
discounts it), and a mesh of unrelated sites (camera, appliance and figure sites in a card site's footer) can read
as a link network and looks odd to a reader. The owner said do it.

- `footerSisters()` in `lib/family-network.ts` (same file in every repo) now returns the other card sites for a card
  site and nothing for any other site. Gundam's Gunpla side no longer pulls WargameCompare and FigureCompare into its
  footer; the engine footer's heading is "Other card games".
- WargameCompare, FigureCompare, CamCompare and Compare Empire show no sister list in their footers, only one
  "A Compare Empire site" link to compareempire.com/network (Compare Empire: its own /network), the one page that
  lists every site. KaeYoung still links none.
- Anchors stay the brand name only, and links stay plain followed links: they are honest links between sites with
  one owner, not paid, so no `sponsored`/`nofollow`.
- Kept: the "Other card games" / hobby / tech price blocks on deals, Black Friday and pre-order pages
  (`clusterSisters`). They sit on a few pages, show real prices a reader of that page may want, and are not sitewide.
## 2026-11-03 — A share card that says "price comparison" at thumbnail size

**Why.** Owner: the link preview should be "more visual", so that "even from far distance, people can tell what
this website's going to be about". The old card was a text headline on a pale background ("Is that sale actually
real?"), which at feed-thumbnail size read as nothing in particular.

**What.** One template (`src/app/og/route.tsx`) for the home pages, categories and products: the brand's violet,
a two-to-three-word headline in Archivo Black ("Compare prices.", "Cameras", the product name), and a white panel
of one real product's store prices: the three cheapest in-stock outright stores and the dearest, the cheapest in
green with a tick, and "Save $X vs the dearest store" when the gap is at least 3%. Home and category cards add a
row of three product photos under the headline. `src/lib/share-rows.ts` picks the rows (never eBay, plans or
out-of-stock offers; each store once) and the lead product (most stores, a 4–35% gap: wider is usually a list price
against a sale and reads as a trick; two stores as a fallback). A page with no rows of its own (deals, sale seasons)
draws grey bars, never invented stores or prices.

**Cost.** No new function: it is the same edge route, cached a day by the CDN, and the page that links it is the
only thing that reads the catalogue. The card's URL carries its prices, so it changes when they do. Fonts are
subset to Latin (60 KB). Store photos are fetched by the route and dropped unless PNG/JPEG under 3 MB within 2.5 s,
so a slow or WebP photo blanks one tile instead of failing the card.

## 2026-11-03 — The quick view shows the product's own link

**Why.** Owner: "quickview popup should have a link change as well for all sites, instead of using the same link". The
pop-up kept the list page's URL, so a copied or bookmarked link lost the product, and Back left the page instead of
closing the pop-up.

**What.** Opening a quick view pushes the product page's own existing URL (the product's own path, plus `?v=<variant>` once a size or colour is picked, as the share button already did) with `history.pushState`
(`src/lib/quick-view-url.ts`, the same file on every site). Back closes it and restores the list's URL, Forward reopens it,
closing it (×, Escape, the backdrop) steps back, so the history never fills with pop-ups. "See price history and details"
only hides the pop-up and navigates to the URL already shown, which Next turns into a replace: Back from the product page
goes to the list. The entry copies Next's own history state (`__NA` and the router tree), so the app router passes the
push through and the page under the pop-up never re-renders.

**SEO.** No new URL exists: the link is the canonical product page, which a reload, a share or a crawler gets in full
server HTML. Never a `?view=` or `#` variant (duplicate URLs, extra CDN copies). Pinned by `tests/quick-view-url.test.ts`.

## 2026-11-03 SEO audit: home titles, alt text, WebSite entity, brand breadcrumbs

Bill's network SEO audit read the AU home title as 76 characters ("Compare Empire Australia — compare tech prices across
131 Australian stores"), cut off in results, and 45 of 87 homepage photos without alt text. Home titles are now keyword
first, brand last, all within 60: "Tech Price Comparison: Phones, Laptops, TVs | Compare Empire" (the root, still naming no
country) and "Compare Tech Prices in Australia / the UK | Compare Empire". Every product photo (search, palette, guide
cards, category tiles, Amazon picks, gallery thumbs, brand list, compare picker, guide tables, embed) carries the product
name. The layout's JSON-LD adds a WebSite beside the Organization, and brand pages show a breadcrumb with a BreadcrumbList.
Already in place: Product + AggregateOffer and breadcrumbs on product pages, breadcrumbs + FAQPage on categories,
reciprocal hreflang with the US root as x-default, price history on every product page, and no automatic geo-redirect
(only a visitor who picked a region is moved; crawlers never; 2026-11-02). `tests/seo-audit.test.ts`.

## 2026-11-03: Amazon AU prices from the Creators API, switched on by its keys

The owner's Amazon Associates AU account was approved; he asked for Amazon price rows "using the API". Amazon's
only product API is now the Creators API (PA-API 5 was retired in 2026). It opens only to accounts with
qualifying sales (third-party guides say 10 in the last 30 days), is closed again after 30 days without one,
and starts at 1 request a second and 8,640 a day. So the code ships now and does nothing until
`AMAZON_CREATORS_AU_CLIENT_ID` / `_CLIENT_SECRET` (and `_VERSION`, 3.3 by default) exist, in GitHub secrets
for the ASIN finder and in Vercel for the build. Without them, or while Amazon refuses, every product page
keeps today's "Check price on Amazon" row.

- **ASINs are found in GitHub Actions, prices by the build.** `scripts/amazon-asins.ts` (daily refresh,
  `AMAZON_SEARCH_BUDGET` 400 searches) keeps a result only when `lib/listing-parse.ts` (the parser the
  catalogue itself uses, moved out of `build-catalog.ts`) reads its title as the product's own group key and
  variant; misses are retried after 30 days. ASINs may be stored, so `data/amazon/asins-au.json` is
  committed; `status-au.json` says what the last run did (off, refused, ok). `scripts/fetch-amazon-prices.ts`
  runs before `next build` (`AMAZON_BUILD_CALLS` 100 getItems calls, ten ASINs each, about two minutes),
  most-compared products first, and writes the git-ignored `data/amazon-live/au.json`: Amazon's licence lets
  a price be kept 24 hours and shown with its time, and a commit would keep it forever. It never fails a build.
- **Where it shows.** Only the product page's Amazon row (`PinnedMarketplaces`): the variant's own `/dp/`
  link once its ASIN is known (placement `product-asin`), and the new, in-stock, AUD buy-box price with
  "as of <time> Sydney time" and Amazon's disclaimer under the marketplace box. The page drops a price over
  24 hours old (`isFreshAmazonPrice`), and the browser checks again because the CDN keeps pages for hours.
  A price outside 60%–160% of the variant's store median is dropped. Never in a sort, the "Cheapest" badge,
  deals, alerts, history, feeds, metadata, JSON-LD, the quick view or another region
  (`tests/amazon-api.test.ts` pins the reader to `ProductView`). The row stays an ad, outside the store order.

## Site reviews move to RiftCompare's shared queue (2026-11-03)

The owner wanted RiftCompare's rating pop-up on every site, each site's reviews public, and every written review approved in
RiftCompare's admin (riftcompare.com/admin/reviews); star ratings count at once. From now on the "Write a review" tab of the
feedback widget and the new corner card (`components/site-reviews/RateCard.tsx`, after 4 pages and 3 minutes or on return from
a store tab, at most three times 14 days apart, always closable) send to `https://riftcompare.com/api/site-reviews`, and nothing
new is written to the `reviews` table. The reviews already there stay where they are and keep showing: `ReviewsSection` merges
this site's approved reviews (`/api/reviews`) with the shared service's (`/api/site-reviews/compareempire`, CDN six hours), and
the score counts both. Reviews still pending in this site's own admin are finished there. "Send feedback" is unchanged. While no
ad script is on the page the card says "We don't run banner ads, so if this helped, please leave us a review."

## 2026-11-03: "Hot right now": the year's big launches lead the homepage

Owner, 2026-11-03: "there are extremely hype products right now like the iphone duo and the galaxy fold 8 so we
should make sure we feature these as much as possible on the website home". Launch weeks are when buyers search,
and the catalogue already carries these phones in every region; the homepage didn't say so.

- **A hand-kept launch list, facts from the maker.** `src/content/launches.ts` holds each launch's name, pre-order
  and release dates, the last day it is featured, and the maker's own announcement as its source, with the day it
  was checked. No price is ever typed there. Today: iPhone Duo (pre-order 16 October, out 23 October 2026, Apple
  Newsroom) and Galaxy Z Fold8, Fold8 Ultra and Flip8 (on sale 7 August 2026, Samsung Newsroom).
- **Prices are the region's own stores'.** `lib/launches.ts` matches each launch to the catalogue by name; the
  listing with the most stores wins (then the cheapest), so a UK store that splits colours into their own products
  still finds the main one, and a pattern must not match a sibling (`Fold8` never takes the `Fold8 Ultra` row).
  A released launch no store in the region lists is left out; one still on pre-order shows "No store price yet".
- **Placement.** `components/HotLaunches.tsx`, straight under the hero on `/`, `/au` and `/uk`, newest release
  first. The day is the last import's (`catalogDay`), not the build clock, so the row changes only with data.
  Static and server-rendered like the rest of the page: no request-time read, no new build.
- Adding a launch is one entry; it drops off the homepage after `featureUntil`. The launch calendar (`/launches`,
  `/uk/launches`, `/us/launches`, `views/LaunchesView.tsx`, in the sitemap, linked from the row) lists every entry,
  coming soon then newest out, with its pre-order and release dates, the source link and the region's store price.
## 2026-11-03: A Creators page and a homepage bubble, like RiftCompare's

Owner: "having the creators page for all of these sites as well is really, really good. Like just a bubble and then a
really nice formatted creators page, just like how RiftCompare does it." Word of mouth from creators and visitors is the
sites' main growth channel, so every site gets one.

`/creators` is RiftCompare's page in Compare Empire's theme, without the parts that need a database: the list is the
static array in `src/lib/creators.ts` (empty until the first creator agrees; the grid shows "Your channel here" spots,
never an invented creator), applying is a pre-filled email to `CONTACT_EMAIL`, and there are no creator codes. "Buy them
a coffee" is the creator's own Ko-fi, Patreon or tip page: the site never handles the money. `CreatorsCornerBadge` is the
bubble in the homepage hero (top-right from sm, a centred pill above the headline on a phone); the footer and the sitemap
link the page. Prerendered like /about: no data or request read, no ISR. Not called "partners" anywhere: that word means
the affiliate links.

## 2026-11-04: The big chains: Officeworks read directly, the walled ones through their affiliate feeds

Owner: "We are missing some stores in compareempire. Especially Australian favourites like officeworks. We need all of
the big websites on it … all big stores captured with no gaps." The audit (`docs/stores/big-stores.md`) found that
nearly every national chain in all three regions walls off server-side reads (Akamai, Cloudflare, PerimeterX), and the
survey rules forbid going past a wall or using a key lifted from a page's JavaScript (Target's redsky, Costco's
GraphQL, Myer's Constructor, Officeworks' Algolia).

- **Officeworks is read through its own public, keyless catalogue API** (`/catalogue-app/api/products?sku=…` and
  `/prices/<sku>`, the calls its product page makes), with the product sitemap as the SKU list. The prices endpoint
  is the price the page shows; the `edlpPrice` attribute is the fallback and the "was" price. Only products still
  `rangedOnline` are kept. About 200 product calls and one small price call per kept product, spaced out.
- **Every other walled chain gets a feed-gated store file** (`scripts/scrapers/feed.ts`, `feedStore({...})`): it
  reads the chain's affiliate-network product feed once the `FEED_URL_<CHAIN>` GitHub secret exists and exports
  nothing until then. The feed is the chain's own daily export of every product, price, stock and tracked link, so
  it is both the legitimate door and the one that pays. Prices in another currency, non-new condition and
  untracked links are refused by the reader, as a store's listings would be.
- **A chain with no listings is not a store yet.** `/how-we-pick-stores` and `llms.txt` now count and list only
  `activeRetailers` (stores with listings), so the 35 gated chains don't appear as stores the site compares until
  their feed is live. Nothing indexable changed for the stores that already have listings.
- Crampton & Moore (UK, Magento, server-rendered) and Peter's of Kensington, Harris Scarfe and Everyday Home Living
  (AU) are read directly; Appliance Central and Reliant answered the probe but gave the import a 403, and were dropped
  rather than worked around; Appliances Online is a next-round candidate.
- Kmart, Bunnings, Costco (all regions) and Micro Center run no affiliate programme we know of and block servers,
  so they stay out until that changes; their secret names are reserved in case a feed appears.
- Added the same day (owner: "this is also just for Australia we need to cover us and UK as well"): Best Buy's free
  Products API (`regions/us/bestbuy.ts`, `BESTBUY_API_KEY`: keyword searches per category through the feed rules, the
  Impact feed merged on top), and feed-gated files for Office Depot, Williams Sonoma, Kohl's, Macy's, Wayfair, BJ's
  (US) and Robert Dyas, Littlewoods, The Entertainer, Hamleys, Ryman, Jessops, Marks Electrical, Appliances Direct
  (UK). The owner's prompt is now ordered US, UK, then AU.

## 2026-11-04 — List your store: stores come to us

The owner stopped cold email outreach ("not really doing anything") and set the aim: be popular enough that stores
ask us, and encourage the ones that do. Every Compare Empire site now has `/list-your-store` (shared
`ListYourStore.tsx` + the `ListStore` form in `ReportForms.tsx`), linked from the footer, `/contact` and the stores
page: what a store gets (free, no contract, never pays to rank), what we need (a readable shop, own currency,
established), and what happens next (checked within a few days, reply through the store's own contact details).
The request is filed as a `suggest-store` report with `issue: "owner"`; RiftCompare's daily reports triage puts
those first and asks for a reply within two days. No email is asked for (the reports branch is public); no pop-up,
no cold email. RiftCompare and OP Compare keep their `/stores/suggest` page (now the owner pitch) and redirect
`/list-your-store` to it.

## 2026-11-05 — Wrong-price reports: a store's own market price, and nothing older than three days

Two visitor reports (`reports` branch) pointed at two importer faults, not two rows:

- **Shopify prices in the caller's currency.** Alternative Brewing and Barista Warehouse showed the Barista Express at
  "$497–$501" while both stores charge $699: Shopify Markets prices `/products.json` for the requester's country, and
  the runner is in the US, so a Markets-enabled store answered in converted US dollars (0.715x that day; the
  `country=US` read of the same feed reproduces it). Every Shopify read now carries the region's `country=`
  (`AU`, `GB`, `US`), as RiftCompare's and DexCompare's importers already do. `probe-auto.ts` never caught it because
  `/meta.json` reports the shop's base currency, which is right; the price was the wrong one.
- **No price older than three days.** The Edge 60 Pro showed Harvey Norman at $697 (the store: $1,199) because
  Harvey Norman had answered a challenge page instead of `__NEXT_DATA__` since 22 Oct, and "a failing store keeps
  yesterday's file" had served a two-week-old file as today's. `build-catalog.ts` now leaves out any raw file older
  than `MAX_RAW_AGE_DAYS` (3): a store that stays broken disappears from the site instead of showing a stale price.
  Harvey Norman and Mobileciti (403 since the same day) are bot walls, so their scrapers are removed rather than
  worked around; their retailer entries stay for history. JB Hi-Fi's product reads get 60 minutes instead of 40
  (half its categories were a week or more old under the 40-minute budget).

## 2026-11-05 — Store pre-orders find themselves

The owner asked for the sites to update themselves for new releases and pre-orders. `content/launches.ts` (2026-11-03)
is the hand-kept half: the hype launches, each dated from the maker. The automatic half is now the stores' own
listings: a listing is a pre-order when the store's availability says so (JB Hi-Fi's `PreOrder` tag, a feed's
availability `preorder`, both carried as `RawOffer.preorder`) or its title does ("(Pre-Order)", "PREORDER
November", "Coming Soon"; `lib/preorders.ts` `PREORDER_TITLE`, read at catalogue build for every source). `Offer.preorder`
and `PhoneSummary.preorderStores` carry it to the pages: the product row says "Pre-order" instead of "Out of stock /
pre-order", `/launches` gets "On pre-order at <region> stores now" (every such product, most stores first, up to 24),
and the home's "Hot right now" row fills its four cards with store pre-orders after the hand-kept launches
(`lib/launches.ts` `storePreorders`, which skips a product a hand launch already shows). Nothing is inferred: no ship
date is parsed from a title, the price is the store's pre-order price, and a product leaves the list the morning every
store simply has it in stock. The first import after this lands marks today's eleven pre-order titles (coffee gear, a
B&O headphone) and JB Hi-Fi's tagged pre-orders; a launch no store lists yet still needs its `launches.ts` entry.
`tests/preorders.test.ts`.

## 2026-11-05 — Thin pages out of the index: a 5,900-URL sitemap with real dates

Search Console for compareempire.com (the owner's analysis, 2026-11-05): impressions peaked near 30K a day on 26–27
October and were near zero by the 29th, with a 0.2% click rate; no manual action, nothing broken, the sitemap
submitted on 3 November with 2,619 of its ~13,500 URLs found. The reading: a new site that offered thousands of
templated one- and two-store product pages at once, which Google sampled and then throttled. Four changes, all of
which alter titles, metadata and the sitemap on purpose (the owner's "redesigns change no URL or title" rule, 2026-11-03,
is for design work; this is the search work it protects):

1. **One-store and sold-out product pages are `noindex, follow`** (`lib/indexing.ts` `productIndexable`: two or
   more stores and at least one in-stock outright offer). They stay live and linked, so a store that lists the product
   tomorrow brings the page back. A brand page whose every product is thin is noindex the same way. The sitemap
   (`lib/seo.ts`) now lists only products at three or more stores, in stock (`productInSitemap`, `SITEMAP_MIN_STORES`
   in Vercel widens it to 2 once Search Console shows this tier indexed), brands with an indexable product, and the
   head-to-heads: about 5,900 URLs (AU 2,997 products, UK 1,783, US 246, 368 brands) instead of 13,500. The old
   `SITEMAP_TIER` is gone.
2. **`lastmod` is each page's real last change.** Every URL used to carry the build time, which teaches Google to
   ignore the field. A product's is the last day any variant's best price moved (`productLastmod`, from
   `series.json`), else the day it was first seen; a category's and a brand's the newest of their products'; a
   head-to-head's the newer of its two; a guide's its date; a sale or deals page the import time; a static page
   (about, privacy…) none. The index dates each child sitemap by its newest entry.
3. **Store titles are decoded before they name a brand or mint a slug** (`scripts/lib/http.ts` `cleanTitle`, run on
   every raw title in `build-catalog.ts`): "Bowers &amp; Wilkins" had become the brand "Bowers &Amp; Wilkins" and
   the slug `bowers-amp-wilkins-…` on four speaker pages, "Weber&#174" (no semicolon) the brand on 17 US grills, and
   a feed's "[v::tx]" tag part of names. The next import merges them under the clean brand; the old product URLs
   301 to the clean slug when it exists (`cleanedSlug` in the product page's loader; a real "amp", as in "WiiM Amp",
   never redirects because the clean slug does not exist), and `/brands/bowers-amp-wilkins` redirects in
   `next.config.mjs`.
4. **The pages earning impressions get a title that answers the click and copy no two pages share.** Product titles
   are now "<name> price in <place>: <price> at <store>, <n> stores compared" (longest rung that fits 70 characters;
   `productTitle`), the description names the store; the About card gains a store-by-store sentence (cheapest, the
   next four, the gap to the dearest); and AU product pages link their category's guides and the brand page.

Not done, on purpose: no indexing requests, no sitemap resubmission (the index is read daily as it is). Recheck
Search Console around 25 November: the indexed count against the 5,900 URLs, and the click rate on iPad, Pixel,
router and Black Friday pages. `tests/indexing.test.ts`.
The owner asked for this release the same morning ("deploy now"), so it shipped as an `[deploy] [urgent]` commit
rather than waiting for the evening data release.

## 2026-11-05: Amazon API prices in every region, not only Australia

The US Associates account (riftcompare-20) was approved today, and the owner asked for Amazon's API prices as price
rows on every site. On this site the machinery from 2026-11-03 was Australia-only (`amazonFor` returned nothing
elsewhere, the scripts read `au` alone). Now `scripts/amazon-asins.ts` and `scripts/fetch-amazon-prices.ts` run for
every region with a tag (AU, US, UK), one file per region (`data/amazon/asins-<region>.json`,
`status-<region>.json`, the git-ignored `data/amazon-live/<region>.json`), and the product page shows the price in
the region's own clock. ONE credential: a Creators API credential is global, and access is per marketplace (it opens
when that store's own account has qualifying sales, about 10 in 30 days), so the AU-named variables
(`AMAZON_CREATORS_AU_*`) serve the US and UK too; `AMAZON_CREATORS_US_*` / `_UK_*` override them only if Amazon
ever issues a separate one. A store that refuses (403) is skipped and the next region still runs, so each
marketplace switches itself on the day its account qualifies. Everything else from the 2026-11-03 entry stands:
prices never committed, shown under 24 hours only, product page row only, never a sort, badge, deal or alert.

## 2026-11-05 — www is a 308 to the apex

The owner asked why compareempire.com gets under 100 impressions a week when it had 50K: "probably the www change".
Checked live tonight: `www.compareempire.com` resolves again and serves every page with a 200 and a canonical that
points at the apex, with no redirect. So the sequence was: www lost its DNS on 26 Oct, the site moved its canonical
host to the apex on the 27th (above), Google's index (mostly www URLs then) could reach nothing for days, impressions
fell from the 29th, and once www came back it was a second copy of the site rather than a redirect. The canonical tag
alone consolidates slowly. `next.config.mjs` now answers every www request with a 308 to the same path on the apex,
except `/api/ebay/account-deletion`, which eBay has registered under the www URL and challenges there
(`tests/routes.test.ts`). This rides the next release with the thin-pages work above; recovery is measured in weeks,
so the Search Console recheck stays at ~25 November.

## 2026-11-06 — Storage, bundles and configurations never share a page; the country and currency sit beside every price

The owner (2026-11-06): keep the country and currency beside the search results, since the UK and US editions leave
prices unconverted; test search with exact model numbers; make sure storage sizes or bundles are never treated as one
product. An audit of every region's catalogue (`scratchpad audit`: variants with two offers that disagree on a
capacity, a size, a bundle word or a price ratio over 1.8) found 2,468 doubtful variants, 119 of them with two
storage sizes in one price row.

What changed in the matcher (`src/lib/match.ts`, `match-more.ts`, `normalize.ts`; every rule has a real title in
`tests/`), always in the direction of keeping listings apart:

- Laptops, desktops and tablets carry a configuration signature as their discriminator (CPU, GPU, RAM, SSD, screen;
  tablets RAM and "2nd Gen"/"2nd Edition"); two listings that state different values never share a page, two that
  state the same or nothing may.
- A title with "bundle" is refused in phones, laptops, tablets and desktops: its price would sit in the phone's row.
- Samsung's "Galaxy A17 4G" is its own phone (sold beside the A17 5G at another price); "Enterprise Edition" is its own
  SKU, not a colour. Other brands' "4G" stays a network note.
- A colour written before the storage ("Apple iPhone 17 Black 6.3" 256GB") is a colour, not a phone per colour, when a
  number or model suffix is left; the UK had five iPhone 17 pages.
- A unit figure ("10.4L", "9 Cup", "4K", "3-in-1") is never a model code; a CPU-like code ("i5-13400F") never is either.
- RAM kits are keyed on the line words plus the signature (capacity × sticks, speed, CL), never the retailer's title
  alone; headphones split earbuds from headphones; BBQ lines keep their fuel (natural gas versus LPG) apart; a Ryzen
  PRO is not the Ryzen.
- The colour slot ("- Natural Gas", "(64GB, Arctic White)", "- Wireless Gaming Headset Black") now puts figures and
  product words back into the identity and keeps only the colour words. The DISPLAY name still follows the old cut
  (a slot of up to four words with a colour word), so a wider split never renames a page.

URLs: the three regions were rebuilt from the same raw listings with the old and the new parser and every slug
compared. Pages whose number-suffixed slug changed (`String(usedSlugs.size)`, unstable by design) and one-store pages
(noindex since 2026-11-05) are left alone; the five indexable pages that moved (Galaxy A16 → A16 4G, the Bose
SoundLink Flex page that held both generations → the 2nd Gen, HyperX Cloud III and the Tefal FW2018 pages that gained a
store and took the shorter name) redirect in `next.config.mjs`. Titles and metadata are untouched.

The UI: `RegionTag` (flag, "Australian stores · prices in AUD", or the tax note) heads the search dropdown, the
palette, the results count on the grid and the quick view's price list; every price in those places carries its ISO
code ("$1,299 AUD"), since AUD and USD both print as "$". `money()` is unchanged, so metadata and JSON-LD are too.

Search (`src/lib/search.ts`): a query word with digits is exact in its digits ("QN90F" no longer lists the QN900F,
"5070" never the 50700, no typo tolerance), and a capacity in the query ("iPhone 17 Pro 256GB") is optional when the
name has none, since storage is a variant, not a page.

Known and left for later: the same headphones are still several pages when stores word the name differently (three
WH-1000XM5 pages in Australia); merging those needs a code or a curated alias and must not be guessed. Model codes
such as SM-S947B are not searchable, since the index holds names only.
## 2026-11-06 — The US and UK must reach 10x and 5x Australia's stores and listings

**Decision (owner):** Compare Empire is not "ready" in a region until the US lists about ten times as many stores and listings as
Australia and the UK about five times; the same rule applies to KaeYoung and the other compare sites. Until then, every round adds
stores: research ranks the popular stores of each category, scam and dropship stores are filtered out, and candidates go through
*Probe stores* before any is added. Round 21 added 106 US and 77 UK stores (`docs/stores/us.md`, `uk.md`).

**Why the listing target needs the chains' feeds:** an independent Shopify store brings 20–3,000 listings; one chain feed
(Walmart, Best Buy, Currys, AO, Argos) brings tens of thousands. The feed readers exist (`docs/stores/big-stores.md`); the
approvals on Impact, Awin and Commission Factory are the owner's step, and the ratio reports say so each time.

**Rule kept:** a store added by the one-line reader gets only the categories of its own trade. The shared title checks are
written for electronics chains and mis-file a cycle shop's "headset" as headphones and a barber's trimmer as a camera, so a
category outside the store's range is never enabled on a count alone.


## 2026-11-06 — Model codes are searchable, and one model code means one page

The two gaps the morning's entry left. First, search: the catalogue now keeps each product's model codes
(`Phone.codes`, every code the stores' titles and MPNs name, most common first, at most six: "SM-S947B", "WH-1000XM5",
"BES870BSS"), the search index carries them and `search()` matches them like the name's own words without counting
them as length, so "SM-S947B" finds the Galaxy S26+ and "galaxy s26" still ranks the plain S26 first.

Second, duplicates. Pages of one brand that EVERY listing on both sides names by the same model code are one product
(`sharedCodeMerges`, `src/lib/match.ts`): the code must be each listing's longest and six characters or more, so a
series name never joins pages ("iQ300" sat on three different Siemens fridges, "X-T50" on the body and its lens kits,
"LGA1700" on every motherboard for that socket, which the first pass merged). A stated spec that disagrees keeps pages
apart (headphones now state their wiring and impedance: the DT 770 PRO is three products, 32, 80 and 250 ohm), a screen
size must match, and the rule runs only where a maker's code names one product: TVs, monitors, headphones, speakers,
soundbars, smartwatches, printers and the appliances. Not cameras (a lens code is the kit's longest), computer parts,
laptops and desktops, drones, phones, tablets or LEGO. Never a fuzzy name: two WH-1000XM5 pages worded differently join;
a page without the code in one of its listings does not.

A sibling page split by a stated spec takes the spec's words its slug lacks as its suffix ("…-headphones-80") instead of
the counter, which changed with the catalogue's size. Rebuilt all three regions with the previous and the new parser on
the same raw listings: 40 pages with two or more stores move, all of them duplicates joining their twin, and each
redirects in `next.config.mjs`. Over the first pass's 213 moves (series codes), the tightening is the whole difference.

## 2026-11-06 — Awin: an accepted store pays from the next morning, on every site, with no step by hand

**Decision (owner: "check if we are making the most of Awin, and if it's not there, just do it"):** the Awin publisher
account (Compare Empire, 3144410) is read every day by `scripts/awin-sync.ts` in its own job, *Awin programmes*
(`awin-sync.yml`, 17:40 UTC or on demand, secret `AWIN_API_TOKEN`, commit without `[deploy]`), which writes
the programmes that accepted us, with their tracked domains, to `data/awin/programmes.json`. Every link to a store's own
page goes through `storeLink` (`src/lib/store-links.ts`): when its host is a joined advertiser's domain it becomes an Awin
deep link (`awinmid`, `awinaffid=3144410`, `clickref=ce-<placement>`, `ued=<the same page>`), rel "sponsored", marked
"Paid link". Order and prices never change.

**Why one public file:** before this, an Awin approval earned nothing until someone pasted a template per store per site
(only CamCompare even had the slot). The file holds only what every Awin link already shows (advertiser id, name,
domains), so the sister sites copy it at build (`scripts/fetch-awin.ts` in each) and one token serves the family.

**Rules:** a programme that refuses deep links is left out (its clicks would land on its home page); eBay, Amazon and
TCGplayer hosts are never wrapped; the sync is never fatal and keeps yesterday's list on any error. A product feed's
`aw_deep_link` now always wins over `merchant_deep_link`, whatever the column order (`headerMap` ranks by alias, not by
column), so a feed row can never lose its tracking.

## 2026-11-06 — Canada and Singapore

Owner: expand Compare Empire to Canada and Singapore, with every affiliate working and as many stores as possible.
`/ca` and `/sg` are regions like `/us` and `/uk` (CAD before sales tax; SGD with GST), each 404 until it has products,
and the header switcher, sitemap, hreflang and the region boot script name a region only once it is live (the layout's
`data-regions`), so nobody is ever sent to an empty region.

- **eBay.** Canada is eBay.ca on the one EPN campaign (rotation 706-53473-19255-0). EPN has no Singapore programme, so
  Singapore's eBay links go to ebay.com on the US rotation, worded "that ship to Singapore", never "from Singapore
  sellers"; the price pass searches EBAY_SG and rewrites the item link the same way.
- **Amazon.** amazon.ca with `compareempire-20` (Creators API 3.1, North America). amazon.sg has no Associates programme:
  no Amazon row in Singapore.
- **Shopify Markets.** Every auto-read store is now asked for its own region's prices (`country=` from the retailer
  id's prefix). Before this, US and UK stores were read with `country=AU`; a store with Markets turned on could have
  answered in another currency's converted price. The currency check still refuses any mismatch.
- **Sitemap.** A prefixed region's category is listed only when it has at least one product strong enough for the
  sitemap, so a new region's thin categories are never submitted (the 2026-11-05 thin-pages rule).
- **Stores.** `docs/stores/canada-singapore.md`: 21 Canadian and 17 Singapore stores read directly, own-trade
  categories only, and feed slots for the big chains, which open when the owner's network approvals land.

## 2026-11-06 — IndexNow sends only the sitemap tier

**Decision (owner: "Compare Empire is still taking a lot of cost … find a way to reduce the cost"):** `scripts/indexnow.ts`
submits the hub pages plus only those changed products that are in the sitemap (`productInSitemap`: 3+ stores, in stock),
not every product whose best price moved. Today's data: 9,734 URLs a day becomes 1,135.

**Why:** IndexNow shares each URL with Bing, Yandex, Seznam and Naver, and they fetch it within minutes of the submission,
which runs five minutes after the daily `[deploy]` commit, when Vercel's CDN has just been emptied. Every submitted product
was therefore a server render (and its share card a second one), ~9,700 a day per engine, and most of them were one-store
pages that ask not to be indexed (2026-11-05, "Thin pages out of the index"), so the crawl bought nothing. Pages outside
the tier are still found through the sitemap's hubs, the grids and `/browse` at the engines' own pace. Widening the sitemap
tier (`SITEMAP_MIN_STORES`) widens IndexNow with it.

## 2026-11-06 — The US is the default region, and one set of posts serves every region

**Owner (Bill, 2026-11-06):** "I want the US to be the default region … unless we can tell that you're from Australia and
we bring you to Australia" and "make region agnostic blog posts … aim for around 10 … get rid of all the region specific
ones", because the site was only getting Australian visitors.

**Region:** `REGION_BOOT_SCRIPT` now moves every visitor (never a crawler) to their region's copy of a page, when the page
lists one as an hreflang alternate: their pick, else their time zone's region (AU, UK, CA, SG when live), else the US.
This reverses the 2026-11-02 rule that moved only visitors who had picked. URLs, canonicals and hreflang are unchanged;
crawlers are still never moved, so every regional page stays indexable.

**Posts:** the 73 Australian guides are gone; 11 posts written for every country replace them (TVs, noise-cancelling
headphones, soundbars, Bluetooth speakers, espresso machines, grinders, gaming monitors, grills and pizza ovens,
beginner cameras, Black Friday 2026, the sales calendar). `GuideBody` draws each live block and inline price once per
live region (`.rg-<region>` / `.rgi-<region>`); the boot script sets `html[data-gr]` and CSS shows the reader's, the US
when unset (what crawlers read). A region whose stores share too few listings for a ranked table gets single-store rows
("1 store"), and a block with nothing in a region says so in one line. Posts never type a price or a `max=`/`min=`
(one currency), and their slugs and titles name no country (`tests/guides.test.ts`). `/guides` is now a page of no region.

**Redirects:** every retired guide 301s (`content/guide-redirects.json`, read by `next.config.mjs`) to the new post on
its topic, else its category's page (the US one where the US has 20+ products in it), else `/guides`. Never let a
retired guide 404, and never reuse a retired slug.

Shipped in an urgent release on 2026-11-06 at about 11:00 UTC (owner chose "Ship now"), with the other Compare Empire PRs merged that morning.
## 2026-11-06 — Awin: one datafeed key reads every joined chain's feed

Bill asked for at least 20 stores on the most popular products in the US and UK. Today's catalogue has none: the best
US phone has 1 store, the best UK phone 3, and outside LEGO no UK product passes 9. In the US and UK those products are
sold by national chains that wall off every server read, so their affiliate feeds are the only door; the plan is in
Bill's doc "Compare Empire: US and UK plan to 20 stores". A survey of 60 US and UK power tool shops found 4 readable
(Coastal Tool, Toolnut, Factory Authorized Outlet, Axminster), so a Power tools category waits on the same feeds and
is not built yet.

Until now every feed-gated chain needed its own `FEED_URL_*` secret, pasted by hand after each approval (20+ for the UK
alone). Awin serves all of a publisher's joined feeds under ONE datafeed key, with a public feed list
(`productdata.awin.com/datafeed/list/apikey/<key>`). So `feedStore` now falls back, when its own secret is missing and
`AWIN_DATAFEED_KEY` exists, to the store's site in `data/awin/programmes.json` (the daily joined list): a joined
advertiser's largest active feed is read with our columns (brand, EAN, MPN, stock, currency). An Awin approval now
switches a chain on the next morning with no step by hand. A `FEED_URL_*` secret still wins; an advertiser not joined
is never read; rows go through the same title, currency and condition checks as every feed.
## 2026-11-06 — Every comparable US and UK product in the sitemap

**Owner (Bill, 2026-11-06), from an outside SEO review:** "Include every US product with 2+ stores in the sitemap, and
noindex the single-store pages", "put each region on its own URL with correct hreflang and canonical tags", and cut the
templated boilerplate that makes 18K product pages look like scaled content.

**Checked live first (2026-11-06, page source of `/`, `/au`, `/uk`, `/us/tvs`, `/uk/tvs`, `/us/headphones`):** every
region already has its own URL with a self-canonical and reciprocal hreflang (`/` is the US home, `/us` 301s to it on
purpose, x-default is the US copy). Nothing to change there. One-store pages were already noindex,follow (2026-11-05).

**Sitemap:** the US, UK, Canada and Singapore now list every indexable product (two or more stores, in stock); Australia
keeps the three-store tier (`SITEMAP_MIN_STORES` still widens it). Today's data: US 245 → 967, UK 1,671 → 3,265, AU
unchanged at 2,668. The US catalogue is 18,322 products but 17,297 of them are sold by one store, so the US sitemap
cannot grow further until stores overlap more (the store-growth thread and the chain feeds). IndexNow keeps the
three-store tier everywhere (`productInIndexNow`): its burst of renders right after a deploy is the cost the 2026-11-06
IndexNow entry cut, and the sitemap is read at Google's own pace instead.

**Unique content per product:** the "About" card now says where the price sits in its category in that region ("costs
less than 64% of the 428 in-stock products in our TVs category in the US … the middle price is $1,297.99") and, from a
week of history up, how the best price moved over about 30 days (`src/lib/product-facts.ts`). "for this phone" on every
category's page now names the model. Guides link from product pages in every region (posts are region-agnostic since
the entry above); the brand chip stays Australian, where brand pages live.

## 2026-11-06 — Specs that compare: one reading per title, and curated phone sheets

Owner: the compare table was missing processors on laptops and screen, chip, camera and battery on most phones; a US
review found monitors labelled wrong (the LG 27GM950B, a 5K Mini LED IPS, shown "4K · OLED"; the 32QN600, QHD, shown
"4K").

- **Why they were wrong.** Specs were read from every store title joined into one string, so any one title decided a
  row; and "27-Inch" counted as a model code, the shortest one, so different LG 27" and 32" monitors became one
  product. Now each title gives its own reading and the most common one wins (`lib/specs.ts` `vote`), titles that
  carry the product's own model code are preferred (`ownTitles`), and a size is never a code (`NOISE_CODE`).
- **Processors.** `cpuName` reads every spelling stores use (U7-265HX, Ultra 9 386H, RAI 9 HX 370, Ryzen AI MAX+ 395,
  Snapdragon X2 Elite, i7-14650HX) into one name, for laptops, desktops (new Processor and Graphics rows) and tablets.
- **Curated sheets.** `data/specs/<category>.json` holds figures from the maker's sheet as the model's Wikipedia
  infobox gives it, with the URL beside each; they beat a title's figure. 107 phone models so far. A figure we could not
  confirm is left out, never guessed: "—" is better than a wrong number. GSMArena (Tollbit 402) and PhoneArena
  (Cloudflare) refuse automated reads and are not worked around.
- **Rows.** The compare table shows each category's rows in one order (`SPEC_ROWS`), then any other spec.
- **Shipping a reading fix without an import.** `scripts/refresh-specs.ts` rewrites only `specs` in every
  catalog.json; the daily build does the same from the raw files. Phones keep a build-time figure their stored titles
  no longer state (the catalogue trims titles and blurbs).
- **Later the same day: makers' own spec pages.** Motorola AU, OPPO AU and Samsung AU publish full spec pages that
  read fine, so 34 Motorola and OPPO models (and the Galaxy A37) were added from them, each with its page as `source`.
  A model sold in 4G and 5G versions under one name (OPPO A5, A6x, A60) is left out: the catalogue can't tell which
  one a store sells. Matching now drops sizes ("17.3 cm", '6.9"'), "UK Model", "Business Edition" and "PANTONE …"
  before comparing, and a one- or two-letter word after a model ("Reno 12 FS") makes it another model. HONOR's spec
  pages were not found at a readable address and were skipped.
- **US and UK next (owner's priority).** Samsung UK and the Google Store UK give main-camera figures the Wikipedia
  infoboxes lacked (kept as `makerSource` beside the Wikipedia `source`); OnePlus UK and Motorola US spec pages give
  whole entries. Tablets get their own sheet, `data/specs/tablets.json`, with chips per line from Wikipedia
  (Galaxy Tab, iPad by year or generation); an iPad named only "iPad Pro 13\"" says no generation and stays "—".
  Sony's main camera is printed as two figures (52 MP full, 48 MP effective), so it is left out. US laptops without a
  processor are mostly build-to-order listings (Dell, MAINGEAR) whose title doesn't say one: also "—" by design.

## 2026-11-06 — US prices: each Amazon country needs its own credential; brand stores read directly

**Owner (Bill, 2026-11-06):** the US "literally only has like one store … where's the Amazon? … Best Buy might not
actually work, but we can probably find a proxy … get that immediately on this website."

**Amazon.** The AU Creators API credential answered every US and UK call with `400 InvalidAssociate` ("Your credential is
not linked to the partner tag"): a credential belongs to the Associates account that made it, so the 2026-11-05 note
that one credential is global was wrong. The import now stops a region at the first such answer and records "refused"
with the reason, and passes `AMAZON_CREATORS_US_*` / `_UK_*` / `_CA_*`. The US credential is made in the US Associates
Central (store riftcompare-20, version 3.1); prices still wait until that account has 10 qualifying sales in 30 days.

**Best Buy.** No proxy: a store that walls off servers is never worked around (the rule on every site). Best Buy's free
Products API (`BESTBUY_API_KEY`, wired 2026-11-04) is the legitimate door and waits only for the key.

**Brand stores read directly.** Samsung US (listing JSON-LD), Google Store US (Pixel, the config page's offers: unlocked
only, one offer per model and storage at its lowest colour price) and Motorola US (product-page JSON-LD; a page that
sells several storages for one price is skipped). Carrier, trade-in, monthly-only and renewed prices are refused.
Phone dealers read through `autoShopify` keep only US unlocked units (global models, dual-SIM imports and carrier
phones refused). Rounds 22 and 23 added 25 independent US stores this way.


## 2026-11-06 — A US shopper's review: best price first, no claims the history can't back

**Decision (owner pasted a US shopper's review and asked for every complaint fixed):** the parts not owned by other work
(big US retailers and Amazon's price; spec labels) are fixed here.

- **The cheapest store comes first, always.** The eBay and Amazon ad rows sit under the cheapest store row, on the product
  page and in the quick view, never above it (an eBay ad sat above the store tagged "Cheapest" at the same price, in a
  list headed "cheapest first"). This replaces the 2026-10-30 "pinned at the very top" placement; the rows still look
  like store rows, are labelled Ad and are never ranked, counted or badged. "+$2" beside a store is now "$2 more than the
  cheapest".
- **No "is that sale real?" promise until the history can keep it.** `historyMature` (lib/catalog.ts): a region with
  under `HISTORY_CLAIM_DAYS` (60) days of daily snapshots gets a plain hero ("Every store's price, cheapest first", with
  the date we started saving prices), no fake-sale tile, no live price-check example, and a softer meta description. The
  claim comes back by itself once the history is long enough. A store's "was" price is shown only when our own record
  backs it or contradicts it, never as "too new to check", and an RRP deal counts only when the store really charged that
  price on an earlier day (`wasChecker`). Any saving whose reference is over twice today's price is dropped as a wrong
  match.
- **Wrong matches.** eBay titles must contain each model word whole (the EOS R10 was priced from an R100 listing), and a
  phone listing naming several storage sizes or another market's version is refused (`lib/ebay-match.ts`, also applied
  to stored listings at load). A phone titled "Latin America / International … Version" is a grey import and is refused
  by the parser. Xidax is read for monitors only: its GPUs, CPUs and SSDs carry PC-build upgrade prices.
- **Names and brands are tidied at load, never the slug.** A trailing store code or barcode ("- 196388421343",
  "- 17Z90U-H.AU87U1": LG US's own SKU, not an Australian model) leaves the name, "0GB" is never printed, distributors in
  the brand field give way to the maker, and brand spellings fold into one (`lib/product-names.ts`). An AU brand page whose
  spelling folded redirects permanently to the surviving one.
- **Cameras** refuse holsters, cubes, inserts, books, CarePAKs, ink, key chains, tripod heads and similar even when the
  title says "camera" (`ALWAYS_ACCESSORY` in match-more.ts).
- **Copy.** The product page's tax line is the region's own (`taxNote`); "listings for this phone" names the product;
  the 404 is about products; category FAQ answers about Australia stay on AU pages; "Sold by 2+ stores: 0" is not shown.
- **Home page.** Only categories with two or more stores and at least one product two of them sell (`comparedCategories`);
  popular rows list only products sold by 2+ stores; empty sections and the empty reviews box are not drawn. Every
  category page stays live and in the menu and footer.
- **Search.** "See all results" went to Australia's phones page whatever was searched; it now opens the best match's own
  category in the visitor's region (`allResultsHref`). "PS5" finds the PlayStation 5.
- **Compare tray.** A shared `/compare?p=…` link is shown from the URL and no longer written into the visitor's tray.
- **Broken photos** are hidden and their tile says "No photo" (an error listener in the layout's head script).

Most data fixes (cameras, grey imports, Xidax) take effect with the next daily import's catalogue build; the display
fixes with the next release.

## 2026-11-06 — Awin offers and vouchers for the whole family (`data/awin/promotions.json`)

**Decision (owner: store promotions "captured in our price comparison"):** the daily Awin sync also reads Awin's Offers
API (`POST /publisher/3144410/promotions`, membership `joined`, status `active`) and publishes the live offers and
vouchers of the programmes that accepted us in the public `data/awin/promotions.json`, beside `programmes.json`. Only
what an advertiser gives its publishers to share: title, description (240 characters), start and end, regions, and a
voucher's code. An offer with no end date, already over, from a programme we have not joined, or a voucher whose code
Awin withholds, is dropped (`toPromotion`, `tests/awin.test.ts`). A failure keeps yesterday's file and never touches the
programme list. Sister sites copy it in their build and show an offer as a note beside that store's row, never in its
price or its rank, and drop it at its end date (KaeYoung first, `src/lib/promos.ts` there).

## 2026-11-06 — Store thumbs up and down, one tally shared by every site

**Decision (owner: "a little mini area where you can rate a shop … thumbs up a store or thumbs down a store … across all
the sites you can now see that these stores are trusted"):** every store row carries two tiny thumbs beside the store's
name (`src/components/StoreVote.tsx`, the same file on every Compare Empire site), with counts once a store has votes and
a green "Trusted" mark from 3 thumbs up and 80% of the votes. RiftCompare keeps the votes and serves one public tally
(`riftcompare.com/api/store-votes`, CDN six hours), keyed by the store's host without "www.", so a shop listed on several
sites shares its thumbs; this site stores nothing and fetches the tally in the browser only (no function, no build
step). One vote per browser per store, a few per network, marketplaces (eBay, Amazon, TCGplayer…) get none. Votes never
order prices, hide a store or decide the cheapest. RiftCompare's DECISIONS.md, 2026-11-06, has the rules; change the
component there first and copy it.

## 2026-11-06 — A cart list on every site

**Decision (owner: "I really like the cart feature … all of our websites"; built on RiftCompare first, TCGEmpire
#346):** every store price row gets an "Add to cart" button, and the header a cart with its count on every width.
`/cart` (static, noindexed, out of the sitemap) groups the lines by store with ONE "Check out at <store>" button per
store: Shopify's cart permalink `/cart/<variant>:<qty>,…`, which fills that store's cart and opens its checkout. The
list lives in the visitor's browser only (`localStorage` `ce_cart_v1`): no account, no database, no function. The page
re-checks each line's price and stock from the store's own `/products/<handle>.js` in the browser (Shopify serves it
with CORS open) and leaves a sold-out line out. A line is cartable only when the row's own buy link already is a cart
permalink (the single-click checkout links), so Awin and partner stores, and rows whose variant we don't know, stay
"manual" lines on their own tracked links; eBay, Amazon, TCGplayer and Cardmarket are never lines. Shared files, the
same in every site (port fixes by hand): `src/lib/cart-list.ts`, `src/components/cart/*` (`cart-config.ts` is the
one per-site file; styles imported once from the root layout), `tests/cart-list.test.ts`.

- 2026-11-06 14:15 UTC: owner chose an urgent release of the 12:42 data commit (e06a5114: US phones 15 to 43, new US stores from rounds 22/23 and the Samsung, Google Store and Motorola readers), second production build today.
## 2026-11-06 — Side rails: eBay left, Amazon right, and the phone dock

Owner: "the eBay and TCGplayer ads, but instead of the TCGplayer ad, we have the Amazon ad banner that's scrollable … on
KaeYoung … Compare Empire and ScentCompare … and CamCompare, just like we did for DexCompare and MTG Compare … RiftCompare
and the card engine."

- **Rails** (`components/SideRails.tsx`, mounted once in the root layout): eBay down the far left of the screen, Amazon down
  the far right, outside the page's column, up to ten tiles each that scroll inside the rail. From **1280px** like the
  sisters: below 1600px `main .container-x` and `footer .container-x` give up 160px a side (globals.css), from 1600px the
  column is its full 80rem and the rails sit just outside it. The header keeps its full width. Fixed under the sticky
  header (measured), clear of the feedback button. Tiles come from one static JSON per region (`/rails/<region>`,
  force-static, `lib/side-rails.ts`), fetched after hydration: nothing in a page's HTML, no function, no SEO change.
- **eBay tiles**: the daily eBay job's own listings (photo + delivered price) for the most-compared products, taken a
  category at a time (phones, TVs, laptops, headphones…) so a rail is not all phones; where there are too few (Canada and
  Singapore, which the job does not search yet) the rest are exact-name eBay searches with no price. customid
  `ce-<region>-side-ebay-<category>`.
- **Amazon tiles have no price**: the Creators API refuses us until each account has 10 qualifying sales in 30 days, and
  Amazon's licence forbids keeping a price, so a file served for a day may not carry one. Each links to Amazon's page of the
  item when `data/amazon/asins-<region>.json` holds its ASIN, else an exact product-name search; ascsubtag
  `ce-<region>-side-amazon-<category>`. No Amazon rail in Singapore (no Associates programme).
- **Phone dock** (`components/AdDock.tsx`, from DexCompare / WargameCompare): below 1280px the eBay tiles with a price in a
  64px bar at the foot of the screen, after 60% of a screen is scrolled, hidden beside the footer, the rating card, the
  compare tray, a dialog or the keyboard, never on a product page (`data-no-dock`: its eBay and Amazon rows are the unit
  there), ✕ for the visit; the feedback button rides above it. **Never Amazon**: the Operating Agreement allows no Amazon
  link in an overlay. customid `ce-<region>-dock-ebay-<category>`.

No extra deploy: it ships with the next daily data release (each deploy re-renders the product pages).
**Measure** with the sisters' ~11-10 / ~11-17 checks (EPN customid, Amazon ascsubtag). If pages per visit drop on phones,
drop the dock first.
- 2026-11-06 15:20 UTC: a53c1412 failed on Vercel after 4 minutes (log not readable from the session); the same commit builds locally (2,110 pages, ~6.5 GB peak), so one retry of the owner-approved release.

## 2026-11-06 — eBay and Amazon rows are full price rows, on top, outlined

**Decision (owner: "eBay prices and Amazon prices should function exactly like a normal store price row. So you can also
add to cart … if it's in stock … it just sits on the very top. And it has a different colored outline"):** the eBay row
is always the first row, with a green outline, and Amazon the second, with an amber one. Both carry everything a store
row has: the stock line, the store thumbs (one tally per eBay / Amazon domain, `ebay.com.au`, `amazon.com`…) and the
cart button. They are "manual" cart lines on their own tagged links (`src/lib/cart-list.ts`), never a Shopify checkout;
an Amazon line's price is dropped from the visitor's list after 24 hours (Amazon's licence), and the cart then says to
see today's price on Amazon. With no Amazon price the row reads "Also check on Amazon", a tagged link. Unchanged: neither
is counted as a store, "Best price", a deal, an alert price or the reference price; TCGplayer and Cardmarket stay
references (no thumbs, no cart line); no Amazon link in a pop-up.
Compare Empire: the outlines are rings (`ring-2`, as the cheapest row's), eBay green and Amazon amber; the quick view's eBay row has no cart button (as its store rows).

## 2026-11-06: The quick view carries the tagged Amazon link (owner)

Since 2026-11-02 the quick view showed no Amazon link (or, on KaeYoung and ScentCompare, an "Amazon" row that opened our
own product page), read as Amazon's ban on links in pop-ups. The owner noticed the quick view sends nobody to Amazon and
chose (2026-11-06) to put the product page's own tagged Amazon link there. Amazon's Participation Requirements, item
(o): "You will not post or serve any Special Links … within any pop-up or pop-under windows, transitional page ads, or
layer ads, except for pop-up windows in conjunction with your Site promoting Products closely associated with the
materials on your Site." A quick view the visitor opens for one product, showing that same product, fits the exception;
the owner accepted the remaining risk. The quick view shows the link only (the item's own page where the ASIN is known,
else the tagged search), never Amazon's price: that stays on the product page under the 24-hour licence. Uninvited
overlays (a phone ad dock, a corner card, an exit pop-up) still never carry Amazon, and an Amazon page is never framed
(item (n)).

## 2026-11-07 — RRP, sale vs everyday, per-store check times and a coverage page (Reddit feedback)

Reddit (r/dataisbeautiful, r/Nendoroid) asked: why is a LEGO set $319 when its RRP is $279, why aren't Big W, Target and
Kmart compared, and how do I know the comparison is complete? Owner: act on all of it.

- **RRP** (`storeRrp`, `lib/price-check.ts`): the "was" price two or more stores state (to the dollar); one store's, or
  two equal groups, give none. Computed when the catalogue loads, never stored, so it always matches today's rows.
  Rows over it by more than $1/1% say "Above RRP"; the list opens with "RRP $X … N of M stores sell at or under it".
  On 7 Nov ~400 AU and ~430 UK LEGO sets get one, and ~200 AU sets have a store above it (Kidstuff's $319.99 75455).
- **Unusually high**: with no RRP, a row more than 35% over the median of three or more other stores. A flag only.
- **Sale / Everyday price / Up from**: from that store's own last 90 days (at least 8 days over 4 weeks), against
  its median. Under that, nothing is claimed.
- **Checked <time>** on every store row, from `data/<region>/status.json` (each raw file's `scrapedAt`): a store whose
  import failed shows its older time instead of passing as today's.
- **`/stores` for Australia** (the US/UK/CA/SG pages already existed) and every region's page now shows in-stock
  counts, each store's last check, and "Big stores we don't cover yet" with the plain reason
  (`lib/uncovered-stores.ts`, kept in step with `docs/stores/big-stores.md`). Big W, Target, Myer, Kmart are still
  walled or script-keyed; they come in through Commission Factory feeds (`FEED_URL_*`), which wait on the owner's
  application. A name leaves the list by itself once that store has prices.
## 2026-11-07 — The focus cull: only current, wanted products, and a 27-minute build becomes under two

**Decision (owner: "we added way too many products … a lot of products aren't even relevant … very low demand. We want
to focus on the state-of-the-art products … very high demand, very liquid … generating a ton of revenue. … we're not
targeting people who … will only buy the very cheap things … significantly cull the website"; and "compareempire took
30 mins to deploy which is a huge issue"):** the catalogue goes from 90,446 products to about 8,300, and the build from
27 minutes (2,115 prerendered pages) to about a minute and a half (632) on the same four cores.

What the data said (Search Console, 56 days to 2026-11-06, the `demand` branch): every click and nearly every impression
went to tech. Robot vacuums 22.9K impressions, tablets 7.1K, phones 6.4K, laptops 3.2K, routers 2.6K, headphones 2.5K,
smartwatches 1.9K, TVs 1.6K, monitors 1.4K; fridges, washing machines, dishwashers, air fryers, small kitchen, coffee
gear, hair tools, BBQs and LEGO had none at all, and RAM, SSDs, motherboards and printers a few hundred, no clicks.
82% of products were sold by one store.

The rules (`src/lib/focus.ts`, applied by `scripts/focus-catalog.ts` after `build-catalog.ts` in the daily import, so the
site, the sitemap, the search index, the grids, eBay, Amazon and IndexNow all see the same list; `lib/catalog.ts` applies
them again as a guard):
- **Twelve categories retired**: coffee gear, small kitchen, air fryers, hair tools, BBQs, fridges, washing machines,
  dishwashers, printers, RAM, SSDs, motherboards. Their built data and scrapes are gone (`scrape-categories.ts` skips
  them); their pages, products, browse and deals URLs 301 to the nearest kept category (grinders and kitchen to coffee
  machines, printers to laptops, PC parts to graphics cards) or the region's home (`next.config.mjs` RETIRED, pinned to
  the list by `tests/focus.test.ts`). The grinder and BBQ guides 301 too.
- **In the twenty kept categories** a product is listed when it is a brand buyers search for in that category, above the
  budget end (a per-category floor in US dollars, scaled per region: phones US$400, laptops US$800, TVs US$800, headphones
  US$150, LEGO US$150…), on sale today (in stock or on pre-order), and, in Australia and the UK where stores overlap, sold
  by two or more stores (phones, tablets, watches and consoles exempt: a few walled chains sell them).
- **Never culled**: any product page with a Search Console click or 20+ impressions in 56 days (`data/focus/demand.json`,
  refreshed by each import from the `demand` branch), and every launch on the homepage calendar (`content/launches.ts`).
- A culled product's URL 301s to its category (`views/ProductView.tsx`); a brand or compare pair left without products
  301s to `/brands` or `/compare` (those two routes now render unknown slugs on request, only to redirect). Raw scrapes
  and daily history are kept, so a product that starts to qualify comes back with its price chart.

Never mass-request indexing for compareempire.com (2026-11-05): the sitemap simply shrinks (about 3,000 URLs, all live and
in focus) and Google follows the 301s at its own pace.

**Why the build got fast:** every prerendered page summarised the whole region (nav, brands, search) over 90K products,
the US search index was 7.8 MB and 857 brand pages were drawn. Now the largest prerendered file is the US search index at
1.3 MB, 89 brand pages and 99 compare pages. The `/og` route stays on the edge on purpose (it never loads the catalogue);
the build's "edge runtime" line is only a notice.

**Revisit** ~2026-12-01 with Search Console: if a retired category shows demand on another site in the family, or a kept
category earns nothing, move it; the floors and brand lists are one table in `lib/focus.ts`.

## 2026-11-07 — Product snippets name the stores people search for

The owner's Search Console and Bing audit (2026-11-07) asked for the top 20 pages by impressions to be rewritten for
click-through. Search Console's 90 days to 2026-11-04 (`sc-domain:compareempire.com`, TCGEmpire *Maintenance*
`gsc-queries`, which now lists the top pages by impressions with each page's queries): routers (2,088, pos 8),
robot vacuums (~22K, pos 5–6), then product pages (iPad mini 258, Galaxy Z Flip8 210, Galaxy S26 176, iPhone 18 Pro
175, iPhone 16e 144, iPad 11 137, iPad A16 125, iPad Pro 11 M4 108, S23 Ultra 103, iPhone 17e 80, iPhone 18 Pro Max 74,
UK iPad Air, iPad mini, Galaxy A16, Fold6) at 0–1.9% CTR. The category titles (2026-11-02) and product titles
(2026-11-05) were already rewritten inside that window, so they stay; what the queries showed and no snippet answered
is the store: "iphone 16e good guys", "airpods 4 harvey norman", "dji mini 5 pro harvey norman", "good guys iphone
16e". `productDescription` (`lib/indexing.ts`) now leads with the cheapest price and store, then names the next three
stores by price ("Also at The Good Guys, Harvey Norman and Officeworks: compare 9 Australian stores in 128GB, 256GB and
512GB."), longest form first, within 160 characters. URLs, titles and headings are unchanged. Recheck CTR on those
pages ~2026-11-25 with the same report.

## 2026-11-07: Small regions index three-store pages only; hreflang only between indexable copies

The owner's Search Console and Bing audit (2026-11-07) asked that a region's product page with 0–2 stores be noindex and
that hreflang join only indexable pages. Two changes (`src/lib/indexing.ts`, `src/views/ProductView.tsx`):

- `MIN_INDEX_STORES`: Canada and Singapore need three stores (in stock at one) before a product page there is indexable
  and in the sitemap. With few stores in those regions, most products have one or two (Canada 84 two-store pages, 18
  with three; Singapore 31 and 3), and those copies of a product Google already sees in the big regions read as thin.
  Australia, the US and the UK keep two (the owner's 2026-11-06 call, "Every comparable US and UK product in the
  sitemap"): a two-store page there is a real comparison, and moving them to three would noindex ~2,000 pages
  (AU 1,501 → 713, US 912 → 402, UK 924 → 352), many already indexed. Raise them in `MIN_INDEX_STORES` if the owner
  chooses to.
- The product page's hreflang now lists only the regions where that product's own page is indexable, and a noindex page
  lists none. Before, it listed every region holding the product, so an indexable AU page pointed Google at noindex
  copies in Canada and Singapore.

URLs, titles and pages are unchanged. Recheck with Search Console ~2026-11-25.
## 2026-11-07 — Black Friday strip and Cyber Monday page (owner: "capture all of the Black Friday SEO")

Black Friday is 27 November 2026 and Cyber Monday 30 November. Three additions, this site:

- **`/cyber-monday`**, its own URL for its own searches ("cyber monday tech deals"), kept every year like
  `/black-friday`, listing the same real store deals. In the sitemap and footer; the two pages link each other.
- **The holiday strip**: one line under the header on every page, in the server HTML, linking `/black-friday`
  from 1 November to the Saturday after it, then `/cyber-monday` to the day after Cyber Monday, then nothing
  (`saleStrip` in `lib/black-friday.ts`, tested). The same link leads the nav while it shows. A link, never a
  pop-up (pop-up policy: no uninvited interruption on a visit's first page), never a countdown or "ends soon".
- **More on both pages, nothing taken away**: the URL, title and h1 of `/black-friday` are unchanged; below the
  existing deals come a link to the Black Friday guide and four visible questions (the dates, whether stores have sales, shipping, how often it updates). No FAQ rich-result markup:
  Google shows those only for government and health sites since 2023, so the text is what ranks.
  Not submitted for indexing by hand (never mass-request indexing for this site); the sitemap carries the new URLs.

## 2026-11-07: eBay's account-deletion endpoint moves to the apex

- eBay emailed (5 Nov) that `https://www.compareempire.com/api/ebay/account-deletion` had not acknowledged for 24 hours,
  with 30 days before the keys are deactivated. www now redirects to the apex at Vercel's domain level, before Next's
  redirect rules run, so #79's exemption for `/api/ebay/` never applied, and eBay does not follow redirects.
- The endpoint registered in eBay's portal becomes `https://compareempire.com/api/ebay/account-deletion` (owner's step,
  after the next release). The route hashes the challenge with the URL eBay actually called (`endpointFor` in
  `src/lib/ebay-deletion.ts`: the request's host when it is compareempire.com or www, else the apex), so it answers for
  either URL and no env value can make the hash disagree with the portal. `EBAY_DELETION_ENDPOINT` is no longer read.
- Deployed urgently at the owner's word (2026-11-07), so the portal change can run straight away.

## Black Friday indexing push (2026-11-07)

Owner: get the Black Friday pages indexed and ranking. The sale pages were in the sitemap with a real lastmod, but the daily
IndexNow list (`scripts/indexnow.ts`) named only the hubs and changed products. It now names /black-friday, /cyber-monday and
the other seasonal pages (in every region) and the Black Friday guide: about 30 URLs, all CDN-cached pages, well inside the
2026-11-06 cost cut. The guide now links Cyber Monday too. No manual indexing requests for this site (2026-11-05 rule).

## 2026-11-08 — Christmas is one quiet line, not a costume

Owner: "some of the christmas themes on our websites are a bit too much - the theme must match the domain". The
2026-11-01 Christmas look (falling snow, a strand of lights, trees, presents, candy canes, stockings, a Santa hat on the
logo, candy-cane stripes and seasonal palette swaps) is gone, with its art in `public/xmas/`. The season keeps at most ONE
touch, drawn in the site's own colours: the "Christmas sale check" line in the hero (`.xmas-pill`), in the site's own colours, with no gift icon. It still starts and ends by itself (`lib/season.ts`, 1 November to
Boxing Day), and the tests pin that nothing else comes back. Black Friday and Cyber Monday (strip, pages, nav) are
unchanged. The same rule went to every sister site: the site's own identity first.

## 2026-11-08 — Every Compare Empire email goes to compareempire@gmail.com

Owner: "Switch it so anything compareempire goes to the email … Gmail". `CONTACT_EMAIL` is now compareempire@gmail.com,
the inbox the static sister sites already use, instead of compareempire@outlook.com. It is the address shown in the footer,
the feedback box, /list-your-store and the affiliate disclosure, the destination of every visitor message and owner notice,
and the default Reply-To. `INBOX_EMAIL`, `OWNER_EMAIL` and `REPLY_TO_EMAIL` are no longer read: the launch set the last two
to the Outlook address in Vercel, and an override left behind would have kept sending mail there. Accounts registered with
the Outlook address (Brevo, affiliate networks, Search Console) are logins, not the contact inbox, and stay as they are.

## 2026-11-08 — The share card draws no store photos (Vercel cost cap)

The team's Vercel bill ran at $11–18 a day against the owner's $5–6 cap, and Compare Empire's biggest line was Fluid
Active CPU. Observability (12 hours): `/og` 7.5K invocations and 3 h of Active CPU; the product pages 4 min. Each card
fetched a store's photo (up to 3 MB), base64-encoded and decoded it to draw a 134 px tile, plus up to three more
tiles on home and category cards. `src/app/og/route.tsx` now draws no photo: the brand, the headline and the real
price rows stay (they are what reads at thumbnail size, owner 2026-11-03), the product tile shows the tag glyph and
the tile row gives way to the domain. `ogImage` still writes `i` and `x`, ignored, so every card URL already shared
stays valid. `tests/share-card.test.ts` fails if the route fetches or draws a photo again.
## 2026-11-08 — /links: the Instagram link-in-bio page (owner)

The owner's @riftcompare Instagram becomes Compare Empire, covering every site, with one daily reel from real deals.
Its bio links `compareempire.com/links`: one tap to each live site, tagged `utm_source=instagram&utm_medium=social&utm_campaign=bio`
so each site's analytics shows the visit. It is noindex (a menu for one profile; `/network` stays the indexed list), static,
and lists a site only once its domain is live (SportsCardCompare and MotorCompare join when theirs are). KaeYoung stands
alone and is never listed (`tests/instagram-links.test.ts`).

## 2026-11-08 — Weekly price-movers videos for creators (owner)

From the competitor scan the owner approved: every Monday a 20-second vertical video of the week's biggest price moves for
DexCompare, RiftCompare, OP Compare and MTG Compare, free for creators to post. It lives here beside the daily reel because
the renderer, music and `reels` branch already exist: `weekly-movers.yml` (Monday 03:10 UTC) runs `social/movers/build.sh`
per site, reading each site's own public data on GitHub (no database, no Vercel build), and writes `movers/<day>/<site>/`
plus `movers/README.md` (the page to send creators) and `movers/latest.json` on `reels`. Nothing is posted anywhere.

Each video states its basis on screen, the one its site shows: Dex and MTG the cheapest in-stock US store price
(`price-history.json`), Rift the cheapest in-stock listing in US$ (`data/price-history/cards`), OP TCGplayer's market price
and 7-day change (snapshot `prices.json.gz`). Stricter than the sites' pages, because a video gets screenshotted: at least 10%
and US$5, nothing over double or under half, 3+ US stores both days for sealed, no promos. A site with too few clean moves
skips that week rather than show a thin list. Wording follows DexCompare's copy rules: "Up" and "Cheaper this week", dated,
never "dropped", "trending" or a prediction (`tests/weekly-movers.test.ts`). RiftCompare's own Sunday movers pack
(`TCGEmpire/social`, Riftbound branding, carousel) stays as it is.

OP Compare's rows draw a card-shaped tile (number and rarity) instead of the card photo: TCGplayer's One Piece scans carry
a "SAMPLE" watermark (all six in the first run, 2026-11-08), and a watermarked scan in a creator's video looks broken.

## 2026-11-08 — Store badges, free price data and My collection (competitor scan)

The owner approved the competitor scan's ideas (Collectr and PriceCharting keep people coming back with "what is my
collection worth"; Scryfall grew on free data credited with a link; price sites earn links from the stores they list).
- **Store badge.** `/list-your-store` ends with "Already listed? Add our badge": a plain-HTML (`lib/store-badge.ts`) "prices compared on"
  badge (an ordinary link: no iframe, script, image or tracking) and its code to copy. `ListYourStore.tsx` takes it as the
  optional `badge` prop and stays the same file in every site. Stores see it when they come to us; nobody is emailed about it
  (cold outreach stays stopped).
## 2026-11-08 — "Is this a good price?": paste a store link

Owner, 2026-11-08 (the competitor scan's gap #7; the same checker runs on every Compare Empire site): a visitor pastes a
store's product link at `/is-this-a-good-price` (`components/LinkChecker.tsx`, also reached by pasting a link into the header
search or the palette, handed over as `#link=`, a fragment, so the page stays one static copy) and sees whether that store's
price is the cheapest in stock (within 1%), fair (under the median), typical (within 3% of it) or high, against every store we
read in that store's country, for the same model and variant (`lib/link-check.ts`, `tests/link-check.test.ts`).

- The browser fetches `/check/<host>`: one static JSON per host our listings link to (289 today, 7.8 MB in all, the largest
  ~390 KB before compression), built with the deploy like `/api/grid` (`force-static`, `dynamicParams = false`, any other host
  a 404). No function runs, no ISR, and the pasted page is never fetched: we only read its host and path.
- A link is matched to our listing by path (a Shopify `/products/<handle>` from a collection or a market prefix counts), and a
  `?variant=` breaks a tie. Two different products under one path and no variant is no answer: a wrong product is worse than none.
- Carrier plans never count as a price. An out-of-stock listing at an unchanged price says so instead of a verdict.
- Amazon, eBay, marketplaces and stores we don't read get the products the link's words match in the search index of the
  link's country (amazon.com.au → Australia), else the visitor's.
- The page is neutral (`lib/region.ts` NEUTRAL): without that, the region boot script would send a US visitor to
  `/us/is-this-a-good-price`, which does not exist.

## 2026-11-08 — eBay: Compare Empire's keyset is shared three ways

The owner asked to split Compare Empire's eBay keyset (the "compareempire" app, 5,000 Browse calls a day) with the two new
sites that have no keys, SportsCardCompare (`Specifxx/waxcompare`) and MotorCompare (`Specifxx/motorcompare`), "for the most
affiliate earnings". The split, 4,900 of 5,000 with 100 spare for a manual re-run:

| Site | Calls a day | Why |
|---|---|---|
| Compare Empire | 2,900 | the most traffic and the first eBay earnings; ~30,700 products over the floor, searched by demand first |
| SportsCardCompare | 1,400 | eBay is where sealed sports cards sell, at US$50–1,000+ a box; its catalogue sweep finds ~2.6 listings a call |
| MotorCompare | 600 | Australia only, ~2,500 products of mostly A$10–80; new, no traffic yet; every product every ~4 days |

`MAX_DAILY_CALLS` (2,900) in `scripts/ebay-prices.ts` is now a ceiling, not just a default: `EBAY_DAILY_CALLS` can only lower
it, so the three sites can never together pass eBay's 5,000 (a 429 would blank the day for all three). At 2,900 a full round
of every product takes ~10 days instead of ~6, so the coverage-first plan reaches the products with Google demand (3-day
refresh) first and the long tail less often; those keep their "Search eBay" row when a listing ages out. Every site keeps its
own counter per Pacific day; the keyset's deletion endpoint stays https://compareempire.com/api/ebay/account-deletion.
Rebalance after two weeks of EPN earnings per call by customid (`ce-`, `wax-`, `mc-`).

## 2026-11-09 — Navigation audit: menus in the HTML, search first on phones, breadcrumb to the category

Owner: navigation is very important. The structure was already right (departments, a category bar, a megamenu), but its
links existed only after a click: the "All categories" megamenu was mounted on click (`mega && …`), so a crawler saw none of
the department or brand links, and the phone menu opened without search.

- **The megamenu is always rendered** (`#mega-menu`, hidden by CSS until opened), so every department, category and AU brand
  link is in the server HTML. It also opens on hover (hover-capable devices only), on click, closes on Escape, and marks the
  current category.
- **The phone menu starts with a search field** (opens the full-screen palette), lists every department, and ends with
  "All categories A to Z", Deals, Brands, Guides and the forum.
- **Category page:** the visible breadcrumb now ends on the category (Home / All categories / Department / Category); the
  department links to its block on `/categories`. The "Top brands" chips are links in every region (the category's
  `?brand=` filter; AU keeps its brand hubs). BreadcrumbList JSON-LD is unchanged.
- No URL, title, canonical or JSON-LD changed. Not changed: the eBay and Amazon side rails and phone dock (owner-approved
  2026-11-04 to 06, they float beside the page), and per-category sub-browse hubs (needs per-category facets; see report).

## 2026-11-09 — Focus pass: the home page leads with what gets clicked

Owner: make the site do better; drop what nobody uses. Evidence (Vercel Web Analytics, 10 Oct to 9 Nov): 1,671 buy clicks on
~5,200 views; 78% of ranked clicks hit row 1; 66% of clicks from Australia; product pages make nearly all clicks; cart, saved,
network, reviews, alerts and stores each had 6 to 12 views. Plan: /mnt/project-files/compare-empire/ce-focus-plan-2026-11-09.html.

- Home: categories in `FEATURED` (traffic) order, "Today's best deals" straight after them, blog cut to three cards and moved
  below the product rows. Removed "Why not just Google it", "Built with the community" and the budget phones row.
- Product page: the newsletter box moved below the compare and similar-price rows.
- No URL, title, canonical, JSON-LD, sitemap or header menu changed (navigation is another thread's work).

## 2026-11-10 — PriceRunner-style redesign: plain, category-first, the products closer to the top

Owner: Compare Empire should look and feel like pricerunner.com (multi-region), bare-bones and functional, for return
visits, a lower bounce rate and more exploring; it felt like "everything everywhere". Urgent release authorised.
Before/after screenshots: /mnt/project-files/compare-empire/pricerunner-redesign/.

- **Look:** a plain shop-window palette (light grey page, white cards, near-black text, one blue, green only for
  savings), Inter only (the Bricolage display font is no longer loaded), flat cards with thin borders, no gradient blobs,
  no emoji in navigation or category headings. The crown logo is blue. Nothing of PriceRunner's own (name, logo,
  colours, icons, copy) is used: only the layout conventions every comparison site shares.
- **Header:** one white bar with a wide search in the middle; on phones the search is its own always-visible row. The
  category bar starts with "All categories" (the megamenu, still in the server HTML) and Deals, then the featured aisles.
- **Home:** search band with the same H1, a one-line trust strip (checked time, products, prices, stores, cheapest first,
  no paid rankings), round category tiles, "Price drops today", "Most compared phones", launches, a row per top category
  (swipes on a phone), three guides, the newsletter. Removed from home: the live-example price check card, written
  reviews, the AU Amazon picks and the eBay strip (the side rails and product pages keep eBay and Amazon).
- **Product cards:** name, "from" price, "Compare N stores", eBay from; savings as a "−N%" badge.
- **Product page:** "Similar price range" moved straight under the prices (before specs and FAQ); the price check card
  sits under the price instead of squeezed beside it. Category filters sit in a card.
- **No quick view.** A card click opens the product page, as on the big comparison sites: one place to compare, and no
  `/api/products` function call per card click. `components/QuickView.tsx` is no longer mounted.
- Unchanged: every URL, title, meta description, canonical, hreflang, JSON-LD, the sitemap and the store order rules.

## 2026-11-10 — Search everything and an MCP server (plan B of the compare search engine)

Owner chose plan B on 10 Nov (plan: /mnt/project-files/compare-search/compare-search-engine-plan-2026-11-10.html): build
"compare anything" as live search on compareempire.com plus an MCP server over the data the family already has, test it
for four weeks, and leave the niche sites as they are. Evidence at the time: the last 30 days earned A$3,072, A$2,028 of it
from DexCompare and RiftCompare, while Compare Empire earned A$12 against A$41 of Vercel.

- **One index of the family.** `scripts/family-search.ts` reads each sister's public `/alert-feed.json` (the feed
  RiftCompare's shared alert service already reads: name, path, lowest in-stock store price per region) and commits
  `data/family/family-search.json`. It runs every morning in refresh-prices.yml, and in `family-search.yml` for the first
  build or a re-run. A sister whose feed fails keeps yesterday's items. The routes drop any site older than four days, so a
  stopped import never shows old prices. RiftCompare, OP Compare and CamCompare publish no alert feed, so they are not in it yet.
- **No request fetches anything.** `/api/search?q=&r=` and `/api/mcp` read only committed files (the catalogues plus the
  index, traced by next.config.mjs). The search route is a function the CDN keeps for six hours per query (owner rule: never
  under 21600), and the page asks with the normalised query (lower case, single spaces), so each query has one cache entry.
  An empty catalogue throws a 500, which is never cached.
- **`/search`** is one static, noindex page. Its results are a client island. Robots already disallows query URLs (`/*?`),
  and the page is not in the sitemap. The search box offers "Search every Compare Empire site" under its results and goes
  there when nothing here matches.
- **What a result shows:** our products (price, stores), then the sister products (each links to its own site, in the
  region's own currency, never converted), then a labelled eBay search (`customid=ce-search-<region>`; the MCP's is
  `ce-mcp-<region>`). The `ce-` prefix stays because EPN's per-site earnings group on it, so search and MCP clicks are told
  apart by the placement after it. There is no Amazon search link for typed words (Operating Agreement, 2026-11-02), and the
  MCP answers never carry an Amazon link or price.
- **MCP server:** stateless Streamable HTTP. One JSON-RPC POST gets one JSON answer, with no sessions or streams. GET with
  `text/event-stream` gets a 405. The tools are `search_products`, `compare_prices` (every store's price for a
  compareempire.com product, with links through `storeLink`) and `price_history`. All are read only, with no key. `/mcp`
  explains how to connect, and `llms.txt` lists the server. Each tool call logs one `[mcp] tool=… region=…` line.
- **Measuring the four-week test** (judged around 8 Dec): Web Analytics `search` (region, result count, and the query text
  only when nothing matched, nothing about the visitor), `search_click` (ours or a sister's, rank), and every `buy_click`
  now carries `paid` (1 when the link is rel "sponsored"). EPN customids `ce-search-*` and `ce-mcp-*` tie eBay earnings
  to search.

## 2026-11-10 — Compare search test: sister sites send their empty searches here, eBay pinned first

Thread "Build compare search engine MVP" (plan: project files › compare-search/compare-search-mvp-plan-2026-11-10.html).

- **Traffic for the test.** Compare Empire alone gets ~170 views a day, too few searches to judge the 8 Dec gate. Every
  sister site except KaeYoung and MotorCompare now shows "Search every Compare Empire site for “…” →" where its OWN
  search found nothing (typeahead and results page), never beside a product it sells, so no earning click moves. The
  link is `/search?q=<words>&r=<market>&from=<site key>`; `SearchResults` adds `from` (letters only, else `ce`) to the
  `search` and `search_click` events, so the test can tell Compare Empire's own searches from each sister's.
- **eBay is pinned first** on /search, labelled "Ad · Paid link", above our and the sisters' results (the family rule
  for eBay rows). Still one search link per query from `/api/search`: live eBay prices per search would need eBay keys
  on Vercel, which every site keeps GitHub-only; that is the owner's call and waits for the gate.
- **No Amazon row on /search.** The Operating Agreement allows only links to a specific product (2026-11-02); a result
  already leads to our product page, which carries that product's Amazon row.
- **Weekly numbers** are read by RiftCompare's earnings refresh from the Web Analytics API (searches, empty searches and
  their words, searches per sending site, paid clicks from /search) and shown on Empire HQ and in the Monday report.

## 2026-11-10: Noindex product pages share a static card; /og cached a week (CE-1, hosting under A$7 a week)

**Measured** (Vercel billing, read by the cost thread): compareempiretake2 cost $3.80 on 6 Nov, $1.47 on 8 Nov and $1.19 on 9 Nov,
the first full day after the share card stopped drawing photos (#116). A$7 a week is about US$0.65 a day, so it still had to
halve. Fluid Active CPU is still the largest line ($0.59), and Observability puts it on `/og`: 1.7K renders in 12 hours, ~1.3 s
each, against under 9 minutes for every product route together. Each product page's card URL carries its prices, so every price
change is a new card to draw, and crawlers fetch the cards of pages they are told not to index.

**Changed.** (1) A product page that is noindex (`productIndexable` false: 4,973 of 8,209 today, 61%) points `og:image` and
`twitter:image` at its region's static card, `public/share/<region>.png`: the brand card with empty bars and no prices, drawn
once by `/og?k=home&r=<region>` and committed. A static file costs no function. Indexed pages keep their own card with real
store prices. (2) `/og` answers with `s-maxage=604800` (a week, from a day): the URL carries everything the card draws, so a
cached copy is never wrong. Redraw the static cards only if the `/og` design changes.

**Also seen:** four production deploys on 10 Nov between 03:42 and 08:58 UTC (two READY, others cancelled). Each one empties the
CDN cache for `/og` and the product pages; the one-build-per-12h rule matters for this site's bill as much as any code.

## 2026-11-10: Hamleys joined on Awin (programme 1205)

Awin's welcome email arrived for Hamleys (merchant 1205). It is added to `data/awin/programmes.json` now so every `hamleys.com` link becomes an
Awin deep link (`awinmid=1205`, publisher 3144410) on this site and, through the copied list, the sisters; the daily `awin-sync` keeps it if the API
lists it as joined. Hamleys is already a UK retailer here (`uk-hamleys`), fed by `FEED_URL_UK_HAMLEYS` once the owner creates the feed. PPC
restriction (Hamleys' terms): never bid on "Hamleys" and never run PPC that links directly to hamleys.com.

## 2026-11-10: Awin stores get a visible "Offers from partner stores" block, low on the home page and the deals list

Owner: more clicks on the Awin links, as visible as the eBay and Amazon placements, without crowding the top of a page. Awin links were
already tracked everywhere (`awinUrl`) but a shopper only met them on a store row that happens to be Ryman or Hamleys. A new
`PartnerOffers` block (`src/lib/partner-offers.ts`, `src/components/PartnerOffers.tsx`) lists, per joined Awin store that sells in the
region, its live offers and vouchers from `data/awin/promotions.json`, with a "Shop at <store>" button to its tracked home page
(clickref `ce-offers-<region>-<home|deals>`, rel sponsored, labelled "Ad" and "Paid link"). Placement: after the buying guides on each
region's home page, and after the sister-site block on the all-category deals list (not category, sale-season or Black Friday pages).
Nothing is drawn when no joined store has an offer more than a day from its end, so it grows by itself as Awin approvals arrive. Never a
store row, price, cheapest or deal; no pop-up, no rail. Measure: `buy_click` with `retailer=awin-<id>` and `kind=partner_offers_home|deals`
(paid=1), against the programme's clicks in Awin's dashboard. Impact brands are not listed (they have no offers feed).

## 2026-11-10: a GTA 6 console hub at /gta-6 (Australia, US, UK), not a new site

Owner: Grand Theft Auto VI launches 19 November 2026 (Rockstar's newswire: "Thursday, November 19, 2026", PlayStation 5 and Xbox Series X|S),
so make money from the hype and get it indexed. A new site was ruled out (the game costs the same in every store, so there is nothing to
compare, and a new domain cannot rank before the launch week). The money is in the hardware, which this site already prices.

**Built.** `/gta-6`, `/us/gta-6`, `/uk/gta-6` (`views/Gta6View.tsx`, `lib/gta6.ts`): the region's PS5 and Xbox Series consoles in stock, most
stores first, from the day's catalogue (a store's price, never typed here), then controllers, SSDs, storage cards, headsets and 4K TVs as tagged
Amazon and eBay searches (labelled "Ad", rel sponsored, never a store row or a ranking input). Facts come from Rockstar only and carry its
link; no price or edition for the game (Engadget's US$80/US$100 was not confirmed on Rockstar's own page), no pre-load date (Rockstar says 10 Nov,
Engadget 12 Nov), no shortage or "selling out" claim, and an unaffiliated line. Canada has no console catalogue and Singapore has no Amazon tag,
so neither gets the page.

**Indexing.** In the sitemap (`seo.ts` pages and `us-pages`/`uk-pages`), in the daily IndexNow list (`scripts/indexnow.ts`), linked from the home page's
"Hot right now" header and the footer's Shop column, hreflang across the three regions. One URL per region, no mass requests, no host change.
**Limit seen:** the US console catalogue is 8 products and each has one or two stores today, so the US page is thin until more stores list them.

## 2026-11-10: eBay calls split by region, and every eBay tag names its region (owner)

Measured 8-10 Nov the coverage queue spent the 2,900 calls a day as US 1,554 / AU 736 / UK 376 / CA 229 / SG 5, but the
visitors and the eBay earnings are Australian first, Canada has few products and Singapore has no EPN programme (0 eBay
listings of 511). The owner approved the region split brief (`strategy/ebay-region-split-brief-2026-11-10.md`):
about AU 1,100 / US 1,200 / UK 550 / CA 50 / SG 0, the site's 2,900 unchanged.

- `REGION_DAILY_CALLS` in `scripts/ebay-prices.ts` (US 1,200, AU 1,100, UK 550, CA 50, SG 0): `plan` gives each region
  its share of the allowance (scaled for a second run or a lowered `EBAY_DAILY_CALLS`), filled in the old order
  (never-priced, then due, then stalest by demand); calls a region cannot use go to the rest in the same order, never to a
  region with no share; the US is searched first. Dry run on today's data: AU 1,100 / US 1,200 / UK 550 / CA 50 / SG 0.
  Singapore's eBay rows age out after nine days (they were 0 anyway); its eBay search links stay.
- `ebayCustomId` now writes `ce-<region>-<page…>` on every eBay link (product pages were `ce-p-<category>-…`, AU category
  strips `ce-cat-…`, live search `ce-search-<region>`), so riftcompare.com/admin/earnings can split Compare Empire's eBay
  earnings by region (the region is the second part, as on every other site). A page tag that already starts with its
  region keeps it once; a full `ce-…` tag is kept as given.

## 2026-11-11: JB Hi-Fi read on four runners; Google Shopping measured before anything is bought (owner)

Owner: shoppers will not use the site without the big stores, and Impact and Awin approvals are not landing, so find other
legitimate routes. The audit (this thread's report) found the biggest gap was already ours: **JB Hi-Fi was missing from 13 of
its 19 categories.** Its per-product pages answer about one a second per address, the daily job's 60-minute budget read
phones, TVs, monitors, graphics cards, laptops and tablets, and the other thirteen kept week-old files that the three-day
rule (2026-11-04) then dropped (run of 10 Nov: "time budget reached with 523 of 1,019 products unchecked" for smartwatches,
then every later category skipped). Harvey Norman (19 days old), Mobileciti and Vodafone (20) are the deliberate removals of
the same rule: bot walls, never worked around.

- `refresh-jbhifi.yml`: four runners at 14:40 UTC, each its own address and a 75-minute budget, categories split by weight
  (`shardOf` in `jbhifi.ts`, `tests/jb-shards.test.ts`), one job commits the files. Same pages, same pace per address, the
  shared 429 pause unchanged. The daily refresh sets `JB_SKIP_FRESH_HOURS=20`, so it reads only a category the shards missed.
- **Google Shopping data (DataForSEO) is not used for Compare Empire** (owner, 2026-11-11): the trial harness added the same
  morning was removed again.
- **"Also check the big chains"** (`lib/big-stores.ts`, shown on the product page under the marketplaces box, not in the
  quick view): for a chain whose prices we cannot read (Harvey Norman, Big W, Kmart, Kogan; Walmart, Best Buy, Target, Newegg,
  B&H; Currys, Argos, John Lewis) a plain link to the store's own search for the product, no price. It goes through
  `storeLink`, so a chain that accepts us on Awin or Impact becomes a labelled paid link by itself. Never ranked, counted as a
  store, in a deal, an alert or a cart. A chain that gets a feed or reader leaves the list.
- Not done, on purpose: no store page behind a wall is read, no key is lifted from a page's JavaScript, no proxy.

## 2026-11-12 — Paid rows made visible and clickable (owner: "flood the underperforming sites with affiliate links, highly visible")

The owner asked for the paid rows to be easy to see and click on the two sites that earn almost nothing from heavy traffic (Compare Empire, CamCompare). Changes are presentation only: the eBay and Amazon rows and any paid store row now carry a filled button with its action ("Buy on eBay", "Buy on Amazon", "Buy at store") at every width, including phones, where the button used to be a bare icon; the label reads "Ad · Paid link"; the hero's eBay button is filled; CamCompare's "or $X at <store>" line is a button. Unchanged on purpose: every link is rel sponsored, a paid row is never counted as a store, "cheapest" or a deal, commission never decides the order of the store rows, no pop-ups, URLs, titles and metadata are as before.

## 2026-11-12 — Feature the dearer items on the front page (owner)

The owner wants the front page to push the higher-priced products, since a dearer sale pays more commission. Selection
only: every product stays listed, searchable and linkable, and no URL, title, description, JSON-LD or sitemap changes.

- **Floor = the median best price of a category's 2+-store products in that region** (`featureFloor` in `lib/catalog.ts`).
  Real data, in each market's own currency (never converted) and each category's own price level, so no hand-typed AU/US
  number to go stale; 0 (no floor) under 8 comparable products.
- Home: the "most compared" phone row and each category strip take products at or above the floor ordered by
  `ticketWeight` (price × stores, capped at five), falling back to the old stores-first order when too few clear it.
  "Price drops today" calls `getDeals(…, { pricier: true })`: offers under the category floor are skipped and the price
  level adds to the rank. `/deals`, the category pages, guides and the family feed keep the unfiltered `getDeals`.
- Unchanged on purpose: store rows inside a product stay in price order, commission never ranks, deals are never eBay.

## 2026-11-12: a tasteful Christmas layer (owner: "more festive again", after the 8 November tone-down)

On 2026-11-08 the owner had the over-the-top Christmas theme stripped ("the theme must match the domain"); on 2026-11-12 he asked for
it to be more festive again. Accents only, behind the existing season window (1 November to 26 December, the visitor's date, `?season=`):

- **A gifts banner** above the home headline (`components/season/ChristmasBanner.tsx`, from `HomeView`): one line of server HTML, an inline
  `currentColor` gift icon, "Christmas tech gifts" (not a heading) and, from sm, a short subline. A cranberry-then-pine 3px left edge; the
  card colours are the site's own. **This site has no gift guide and no gifts pill**, so it links the region's `/deals`, the holiday page
  that lasts the whole season (Black Friday's strip ends after Cyber Monday). No new page.
- **A 3px two-tone hairline** at the top of the page (`body` border, a hard-stop gradient, cranberry then pine), pure CSS, with `--xmas-red`
  and `--xmas-green` tokens that are lighter in the dark theme. The Black Friday strip takes the cranberry token as a left edge; the
  `.xmas-pill` rule in the shared block takes the pine one. No new elements.
- **One off switch**: `CHRISTMAS_FESTIVE_LAYER` in `lib/season.ts`. It gates the banner markup and `data-festive` on `<html>`, which the CSS keys
  on. False after New Year removes it; the window closing on 26 December does it anyway. The window logic is unchanged.
- Still absent, and pinned by `tests/season.test.ts`: snow, flakes, lights, hats, candy stripes, canvas, animation, palette swaps, pop-ups,
  floating rails, images, webfonts, extra requests. No URL, title, meta or heading changed; no `revalidate` touched.


## 2026-11-12: the festive layer is released urgently (owner)

The owner said to deploy the festive layer urgently once every site had it, so this merge carries `[deploy] [urgent]` in its subject: one production build now, instead of waiting for the next release. No other change.


## 2026-11-12: a calmer price table (owner)

The owner opened DexCompare and its quick view and said there was too much going on: too many colours, a colour per row. DexCompare's
rule now applies here too: the accent is for the one thing to press, green is for money (the best price), everything else is neutral.
This replaces the coloured outlines of 2026-11-06 and 2026-11-07.

`PIN_OUTLINE` (`EbayListingRow.tsx`): the pinned eBay and Amazon rows lose their green and amber rings; the cheapest in-stock store row trades its sky-blue ring for a thin ring and soft wash in the savings green.

Order, labels, links, tags, URLs, titles, metadata and headings are unchanged; what we earn still never decides order. Measure outbound
clicks per placement on 19 November against the week before: if the pinned eBay row's clicks fall, strengthen its button before
bringing any outline back.

## 2026-11-13: urgent release

Owner asked for every site to be released now.

## 2026-11-13: the side rails are off; the ads are the strips inside the page

Owner: visitors looked down, the side banners "don't look as good" and spoil the site's look, so the eBay and TCGplayer (or Amazon) rails come off every site and the page column gets the side space back. The ads that stay are the horizontal strips inside the page and, on small screens, the phone dock (after a scroll, never on a product page). The rail code stays behind one constant (`SIDE_RAILS = false` in the rail component, or `SITE.sideRails` on MotorCompare): nothing is rendered or fetched while it is false, and the CSS that narrowed the column for them is gone. Measured before the change (Vercel Web Analytics, unique visitors, Oct 30 to Nov 5 against Nov 6 to Nov 12, the rails having shipped Nov 6): DexCompare 4,200 to 4,972 with bounce 57% to 43%; RiftCompare 3,399 to 3,179 (its fall was Oct 29, a week before the rails); OP Compare 1,123 to 1,016. The measure to watch next is clicks per placement for the strips, not visitors. Never re-add rails, a floating banner or a gutter ad without the owner.

## 2026-11-13: one native horizontal ad block in place of the side rails (owner)

Owner: the side rails are off (entry above), and wanted the ad space back as ONE bigger, subtler horizontal block inside the page that looks like
the site, not a banner. `components/InlineAds.tsx`: a `card` section of six larger tiles (144px picture, two-line title, price), full column
width, scrolling sideways on a phone, a small muted "Ad" label, the site's own surface, border and text tokens, no colour of its own. eBay's tiles first
(four, or all six where there is no Amazon, i.e. Singapore), then Amazon's two: Amazon tiles carry NO price and link to the product's page by ASIN, else an
exact-name search; Amazon is a labelled paid link and is in no overlay.

- **Same data as the rails**: the static `/rails/<region>` file (`lib/side-rails.ts`), fetched after hydration by `useAdFeed`. Nothing is in the server
  HTML but the section's reserved height (CLS 0); with nothing to show it folds away. New tags: `ce-<region>-inline-ebay-<cat>` and `…-inline-amazon-<cat>`
  (the dock rewrites inline-ebay to `dock-ebay`).
- **Where, once per page**: the home page between the popular rows and the guides (never the hero); a product page below all its content (never beside a
  buy button or above a price, never in the quick view); a category page after the grid; every deals and holiday page after its list. It replaces
  `EbayStrip` (every page) and the Australian `AmazonPicks` grid, both deleted, so there is exactly one such block per page. `data-ad` makes the phone
  dock yield to it.
- **Kept**: the phone dock (`PhoneDock.tsx`, eBay only, after a scroll, never on a product page). Deleted: `SideRails.tsx`, the rail CSS and the
  `SIDE_RAILS` switch. Not counted as a store, best price, deal or alert; rankings unchanged.
- Measure clicks per placement (`inline-ebay`, `inline-amazon`, `dock-ebay`) against the strips of the week before. No pop-up, no fixed or floating
  banner and no gutter ad without the owner.

## 2026-11-14: The price rows' cart button says "Add to cart"

The owner, opening the price rows: "there needs to be an add to cart button ... right now, it just sends it to the site". The
cart button was already on every store row, but as a bare grey cart icon on a computer (lost on the tinted best-price row) and
as small coloured text on a phone, so it read as decoration. `CartAddButton` now carries its words by default ("Add to cart",
"In cart" once added; "Add" beside the icon below 640px where a row has no room), with a firmer neutral border, and the phone's
text button (`inline`) is drawn as a bordered button (`cart.css`). Neutral, never a new colour: the buy button stays the one
filled action and the calm three-colour rule holds. Nothing else moved: which rows can be added (open store rows, eBay and
Amazon with a live price; never a marketplace or a search row), the line's buy link and its affiliate tag, the row order, the
buy button and every placement are unchanged. A caller can still ask for the bare icon (`label={false}`).

## 2026-11-14: every page brought up to the home page's look (owner: "make all the other pages more aesthetic as well")

The home page's language is now the spec for the rest of the site: one page header (quiet breadcrumb, `.page-title` h1,
one `.page-lede` line), the home page's section heading (`.section-title`), flat bordered cards with the `tile-hover`
border lift, neutral panels, green only for money, the brand colour only for the one thing to press. Before/after
screenshots (390 and 1440 px, light and dark): /mnt/project-files/redesign/2026-11-14-polish/ce/.

- **Shared:** a visible brand-colour focus ring on every link, button, summary and tab; a small press (scale 0.98,
  150 ms, off under reduced motion) on buttons, chips and tiles; buttons at least 40 px tall; footer links 40 px tall
  on a phone, in two columns instead of one long list; the light theme's muted grey a touch darker (4.8:1 on the sunk
  panel, it was 4.4:1). Small filled badges (savings %, "Cheapest", "Real deal", "New", the saved count) and the eBay
  and Amazon row buttons take the theme's own text token instead of white, which read 2:1 on the dark theme's bright
  green and blue.
- **Product pages:** on a phone the photo is 16:10 instead of square, so the name, photo, best price and the eBay button
  all fit the first screen; smaller thumbnails; spec labels narrower on a phone.
- **Category and list pages:** the filter box was squashed to a sliver on phones (`flex-1` in a column); it is full
  height now, with the sort beside the Filters button. The red "deals" chips are neutral. Brand tiles no longer push
  the /brands page sideways on a phone.
- **Guides:** the index lost its colour-washed card for the shared header; guide cards everywhere (home included) have a
  plain neutral thumbnail instead of the blue gradient with blurred blobs. Articles: a ~68 character measure, one
  heading scale, muted list markers, neutral callouts, and Markdown tables that scroll in their own box. The sidebar
  "Compare every … price" card is a plain card.
- **Deals:** the three coloured legend pills fold into a "How we spot a deal" `<details>` (same words, in the HTML).
- **Search:** the results area keeps its height while it loads (the footer no longer jumps), a no-results search offers
  the region's category pages, and its copy says eBay's listings are below, where they are.
- **404:** a search box and "Browse every category" beside "Go to the home page".
- **Stores, about, browse and static pages:** the shared header and spacing; store and browse rows at least 44 px tall
  with tabular numbers.

Unchanged on purpose: no paid link, ad block, pinned eBay / Amazon row, affiliate tag, placement name, label or button
word moved or changed, and store rows keep their price order, so the 19 November clicks-per-placement recheck is
unaffected. No URL, redirect, title, meta description, canonical, robots, Open Graph, JSON-LD or h1 changed (checked
on 13 URLs against the old build's server HTML, with every internal link and word kept); no `revalidate`, data read,
font or library was added. Seen and left: an intermittent layout shift on product pages at 1440 px (0.55, about one
load in four, on the old build too; the sections under the price table move once while the page settles).

## 2026-11-14: review of the day's design pass, and three small fixes

An independent check of #161 against the build before the day's first design change (03f0aa8f), on 22 URLs (every page
type, US and AU) with scripts off and 13 URLs at 390 and 1440 px in light and dark: titles, meta descriptions,
canonicals, robots, hreflang, Open Graph, JSON-LD and h1 identical; no internal link or h2 lost; every word of the
server HTML kept (the deal legend's three lines are inside its `<details>`); paid links (`rel="sponsored"`) the same
hrefs in the same order, their only new words being #160's owner-asked "Add to cart". No horizontal scroll, no console
error, no keyboard stop without a visible focus ring, and no text under 4.5:1 on any sampled page. 461 sitemap URLs
(every page, category, guide, brand and compare URL, 15 products per region) answer 200, indexable, self-canonical;
robots.txt blocks only /saved, /admin, /api/, /embed/price and query strings; an unknown URL answers 404.

Fixed:
- **Reduced motion:** the tile press (`.tile-hover:active`, scale 0.985) still moved for visitors who ask for less
  motion: the reduce rule named `:hover` and came before the press. It now names `:active` and sits after every press.
- **/compare:** the empty picker renders after load (it reads the query string), so the footer jumped up the page
  (layout shift 0.15 at 1440 px, on the old build too). The Suspense fallback now holds its height (370 px phone,
  330 px wider); shift 0. Its intro line takes the shared `.page-lede`, like every other page.
- **Cart, dark theme:** "Find prices" and each store's checkout button were white on the dark theme's bright blue
  (2.6:1). `--cart-on-accent` is the theme's `brand-ink` now (7.5:1 dark; light theme unchanged, white on blue).

Nothing about money changed: no paid link, ad block, pinned eBay / Amazon row, affiliate tag, placement, label, button
word or order, so the 19 November clicks-per-placement recheck is unaffected. No URL or metadata changed. Seen and left:
the product page's intermittent 0.55 shift at 1440 px (both builds, about one load in five) and the cart page's footer
shift while it reads the browser's list (0.11, noindex, shared cart code across the sites).

## 2026-11-16: A small unpriced "Also on Amazon" line in the marketplaces box

The 2026-11-12/13 rule (Amazon row only with a live price) took Amazon buy clicks to zero from 13 Nov. Not a row: one line in the product page's
"Also check the marketplaces" box, only where the ASIN finder matched this exact model (`phone.amazon[variant].url`), unpriced, labelled paid,
never the quick view, never ranked, best, a deal or an alert. Placement `product-also`. Read Amazon clicks per day against 7-12 Nov.

## 2026-11-16: urgent release of the "Also on Amazon" line

Amazon clicks were about 0 a day since 13 Nov. The owner approved one urgent production build (subject carries the urgent marker) so the unpriced matched line goes live now instead of waiting for the next daily release. One build, no previews.

## 2026-11-17: "Check Amazon" is a row again, an ordinary one after the store list

Owner: "even if there are no Amazon prices available, we should have an option to check on Amazon in our price rows." With no live Amazon
price `PinnedMarketplaces` draws the unpriced `AmazonRow` ("Check Amazon": the model's own Amazon page where the ASIN finder matched it,
else the tagged search) AFTER the store list, on the product page and in the quick view. A priced Amazon row still goes under the
cheapest store as before. Never ranked, a price or the best price. It replaces the 2026-11-16 line in the marketplaces box.

## 2026-11-17: URL freeze, and two sides of the network, one footer link

Owner, from the Grok growth report (items 5 and 9): stop the sitewide cross-links between the sites, and freeze URLs.
The network now has two sides (`TCG_SIDE`, `sameSide`, `isTcgSide` in `src/lib/family-network.ts`, the same file in every repo): the
card-game and wargame sites on one, perfume, K-beauty, car parts, cameras, figures, sports cards and tech on the other. `clusterSisters`
and `footerSisters` return same-side sites only, so deal and pre-order tiles, the data jobs' copied feeds and the `/our-sites` (or
`/network`) list never cross. The footer keeps its single link to `/our-sites`; the "Every Compare Empire site" link to
compareempire.com is gone from the card sites. SportsCardCompare is on the other side from the card sites (its search results no
longer offer their searches). Where this repo had a repeated block of sister links (a blog "Also from us" aside, "Compare other TCGs"
on every card page, non-card sisters in `SITE.sisterSites`) it is removed. A contextual link from a guide to another game stays.
DexCompare's links read dexcompare.io (the old host is still accepted in a feed until Dex republishes). Not changed: price alerts,
`alert-feed.json`, the family feeds and the sister data reads: they are data, not links. Also a "URL freeze" rule in CLAUDE.md:
no mass path change without a redirect map, agents never flip hosts, no pop-unders or surprise navigation (this repo had none).

## 2026-11-17: Fiverr first-time-shopper review of DexCompare, applied here (owner)

The owner bought a professional first-time-shopper QA review of DexCompare and asked for every finding that generalises to reach every site.
Applied here (the full reasoning is in DexCompare's DECISIONS.md, same date):

- **Cart hand-off:** the cart drawer opens with "You pay each store on its own site. We never take payment." (normal-size text, first thing in the
  drawer); "Total before postage" became "Estimated total (before postage)"; the add button's tooltip says you pay at the store. The label stays
  "Add to cart" (owner, 2026-11-14: a literal "Add to cart" on every row).
- **The quick view sets the tab title and description while it is open** and restores them on close (the tab used to keep the list's title).

## 2026-11-17: The JB Hi-Fi runners uploaded every old file, so fresh categories were overwritten

The 2026-11-11 four-runner job read JB Hi-Fi correctly (run of 16 Nov: headphones 947 offers, tablets 239, TVs 222, robot vacuums 58,
soundbars 63) but the commit job said "76 category files from the JB runners ... No changes". Each runner uploaded
`data/*/raw/jbhifi.json`, which matches all 19 files in its checkout, old ones included, and the commit job copied the first
copy it found per path, usually another runner's stale one. On `main` soundbars, headphones, speakers, consoles, cameras, drones,
robot vacuums, vacuums and coffee machines were still 2 to 3 weeks old, so the three-day rule (2026-11-04) kept dropping JB from
them. Now each runner marks its start, uploads only the files written after it (`find -newer`), and the commit job copies those.
No scraper, page, price rule or deploy marker changed; the fix shows in the next JB run and the daily refresh after it.
Check: `data/status.json` should show every JB category under 3 days old after 19 Nov.

## 2026-11-18: cart checkout opens every store or none (owner)

Checkout (`openAll`, `src/lib/cart-checkout.ts`) opens one blank tab per store inside the click, and only when every one opens does it send each to its store's own tagged link. If the browser refuses any, it closes the ones that opened, visits nothing, and the drawer shows the allow-pop-ups steps and a "Try again" button. Before, the first store opened and the rest were refused, which left the visitor with one tab. Chrome 157 on dexcompare.io and on url-opener.com (the owner's model, which does the same close-and-ask) both give one tab until pop-ups are allowed for the site; with them allowed, all open. No browser API grants that permission from a click, so the steps stay.


## 2026-11-18: Home pages rank items by demand (owner: "the most popular items should be on the homepage in that order")

The owner wants every site's home page to lead with the items most likely to earn a click, revenue and a purchase. Each home list
(shelf, grid, picks, deals, pre-orders, popular cards) is now ordered by `src/lib/home-rank.ts`, the same pure file in every repo:

- **Demand**, real numbers only: each item's product page views and buy clicks, last 28 days plus the last 7 again (recent counts
  twice), from Vercel Web Analytics through RiftCompare's public `/api/demand/<site>` (`src/lib/analytics/item-demand.ts` there; top
  100 product pages a window, `buy_product` events by product where a site sends them). A buy click weighs 20 views. Log scale, so
  one runaway item cannot take the list.
- **Value**, from the item's own facts: in stock and at how many stores, a paid row with a price, the price (commission is a share of
  it, on a soft curve), a release in the last 30/90 days or an open pre-order, a price under its usual.
- `score = value × (1 + log(1 + views + 20 × clicks))`.
- **Safe fallback:** under 30 views and clicks across a list, demand is ignored and value alone decides; equal scores keep the list's
  old order. `NEXT_PUBLIC_HOME_RANK=off` (Vercel variable) turns it off without a code change.
- **No feedback loop:** the 4th slot, and every 8th after, goes to the best-valued item with no demand yet, so a new item is seen
  before it can be clicked; the 7-day weight lets a leader fall when it stops being clicked.
- **Data path, no database:** the daily data job runs `scripts/pull-demand.sh <site> <file>`, which commits the demand file to
  `main` with no deploy marker (it rides the release). That file's git history is the log of what the ranking saw each day.
- Heroes stay words, search and ways in (owner, 2026-11-13): the ranking orders the lists, it adds no product to a hero.
- Measure: buy clicks per visitor sitewide and on home pages, the week before (11-18 Nov) against the two weeks after the release;
  a demand file under 30 views for a list means that list ran on the fallback and is read apart.
- Here: the home page's price drops (pool of 18, show 6), "most compared" phones (pool of 30, show 10) and each category's four tiles (pool of 12) rank by `/<category>/<slug>` views in any region and value; the old order is the pool and the fallback. Site key `ce`, written into the daily data commit.

## 2026-11-18: Phone bottom nav, opt-in first (owner)

The owner tried TCG Prices' bottom nav on his phone ("looks good … a bit of lag") and asked for it on every site, smoother.
This is that bar (`src/components/BottomNav.tsx`, the same file on every site that has it; this site's tabs and switch in
`src/lib/bottom-nav.ts`): Home (the region's home), Search, Deals (the region's), Cart, Menu. Below 768px only, browser only (nothing in the server HTML, so SEO, the first paint and CLS are
untouched). It sits flush at `bottom: 0` and moves on `transform` alone; it never measures the address bar (the cause of
RiftCompare's deleted bar, 2026-09-18). The scroll handler reads `scrollY` and writes two attributes, nothing else: no layout
reads, no React re-render, no backdrop blur (each repaints every scroll frame on a phone). It hides on scroll down, returns on the
first 4px upward flick, and stays away while zoomed, typing, over a dialog, the menu or the open cart, over a buy bar, and over
any Add to cart button in its strip. The phone ad dock yields while it shows (`html[data-bottomnav]`): one bar at a time.
The menu tab clicks the element marked `data-bn-menu`. `BOTTOM_NAV` is the switch: "optin" (only `?bn=1`, kept in
localStorage) until this site passes the phone tests, then "on"; "off" is the rollback. `?bn=0` always opts a visitor out.
`tests/bottom-nav.test.ts` pins all of it.

## 2026-11-18: Phone bottom nav on for everyone (owner)

The opt-in build passed the phone tests (iPhone SE, Pixel 7, Z Fold cover: flush to the bottom, hides on scroll down, returns on
scroll up, hidden while typing, zoomed, over the cart or menu, never over Add to cart, CLS 0, no slower scrolling) and was checked
live with `?bn=1`, so `BOTTOM_NAV` is "on" (the owner asked for the bar on every site). `?bn=0` still opts a visitor out, and "off"
is the rollback. It ships with the next daily release, not its own build.

## 2026-11-18: eBay's listing may be "Cheapest" (owner)

The owner withdrew "eBay is never the cheapest". The NEW eBay listing (the daily job takes new Buy It Now only) shows "Cheapest" instead of
"Below the stores" when its price with postage is under the cheapest in-stock store's and not more than 25% under it (`ebayIsCheapest`,
`EBAY_MAX_UNDER_STORES`: a wrong product, not a deal); that store's own "Cheapest" tag then goes. A listing far under the stores keeps the
plain "Below the stores". Order, metadata and feeds are unchanged. `tests/ebay-cheapest.test.ts`.
## 2026-11-18: Feedback asks: "Was this page useful?" in the footer, a /feedback page, counted by the daily triage (owner)

The owner: "We need more feedback so can we find a way to get more". One RiftCompare visitor's note (sort the movers by %
gain or loss) became a feature the same day, but across the network three weeks brought about 58 star ratings and fewer than
ten written notes. Rift's own record also holds "too many popups asking for my opinion", so every ask here is inline.

- `components/FeedbackAsk.tsx` (the same file on every site): one line at the top of the footer, "Was this page useful?
  Yes / No". The tap is sent at once (a vote alone counts); only then does an optional "What would make it better?" box
  open. Never a pop-up, nothing fixed or floating, hidden for the rest of the visit on a page already answered, and in no
  quick view (the Dex / MTG quick-view A/B, 20 Nov to 3 Dec, is untouched).
- `/feedback`: the full form (an idea, something wrong, something missing) and "You asked, we built it", the changes
  visitors' notes have led to; add a line there when a note leads to a change. noindex, linked from the footer and the menu.
- Both post to `/api/report` as kind `feedback` (`lib/reports-github.ts`). A note is an inbox file like any report; a bare
  vote is `votes/<site>/<day>/<time>-up|down-<rand>.json`, counted from its file name by RiftCompare's daily *Reports
  triage*, which now prints a 7-day feedback table per site and flags every note for a look. No email address is asked
  for or kept: the thanks shows the site's inbox for anyone who wants a reply.

## 2026-11-18: Amazon's button is amber, and the quick view's "See full page" is named as one (owner)

Owner: the Amazon row's button must be visibly its own colour, not the brand blue. `.btn-amazon` (`globals.css`): amber
`#ffa41c` (hover `#fa8900`, 1px `#e08a00` border) with dark ink `#111` in both themes. `AmazonRow` (priced "View on Amazon" and
unpriced "Check Amazon", product page and quick view) and `AmazonButton` (the compare table) wear it. This reverses the
2026-11-02 no-Amazon-colours line for the button only; rel, tracking, "Ad · Paid link", row order and prices are unchanged. The
quick view's pinned bottom button (already full width) is at least 44px and reads "See full page: price history and details".
`tests/amazon-button.test.ts`.

## 2026-11-18: The cart is off; the buy button is the row's one action again

Owner, 2026-11-18: "I never intended the cart to be like a very big feature … we need to be promoting, getting more clicks rather than
losing clicks … this is top priority." Measured in Vercel (buy_click, visitors): visitors who clicked a buy link were 33-38% of the
day's visitors on 1-5 Nov and 15-20% on 8-13 Nov, then 12% (14 Nov, labelled "Add to cart" on every row), 14%, 14% and 6% on 17 Nov
(the cart drawer). `CART_ON = false` in `lib/cart-list.ts` switches the cart off: no row draws an Add to cart button, and the header
and bottom-nav cart appear only for a visitor who already has lines. The code stays; `CART_ON = true` brings it back. Read buy
clicks per visitor for 19-25 Nov against 14-17 Nov.

## 2026-11-18: Share for a deal (owner)

Owner: sharing should be easy and rewarded, on every site ("it's all free, but we'll give you something else to look at if you
share"). `ShareThanks.tsx`: half of browsers (`share_arm` in localStorage) see "Share · get a deal"; after a share completes a
small card under the button (the visitor's own tap, ✕ to close) points to the region's deals page. Nothing is gated; the other half
is the control. `share { medium, arm }`: Vercel keeps two properties, so the arm replaces the sheet/copy split (`how`) the event
carried; `share_unlock { medium }`.

## 2026-11-18: the amber of the Amazon button is not Amazon's own orange

The first cut used #FFA41C, which is Amazon's brand orange. Amazon's Associates agreement bars styling that could pass for Amazon, so the button is now a distinct, calmer amber (#F5A524, hover #DC8A0B, border #B7791F, dark text #111): still clearly different from the site's normal buy button, not Amazon's colour.

## 2026-11-18: The dock A/B: the phone ad dock stays up above the bottom nav for half of the visitors

Owner, 2026-11-18: "right above the nav bar, we should have those ads show up … very, very visible for mobile phone users." Since
the phone bottom nav went on (18 Nov) the eBay/TCGplayer dock (`AdDock.tsx`) yielded to it: one bar at a time, the dock only while
scrolling down. `dockArm()` in `lib/dock-arm.ts` puts each visitor in localStorage `dock-arm` "on" or "off" (50/50; storage that
fails is "off"). "On": the dock no longer yields to `html[data-bottomnav]`; it is lifted 57px (the nav's height) with `translate`
while the nav shows, so both bars are visible and neither covers the other (dock 64px + nav 57px, about 15% of a phone screen,
under Better Ads' 30% line). Every other dock rule stands: never on the first screen or a product page, yields to other ad units,
the footer, dialogs and the keyboard, ✕ for the visit, labelled Ad, rel sponsored. "Off": unchanged. Every `buy_click` carries
`dock_arm`. Verdict 2 Dec: buy clickers and paid buy clicks per arm. EPN's Network Agreement (Exhibit A §1.4, §2.5) puts any
promotional method it does not expressly permit under prior written approval; the dock has run since 2026-11-06, this changes only
when it shows. Not on Dex or MTG Compare (their phone A/B runs to 3 Dec).

## 2026-11-18: "Best price" is loud only on a paid row

Owner, 2026-11-18: when the cheapest row is a plain store we earn nothing from, stop drawing it as the thing to click. `lib/best-price.ts`
decides: a cheapest in-stock store row whose link pays us (`storeLink(...).paid`: Awin, Impact or another programme) keeps the green ring, the
solid green "Cheapest" pill exactly as before, and an eBay listing that is the cheapest keeps its own mark; a non-affiliate cheapest store row
gets a small neutral "Best price" tag (no fill, no green, no ring) and, because an eBay row (the listing or its search row) is on every list, one
muted line under the name, "Prices and stock change: also check eBay" (never a claim that eBay is cheaper; TCGplayer is never named here, it is not a
site for trading cards). Its price stays fully visible. Applied to the product page's store list and the quick view (both draw `OutrightRow`).
Row order, sorting, labels, `rel`, tracking, deal badges, JSON-LD, feeds and alerts are untouched (display only). Pinned by `tests/best-price.test.ts`.

**Why.** The loud green on a non-paying store pulled clicks away from our paid rows. **Measure:** paid clicks per 100 buy clicks (`data-buy` clicks on
paid links) for two weeks before and after the release that carries this.

## 2026-11-19: Neon holds only the price alerts; feedback and reviews no longer touch it

Owner, 2026-11-19, after the Neon project "apricot-kite" (made from Vercel's Storage tab, so it lives in Vercel's Neon
organisation, not the owner's own account) reached its free limit: "reduce Compare Empire's dependency on Neon". The database
is now read or written only for what has to be private and lasting: the price-alert table (sign-up, confirm, unsubscribe, and
the daily check in `refresh-prices.yml`), plus `/admin`.

- **Reviews.** New reviews have gone to RiftCompare's shared review service since 2026-11-03. The older approved ones are
  `data/reviews/legacy.json` (`lib/legacy-reviews.ts`), written by `scripts/export-legacy-reviews.ts` in the daily run right
  before the data commit, in the same minutes as the alert check, so it adds no database wake; a database that doesn't answer
  leaves the file as it is. `ReviewsSection` reads the file, never `/api/reviews`; that route now serves the same file (CDN a
  day) and its POST answers 410.
- **Feedback** (`/api/feedback`) and **reports** (`/api/report`): the reports branch (`lib/reports-github.ts`: no email, no IP,
  contact details blanked; every feedback kind now, not only wrong prices and stores) and the site inbox, Reply-To the
  visitor. A message counts as delivered when either takes it. The per-visitor limit is `overLimit` (in memory) and the inbox's
  25 a day is `lib/inbox-cap.ts` (per function instance, in memory): neither counts rows any more. `/admin`'s feedback tab
  keeps the messages sent before this; new ones are in the inbox and the daily triage issue.
- Why not move the alerts to RiftCompare's shared alert service: that service writes to RiftCompare's operational Neon
  project, which is itself on course for its compute cap (RM12, ~30 Nov), and Compare Empire's alerts are per storage
  variant, which the shared feed format does not carry. Alerts wake the database about once a day, which the free tier covers.

## 2026-11-18 — The bottom nav is a floating pill, and closing the cart gives it back

Owner, 2026-11-18: "after you open the cart and then you close it, the little bottom navigation disappears", and the nav should be
"the little football field kind of shape … floating above the bottom a little bit" (Catchback's), with the eBay / TCGplayer ad dock
sitting on top of it.

- **The bug.** A header that mounts the cart button twice (desktop and phone copies) mounted two `CartDrawer`s. Only one draws, but both
  ran the scroll-lock effect: the second saved the first's `overflow: hidden` as "previous" and put it back on close, so the page stayed
  locked and `BottomNav` (and the ad dock) read it as an open dialog forever. Now only the drawer that draws locks scroll or checks
  live prices (`mounted` in both effects). Sites with one header button never hit it, but carry the same guard.
- **The pill.** Geometry only, colours stay the site's own: 12px from each side (at most 460px wide), rounded ends, a soft shadow, and
  `bottom: var(--bn-gap)` where `--bn-gap` is `max(8px, safe-area − 14px)`, so it floats above the home indicator without the old full
  safe-area band. `--bn-h` (54px) and `--bn-space` (height + gap) are on `:root`; the stacked ad dock, nudges and toasts sit
  `var(--bn-space)` + a small gap up, and the body's bottom padding follows it. Hidden, it slides fully off-screen (transform only, CLS 0).
- **Measured** (local build, dock stacked): Pixel 7 412×915 nav + dock take 129px (14.1%); iPhone 15 393×852 with a 34px safe area
  143px (16.8%); iPhone SE 375×667 129px (19.3%); the old flush bar took about the same plus the full safe area.

## 2026-11-19: Core-update quality pass: three-store indexing, fewer links, who runs the site

Compare Empire fell from 25,473 impressions on 27 Oct (average position 15) to 391 on 29 Oct (position 49) and 12-41 a day
since. The cause was www.compareempire.com losing DNS in the 26 Oct outage while Google held the site under www (the apex
became canonical 27 Oct, www 308s to the exact apex page since 5 Nov), not the November core update. Recovery is Google
re-learning the apex; this pass makes sure what it re-learns is the strongest part of the site.

- **Indexing** (`lib/indexing.ts`): a product page asks to be indexed with three or more stores (one in stock) in every
  region. A two-store page in Australia, the US or the UK asks only when Search Console shows people finding it
  (`lib/search-found.ts`, the `data/focus/demand.json` paths the focus job already refreshes daily). About 3,200 product
  pages asked before; about 1,400 ask now, plus those search finds. The rest stay live, noindex, follow, out of the
  sitemap and hreflang. A brand page asks when one of its products does.
- **Fewer links**: the footer's shop column is 4 links (was 10-16: every seasonal sale, widgets, report), categories show
  the first 8, the site column 6 (was 13: no forum, creators, reviews, alerts, feedback, list-your-store); the header's
  category menu shows 2 brands per category (was 4); the phone menu drops the forum. The cross-site cluster tiles are off.
- **Who runs it**: the about page names the co-founders (Bill and George), says AI tools help with code and guides while
  prices are read by a program, corrects "Right now, we don't [make money]" to the affiliate links we have, and gives the
  running cost (about A$790 a month for the group, our books to 15 Nov 2026).

The one ad block already sits below each page's content; no URL or host changes.

## 2026-11-19: The dock A/B ends: the phone ad strip sits above the bottom nav for everyone (owner)

The owner, 2026-11-19: "I want it for all the sites, so people have like an ad on their phone right there." The dock A/B of
2026-11-18 (`lib/dock-arm.ts`) ends early with its "on" arm for every visitor: the eBay dock is stacked just above the phone bottom
nav whenever it shows, instead of taking turns with the nav. Its own rules are unchanged: after a scroll, labelled "Ad", ✕ for the
visit, never Amazon. `dock_arm` on buy_click now always reads "on".

## 2026-11-19 — /au/<path> redirects, tech-only partner offers, a homepage H1 that says what and where

An outside review of the site (owner pasted it, 19 Nov) found: `/au/deals` 404s while `/deals` is Australia's deals page;
the "Offers from US partner stores" block showed coffee beans and a cookware shop on a tech homepage; the H1 ("Every store's
price, cheapest first.") named no category, region or reason to trust it. Its "no hreflang" claim is wrong (every hub and
product page carries `hubLanguages` alternates with x-default the US copy).

- Australia's pages stay prefix-less (frozen URLs); `/au/:path+` now 301s to `/:path+`, so a guessed `/au/...` lands on the
  Australian page instead of a 404. `/au` itself is still Australia's home (`tests/routes.test.ts`).
- `ON_TOPIC_PROGRAMMES` in `lib/partner-offers.ts` is an allowlist (Clifton Cameras, GL.iNet, Ryman); a programme that joins
  later stays off the tech pages until it is added there.
- The H1 is "Compare <US|Australian|UK…> tech prices: phones, laptops, TVs and more"; the "Is that sale actually real?" hook
  moved into the line under it. The trust strip links "How we check prices" (`/how-we-pick-stores`) beside the checked time.

## 2026-11-19: Search-engine-first audit after the November 2026 core update

Google's core-update guidance asks whether a page exists mainly to help people or mainly to catch a search, and names
content "spread across a large network of sites" and re-dating pages to look fresh as warning signs. What changed here:

- **Seasonal sale pages.** The same template put Boxing Day, January sales and Lunar New Year (and Valentine's Day where
  a site has it) pages on every Compare site, indexed all year, each listing the same deals as the Black Friday page.
  `saleIndexable` in `lib/sale-seasons.ts`: Lunar New Year and Valentine's Day pages are never indexed, Boxing Day and
  January sales only from three weeks before the homepage links them until a week after they end; out of season they are
  noindex, follow and out of the sitemap (`withoutOffSeasonSales`). The URLs stay live all year (URL freeze).
- The footer no longer links the Lunar New Year page.

Black Friday and Cyber Monday pages are unchanged (in season). Judge the effect on 1 to 8 Dec against 3 to 9 Nov.

## 2026-11-19: eBay's button is eBay blue again

Owner (2026-11-19): "our eBay clicks have still stagnated. We're nowhere near our all-time high … I really need to increase it."
Vercel buy clicks: eBay about 240 a day across the network before 12 Nov, about 170 since; 5-11 Nov vs 12-18 Nov DexCompare 706 to
489, RiftCompare 298 to 165, OP Compare 153 to 61. The fall starts on 12 Nov, when the calm palette made eBay's button ink;
TCGplayer, which kept its own blue button, rose (DexCompare 545 to 779, MTG Compare 160 to 363). So eBay's buttons wear eBay's own
blue again (#3665f3, white ink, fixed in both themes) on every site; nothing else about the rows changes (no outline, tint, order or
label), and the cheapest row keeps its mark. RiftCompare and OP Compare had started a 50/50 the same morning; it ended for
everyone. Read: eBay buy clicks per 100 visitors, the week after release vs 12-18 Nov.

## Amazon API allowance: mostly ScentCompare, card sites at zero (owner, 2026-11-19)

Amazon's Creators API limit is per Associates account (one a country), shared by every site on it: 1 call a second and
8,640 a day for the first 30 days (the US until about 8 Dec 2026), then 1 a day per US$0.05 of shipped revenue the API
referred in 30 days. The owner: "be very frugal", no Amazon calls for card sites ("people aren't buying on Amazon"), and
half or more for ScentCompare, the best performer. Each site's daily calls (environment variables can only lower them):

| Site | searchItems a day (US / other) | getItems at build (US / other) |
|---|---|---|
| ScentCompare | 2,000 / 600 | 200 / 100 |
| KaeYoung | 600 / 300 | 100 / 60 |
| DexCompare | 300 | 30 |
| MTG Compare, WargameCompare | 100 | 20 |
| Compare Empire | 100 | 30 |
| CamCompare | 150 (AU only) | about 30 (AU only) |
| Rift, OP, YGO, Lorcana, Cyberpunk, Gundam (and kits), Bandai, SportsCardCompare, TCG Prices, Figure, Motor | 0 | 0 |

US total at most about 3,600 calls a day (ScentCompare about 61%, ScentCompare and KaeYoung together about 81%), against
8,640 until about 8 Dec 2026 and a revenue-based limit after it (1 a day per US$0.05 of API-referred shipped revenue).

Here the defaults are lowered to this table's numbers. Amazon clicks here were real before 13 Nov, so a small share stays.

## 2026-11-20: A Santa hat on the logo and lights under the header

**Owner, 2026-11-20:** "change the logo for all of our websites so that it's Christmas themed now. Put a Santa hat on top
of the logos … and add some decorations here and there, like some Christmas lights … and yeah, Santa Claus." The owner
asked for hats and lights by name, so they come back after the 2026-11-08 tone-down, kept to the header.

- The logo mark wears a Santa hat (class `xmas-cap` on its wrapper), a string of lights hangs under the sticky header
  (`xmas-garland`), and the home page's gift-guide line, where there is one, gets a small Santa. All of it is the
  `xmas-logo` block in `globals.css`, the same block on every Compare site (RiftCompare's DECISIONS has the history).
- CSS only: three inline SVG data URIs (~2.5 KB of stylesheet), no request, no script, no animation. Every piece is
  `position: absolute` and `pointer-events: none`: no layout shift, no tap caught, nothing in the server HTML changes
  but two class names, so titles, metadata and structured data are untouched. Favicons and share images are unchanged.
- Off switch: `CHRISTMAS_FESTIVE_LAYER` (`lib/season.ts`, the `data-festive` attribute on `<html>`); the Christmas window
  also ends it on 27 December by itself. Remove after New Year: delete the block and the two classes.

## 2026-11-20 — GTA 6 hub becomes the full buying guide (owner)

Bill, the day after launch: "a full GTA 6 themed page we can index", featuring the consoles people need, and "PS6". There is no
PS6 (Sony's CEO: launch timing undecided), so the hub says so with its source and covers what plays the game. One rich page per
region (`/gta-6`, `/us/gta-6`, `/uk/gta-6`), not a set of sub-pages: each sub-page would repeat the same few consoles and be thin
under the 19 Nov quality rules. It holds: every console Rockstar names with the maker's storage and our cheapest in-stock price
(labelled Amazon/eBay searches when we track none in stock), the tracked console grid, a PS6 answer, TVs and monitors whose own
listing states 4K and 120Hz+ (2+ stores; a section shows only with 3+), labelled searches for the extras (GTA VI DualSense,
Collector's Edition, PS Plus and Game Pass cards from retailers; never discounted key resellers), the Black Friday dates and
link, an FAQ with FAQPage, ItemList and BreadcrumbList JSON-LD, and the one ad block below the content. URLs unchanged.

## 2026-11-20 — The GTA 6 hub's Vice City look and its own link preview (owner)

Bill: "very GTA themed, like that Miami, Vice City colorway with the palm trees and pearly fonts", and a Reddit link post whose
thumbnail carries the prices. Scoped to the hub only (`.gta` in globals.css, Pacifico loaded by `next/font/local` in
Gta6View, so no other page downloads it): a sunset-gradient banner with our own drawn palms and striped sun, a neon script
wordmark, gradient h2s and neon fact-card borders. Cards, price rows and buy buttons keep the site's tokens, so they read
and click exactly as before (buy-click rate on /gta-6 is the metric to watch). Our own art only: no Rockstar logo, font
or key art. `/og/gta-6` draws the same look with every console's cheapest in-stock price from the query string
(`gta6OgImage`), like `/og`; an unpriced console says "check stores", never a number.

## 2026-11-20 — A LEGO Pokémon hub, the first page of the weekly hype run (owner)

The owner asked for an agent that rides what is hyped right now. The first weekly hype list ranked LEGO Pokémon first for
this site: Christmas toy demand and the Pokémon 30th anniversary meet in it (a LEGO Pokémon set is on ConsumerAffairs'
9 Nov hot-toy list), and our own LEGO import already shows a real comparison: set 72154 at 9 Australian and 10 UK stores,
72152 at 9 UK stores. `/lego-pokemon`, `/us/lego-pokemon` and `/uk/lego-pokemon` (`lib/lego-pokemon.ts`,
`views/LegoPokemonView.tsx`) list every LEGO set whose listing names Pokémon or Pikachu and carries a five-digit set number,
in stock first, most stores first, each linking to its own comparison page, with labelled Amazon and eBay searches per set.

- Facts only: set numbers and the stores' own prices. No release date, RRP, piece count or stock claim.
- A region's hub is indexed and in the sitemap only while one set is in stock at three stores or more (the 2026-11-19 bar);
  otherwise it is served noindexed. It is in IndexNow and linked once, from the LEGO category page's chips.
- Click guard: paid clicks carry `data-buy-product="lego-pokemon-<set>"`. Read the hub's views and buy clicks at the
  weekly hype run; under 50 views by 4 Dec, leave it alone and stop promoting it.
- The other hyped items of that week are not built here: Pokémon 30th Celebration is DexCompare's (other side of the
  network), the PS5 Pro is the GTA 6 hub's, and the Switch 2 Zelda edition has too few stores for a comparison yet.

## 2026-11-20 — Hyped LEGO themes skip the budget floor

The focus cull lists LEGO only from US$150 (A$225, £120). The weekly hype run found that this hid the cheaper sets of the
two themes on every 2026 Christmas toy list: LEGO KPop Demon Hunters 72537 was in stock at 11 Australian toy shops
(A$94.99 to A$149.99) and on no page, and the cheaper LEGO Pokémon sets were missing from the new LEGO Pokémon hub.
`LEGO_HYPE_THEMES` (`lib/focus.ts`) lets a set in a hyped theme skip the floor, but nothing else: it still needs stock
and two stores where we compare. The run reviews the list every week, and a theme comes off it once it cools.

## 2026-11-20 — A hot toys page, Bluey added to the hyped LEGO themes, and the Switch 2 Zelda edition in launches

Second build of the weekly hype run (owner: "build all of this out and get all of this indexed").

- `/hot-toys` (+ `/us`, `/uk`; `lib/hot-toys.ts`, `HotToysView`): the LEGO sets of the three themes on the 2026 Christmas
  lists (KPop Demon Hunters, Pokémon, Bluey) that are in stock at two or more stores, compared; then the list toys themselves
  (HUNTR/X dolls, Elmo Giggle Max, furReal Gabby, Bluey Heeler House, PAW Patrol Megasaurus, Gui Gui slime) as labelled
  Amazon and eBay searches only, each with the dated lists that named it. A store probe on 20 Nov found each of those toys at
  one shop per country or none, so no store price is claimed for them. Indexed only while a hyped set is at three stores in
  stock (the 2026-11-19 bar). Click guard: `data-buy-product="hot-toys-<key>"`; read at the weekly run, retire after Christmas.
- Bluey joins `LEGO_HYPE_THEMES`: its DUPLO and LEGO sets were at 6-9 Australian shops, mostly under the A$225 floor.
- The Switch 2 Zelda 40th Anniversary Edition (Nintendo, 8 Sep 2026) is a `LAUNCHES` entry rather than a page: one store
  per region carries it, too few to compare, but the launches row lists it from its first store.

## 2026-11-23: A header dropdown's label is a link

Owner, 2026-11-23: "every time I click on the drop downs, I expect it to be a link and … take me somewhere … when I click on
one of the drop downs, it doesn't do anything. It just drops it down." "All categories" in `Header.tsx` is now a `<Link>` to the categories page (`/categories` in Australia, the region's `/browse` elsewhere). Hover still opens the panel after the same
intent delay; the chevron beside the label is now the button that toggles it (click, tap, Enter, Space, ArrowDown), with
`aria-expanded` and its own label. The panels stay in the server HTML. `tests/nav.test.ts` pins it.

## 2026-11-26: The header's string of Christmas lights is removed (owner)

Owner, 2026-11-26: "I don't really like the Christmas lights on the very top." The string of lights hanging under the header
(2026-11-20) is removed on every Compare site: the `.xmas-garland::after` rule is gone from the `xmas-logo` block in `globals.css`
and the class is off the header. The Santa hat on the logo stays, and nothing else of the Christmas layer changes.

## 2026-11-26: the phone's home page, tidied (one path: the headline, the categories, the products)

**Owner, 2026-11-26:** "we should still tidy up the landing page for our sites a little bit, because I think there's just too
much going on, especially for mobile phone."

**Measured at 390px before:** 9,559px tall. Above the first product: the sale strip, the creators pill, the Christmas line, the
headline, a sub-paragraph, four lines of counts and sixteen category tiles in six rows. The first product began on the third
screen, and seven sideways shelves followed.

**Now, below 640px only:** the headline, the categories as ONE sideways row of chips, then three price drops (on the first
screen), the phones, three launches, the laptop and TV shelves, the ad block, two guides, the partner offers and the footer.
5,937px. Hidden on a phone: the creators pill and the Christmas line (the sale strip is the page's one promo; the Christmas line
comes back by itself when the strip ends), the hero's sub-line, the strip of counts, the shelves' notes, price drops after the
third, launches after the third, the category shelves after the second (headphones, tablets, monitors: the category chips reach
them) and the third guide. Every region's home (`HomeView`) gets the same.

**Unchanged:** the HTML is the same at every width, so a crawler, find-in-page and a desktop see every block; no URL, title,
heading or JSON-LD changes; the ad block and the partner offers are not moved, restyled or reordered. CSS only, in one block at
the end of `globals.css` ("The phone's home page, tidied"); the hooks are `home-hero`, `hero-sub`, `hero-meta`, `home-cats`,
`home-deals`, `home-hot`, `home-cat-shelf`, `home-guides` and `sec-sub`.

**Read:** phone bounce and store clickers per 100 on the home page, the week after release against the week before.

## 2026-11-27: The eBay and Amazon ads move up the page, and the look follows the shared design standard (owner)

**Owner, 2026-11-27:** "we got to make Compare Empire look less vibe coded … I don't see these eBay ads anywhere … We need the
eBay ads. We need the Amazon banner ads. Like, it needs to be in a position, not at the very end of the page." A visitor's note on
/phones had asked us to "hire a graphic designer". This reverses the 2026-11-13 placement of the one block near the foot of a page.

**Ads (`InlineAds.tsx`).** The block is now up to two rows, each one partner's own: "Today on eBay" (live listings, delivered price,
"More on eBay") and "Shop these on Amazon" (tagged links, never a price), ten tiles each, scrolling sideways with arrows from 768px,
the partner's colour only on a 3px top edge and a small name mark on each tile, and the "Ad" label. Where (measured at 1440px /
390px, first ad row before → after): the home page's eBay row after today's price drops and its Amazon row after the launches
(5,196 → 1,603px / 2,861 → 1,059px); a product page's two rows under "Similar price range", above the specs (4,393 → 3,021px /
7,245 → 4,603px); a category grid's eBay row after its first eight cards and its Amazon row under the grid (5,609 → 1,180px /
10,068 → 1,815px); deals and hub pages keep both rows after their list. Unchanged: browser only, height reserved (one row 388px
on a phone, 356px from 640px; two rows 716 / 668: measured equal, CLS 0), never beside a buy button, above the product's price, in
the quick view, a pop-up or the phone dock; nothing reacts to typing. Clicks carry `kind: inline-<pos>` (home-ebay, home-amazon,
product, category-ebay, category-amazon, page) so each position can be read. The customids are the rails file's, unchanged; no new
eBay API call (the tiles are the daily job's own matches). The display-ad test planned from 2 Dec is untouched (no AdSense code here).

**Look (shared standard, /mnt/project-files/design-system).** The home hero is a masthead: a small-caps kicker, the headline
left-aligned from 640px, no pill above it (the creators link and the Christmas line sit under the search as plain links), the
country chips square-cornered on one line; and from 1024px one picture, `HeroBoard`: today's real store prices for the deal
whose stores disagree most (3+ in stock, under 35% apart, so a listing error never headlines), drawn as bars, cheapest first.
Product cards: one badge per photo (the saving, else "Lowest price yet"), "N stores compared" and "eBay $x" in muted ink instead
of a blue and a green line, a photo plate inset in the card, an outline icon instead of "No image". Radii 10px for surfaces and
6px for small marks; hover firms a border and nothing lifts; a hairline over each home section. No URL, title, h1 or JSON-LD
changed. Tests: `tests/inline-ads.test.ts` (positions), `tests/hero-board.test.ts`.

**Read:** eBay and Amazon clicks a day by `kind` from the release after this, against 19-26 Nov (block at the foot); store
buy clicks per visitor must not fall (the rows sit after the prices on every page that has them).

## 2026-11-27: Design language v2, "Ledger" (owner)

**Owner, 2026-11-27:** "state of the art … what like an expert would do" (the shared spec, /mnt/project-files/design-system
/README.md, design language v2). This builds on the same day's ads-and-look pass: Geist for words and Geist Mono for figures
(bundled with next/font/local, `display: "optional"`, OFL in `src/app/fonts/LICENSE-Geist.txt`; Inter is no longer loaded); the
dark theme is near-black neutral greys and the light theme warm paper (tokens at the top of `globals.css`); every product photo
sits on one paper plate (#f3f2ee, multiplied) in both themes; prices are in mono everywhere `.price` is used, and their small
words stay in Geist; kickers and table heads are mono uppercase; the country picker reads as one segmented control with the
current market in solid ink; radii are 12 / 8 / 6; hover raises a surface, nothing lifts or fades in on scroll. One block,
`empire-v2:start … end`, at the end of `globals.css`. The buy buttons keep their fill and colour (shape only) until the 2 Dec
A/B reads and the end of Cyber Weekend. No word, order, URL, heading, ranking or ad placement changed.
## 2026-11-27 — Black Friday mode for one day (owner)

Owner, 27 Nov: "for one day, have the site turn into Black Friday mode … advertising way more about products and links". For
Black Friday in every time zone (00:00 UTC 27 Nov to 10:00 UTC 28 Nov, `lib/bf-mode.ts`) the promo line under the header becomes
one bold Black Friday bar: the Black Friday deals page. Same
place as the line, in the server HTML, never a pop-up, fixed or floating; ✕ hides it for the visit. The browser re-reads the
clock, so a cached page reverts on time with no build; the files can go after Cyber Monday.

## 2026-11-27 — Black Friday mode runs to the end of TCGplayer's sale (owner)

The owner asked the same day for "a lot more effort this weekend into Black Friday and Cyber Monday … capture this
opportunity with TCG Player", so the bar (`lib/bf-mode.ts`, `BfModeBar`) no longer stops at 10:00 UTC on 28 Nov: it runs
until 04:00 UTC on 1 Dec, when TCGplayer's sale ends (11PM 30 Nov New York). Its label follows the weekend (Black Friday,
Cyber Weekend from 28 Nov 10:00 UTC, Cyber Monday from 30 Nov 05:00 UTC), and on Cyber Monday it links the Cyber Monday page.
Same place, same ✕, no pop-up; it still switches itself off with no build. Delete the files after the sale.
Released at 14:12 UTC on 27 Nov once the 8-hour gate opened: the bar through Cyber Monday.

## 2026-11-28 — The offer calendar: the sale bar and card keep running after Cyber Weekend

The owner, 28 Nov: the Cyber Weekend bar and TCGplayer's sale card brought a record day of TCGplayer earnings, so "keep the
banners going and the pop-ups going" after the sale. From the end of TCGplayer's sale (`BF_MODE.end`, 04:00 UTC 1 Dec) the same
bar, and on the card sites the same card, carry `lib/offer-calendar.ts`: the season in New York time (Christmas from 1 Dec, last
orders from 14 Dec, after Christmas from 26 Dec, the new year 1-7 Jan, everyday deals the rest of the year), a site's own dated
event when it names one, our own page for each, and only a partner offer its own help pages state as standing (TCGplayer: free US
shipping on Direct orders over $50, help.tcgplayer.com "Buying from TCGplayer Direct", read 28 Nov). Never an invented discount,
code, credit or countdown (`tests/offer-calendar.test.ts`). The card keeps its rules: once a visit, the visit's one prompt slot,
never while typing; after the sale its ✕ keeps it away for 7 days instead of for good. Both re-read the clock in the browser, so the
switch needs no build. Change a partner line only after reading its page again.

## 2026-11-28 — eBay's Daily Deals link in the offer bar, after Cyber Weekend

Owner, 2026-11-28: "for the other websites, we should think about doing something with eBay and Amazon, like the websites
without TCG Player." The offer calendar's bar (lib/offer-calendar.ts) now carries ONE paid link on this site too: eBay's own
Daily Deals page in the visitor's region, EPN-tagged (`offer-bar` placement), rel sponsored, labelled "Ad". It names no price,
discount, code or date, because eBay runs that page every day and it is always true. It lives inside the one existing bar,
so this is not a new strip, box or pop-up, and the no-pop-up rule stands. Amazon gets no bar link: the Associates rule of
2 November bars deals and category links, and Amazon's channel stays its own live deal badge on the product's Amazon row.
eBay was not contacted (owner's standing rule).

## 2026-11-28 — The deals card: real Amazon and eBay products in a corner pop-up (owner)

Owner, 2026-11-28: "the sites without TCGplayer … can we have some eBay or Amazon pop-ups, especially with Black Friday deals
… with actual products … it might use a bit of the quota, but that's fine." This overrides, on the owner's explicit word, the
family's no-pop-up line for this site. `components/DealsPopup.tsx` is a small corner card (not a modal) with up to four real
products from our own catalogue: Amazon items the build priced (`lib/deal-picks.ts`, the same live file the product page's
Amazon row reads), each with its price's time, dropped in the browser after 24 hours (Amazon's licence) and with Amazon's own
deal badge only before Amazon's own end; eBay's delivered Buy It Now price from the daily import to fill. Links are the item
itself (/dp/ or /itm/), tagged `deals-popup-amazon` / `deals-popup-ebay`, rel sponsored, labelled Ad. Never a deals or
category page, no "was" price, no saving of ours, no countdown.

Amazon's Participation Requirements (o) bar Special Links in pop-ups "except for pop-up windows in conjunction with your Site
promoting Products closely associated with the materials on your Site": the card shows only products this site compares,
and the owner accepted the remaining risk (as for the quick view, 2026-11-06).

Prompt rules kept: once a visit, sharing the visit's one prompt slot with the rate-us card (`srv_rate_seen`); never before
nine seconds on the page, never while typing or over another dialog; ✕ and Escape close it (for the visit during Black
Friday, for a week after). Premium members never see it where Premium exists. The rate card's "we don't run pop-ups" line
became "We keep ads light", so it stays true. Released urgently on the owner's word.

## 2026-11-28 — Accounts on Compare Empire: the shared sign-in, signed-in alerts, ad-free Premium

Owner, 2026-11-28: "stores like Compare Empire should also have login, like the login feature and all the features that users
have." Compare Empire now signs in through the family's shared account service (RiftCompare's `/api/sister-premium/*`, site key
`ce`), white-labelled: no page or email names RiftCompare. `/account` (sign-in, then the hub: alerts, saved items, Premium) and
`/premium` are noindex; the header gains one small account icon. Nothing prompts a visitor to sign in: the one-prompt-per-visit
slot stays the deals card's and the rate card's.

Alerts stay ours (2026-11-19: per-variant rows in our own Neon table). The server checks the session token itself
(`lib/member-token.ts`: EdDSA against the service's public JWKS, issuer, audience `https://compareempire.com`, use, expiry) and
takes the address from the token, never from the form, so a signed-in alert is live at once with no confirmation email.
`/api/alerts/mine` lists and stops only that address's rows. Premium hides `[data-ad]` blocks and the deals card before first
paint (`ADFREE_BOOT_SCRIPT`). Google and Discord sign-in open on the account service's own host until the owner registers
`compareempire.com/account-service/oauth/*/callback` (owner step `ce-oauth-callbacks`); the rewrites are already in
`next.config.mjs`. `tests/member-token.test.ts` pins the token check.

## 2026-11-29: Amazon-priced rows link Amazon's own vended URL, unchanged

The owner asked Amazon for a higher Creators API limit. Amazon's "API rates" page sets it by formula: 8,640 requests a
day for a credential's first 30 days (the US one ends about 8 December), then one a day per US$0.05 of shipped revenue
"from orders resulting from clicks through links you created using Creators API", provided we "retain all the URL
parameters that the API returns" and "do not edit any of the URL parameters" (best practices: "alterations of any kind
to vended links will lead to missing attribution"). Our priced rows linked a /dp/ URL we built ourselves (tag and
ascsubtag, no `linkCode=ogi`), so those sales most likely never counted, and the limit after 8 December could fall far
below the ~130 US calls Compare Empire uses.

So `fetch-amazon-prices.ts` keeps each item's `detailPageURL` beside its price (`u`, git-ignored with it), and every
row that shows an Amazon price (the product page's Amazon row per variant, through `amazonFor` in `lib/amazon-live.ts`)
links it exactly as returned (`amazonVendedUrl` in `lib/amazon.ts`): https, the region's own
Amazon, this ASIN, our own tag, or our usual tagged /dp/ link stands in. Nothing is appended, so those clicks lose
`ascsubtag`; the earnings reader groups by tracking ID, so only the ce- sub-tag split of riftcompare-20 loses those clicks. Unpriced Amazon links
(search links, the ad block's tiles, "Check Amazon") are not API-vended and keep their sub-tags.

## 2026-11-29: The daily reel changes its look every day, and RiftCompare gets its own (owner)

Owner, 29 Nov: "all the reels look absolutely the same … every thumbnail should be a little different … the text must be
much bigger … some little graphs in the thumbnail … market insights … seasonal: Black Friday, Boxing Day, Christmas
gifts", and the same pipeline for @riftcompare, with "really good ways to funnel visitors into our website".

- **What a reel is about rotates by week** (`social/reels/looks.mjs` `weekPlan`): each account's formats are shuffled per
  ISO week from a seed, one a day, never the same format two days running (also across Sunday/Monday). A format the
  day's data can't back honestly is skipped for the week's next one. Compare Empire: the day's site's deals (twice a
  week), a market insight across every site's feed, gifts in a gift season. RiftCompare (`data-rift.mjs`, from
  TCGEmpire main): store deals, one sealed product's 30-day cheapest US price, one product's spread across US stores,
  the singles that rose most in 7 days, gifts in a gift season.
- **How it looks never repeats** (`pickLook`): a look is a skin (six: paper, poster, terminal, clean, night, sticker,
  each with three palettes and its own fonts in `social/reels/fonts/`, all OFL), a cover layout (four), a chart (three
  per format) and a scene layout (three). Every look used is logged forever in `looks-<account>.json` on the `reels`
  branch, and a look is never picked twice; the skin, cover and chart also differ from the day before. Same day, same
  pick, so a rerun posts the same reel. The music's tempo and chords change with the day too.
- **The cover is the first scene at rest**: huge text (up to 330 px, shrunk only to fit), a kicker (the season, or the
  format), and a small chart of the reel's real numbers. Charts never invent: bars start at zero, a donut only where the
  slices add up to the big number, a line chart labels its high and low. Trend refuses a product whose cheapest price
  jumps 25%+ in a day (a store selling out, not a market); stores drop listings under 60% or over 250% of the median.
- **Seasons** (`season`) change the kicker and a little decoration, never a claim: "Christmas gift ideas" with gifts
  under a cap, not "on sale". RiftCompare keeps its green, with the Santa hat on the mark until 27 December.
- **Funnel**: Instagram makes no link in a reel or caption clickable, so every reel ends on "Link in bio" and the
  host, and the caption names the bio page and asks a question to comment on. @riftcompare's bio link is
  riftcompare.com/ig (the page carries `utm_source=instagram&utm_medium=social&utm_campaign=bio`).
- **Posting**: one matrix job per account, one at a time. @riftcompare posts once `IG_ACCESS_TOKEN_RIFT` exists
  (`IG_USERNAME` makes `publish.mjs` refuse a token for another account); until then its reels are rendered to
  `rift/<day>/` only. BandaiCompare's rotation slot is TCG Prices (merged, 2026-11-26); DexCompare is dexcompare.io.

## 2026-11-29: @tcgprices.app's reels cover every card site in turn (owner)

Owner: "make it so that the TCG Prices Instagram posts content on all of our other compare sites like Dex Compare, OP
Compare, MTG Compare, Yu-Gi-Oh Compare, and not just Rift Compare stuff." Two Rift-only gaps fixed:

- The store-spread reel read only RiftCompare's listings. It now reads TCG Prices' own published store prices
  (Specifxx/tcgcompare main: `catalog.json`, `stores.json`, `prices/<set>.json`; US stores only, TCGplayer out, 6+ in
  stock, 60-250% of the median), so it can show any game.
- Deals and gifts rotated by date over a weighted list, and the date offset could skip a game for weeks (a two-week
  simulation showed only Pokémon, Magic and One Piece). Every game reel (deals, gifts, stores) now takes the next game in
  ONE turn order counted over the account's history (`GAMES`, `turn` in `data-tcg.mjs`): Pokémon and Magic twice in
  eight, One Piece, Yu-Gi-Oh!, Riftbound and Lorcana once. A game with no honest story that day passes to the next.
- The caption names the game's own site ("Every Pokémon price, every day: dexcompare.io"). It is plain text in an
  Instagram caption, not a link on one of our pages, so the two-sides rule's one-footer-link is untouched; the bio link
  stays tcgprices.app/ig.

## 2026-11-30 — The offer calendar knows the year's named shopping days (owner)

Bill (2026-11-30): "make sure we are prepared for these". `offerPhase` (lib/offer-calendar.ts, the same file in every site) now
names the shopping days that have a fixed rule: Black Friday to Cyber Monday (from 2027, the day after the fourth Thursday of
November; the year BF_MODE runs TCGplayer's own sale it keeps the slot), Green Monday (second Monday of December), Boxing Day,
Lunar New Year (published dates in `LUNAR_NEW_YEAR`), Valentine's Day (9 to 14 February) and Singles Day (11 November). The
chip and the TCGplayer card's headline follow it; the words still claim only TCGplayer's standing offer. A sale whose dates its
organiser announces each year (Prime Day, Click Frenzy, EOFY, a partner's own promotion) is never guessed: a standing weekly
watch adds it as a site's OfferEvent or a new BF_MODE once it is published.

## 2026-12-01 — Premium keeps the ads (owner)

The owner found that "no ads" was a Premium perk while most new accounts were on a free pass or the free week, so those visitors saw no eBay or TCGplayer links at all. Those ads are useful to a buyer and are the sites' income, so **members see every ad**. The `data-adfree` flag is never set now (the boot script is empty, the sync only clears a leftover one) and every "no banner ads" / "ad-free" line is gone from the Premium copy. The pop-up rules still hold: one a visit, never while typing, no eBay or Amazon in pop-ups.

## 2026-12-01: The sale bar's paid link is its button

Owner (1 Dec): "make the see the deals underlined and the ad the actual button for all sites". The partner link (eBay Daily Deals or
TCGplayer's standing offer) is the yellow pill with its "Ad" label inside; our own deals page is an underlined link. Released urgently on the
owner's go (decision card, 1 Dec 07:36 UTC).

## 2026-12-03 — Pop-up ads off on every site (owner)

Bill (2026-12-03): "are the pop up ads getting any clicks on our websites? if not then get rid of them as they cause annoyance".
Measured in Vercel Web Analytics and the earnings tags. Since TCGplayer's sale ended (2 Dec 06:00 UTC to 3 Dec 21:00 UTC) the
corner card brought 9 buy clickers across Rift, OP, MTG and Dex together (Rift 0, OP 2, MTG 2, Dex 5) against about 640
buy clickers on those sites; the eBay vs TCGplayer test (from 3 Dec 03:00 UTC) showed the card to about 500 visitors for 5
clicks (1%: TCGplayer arm 3, eBay arm 2), far too few to ever read by 10 Dec. In 30 days, pop-up tags carried 5 TCGplayer
sales (A$52.54, nearly all in the Cyber Weekend sale) and no eBay sale; the deals pop-ups (KaeYoung, Scent, Figure, Compare
Empire, Cam, Motor, Wargame, Wax) and BrickCompare's corner promo send no click event and carried no tagged sale. Threshold:
a pop-up stays only if at least 2 in 100 visitors who see it click, or it earned A$20+ in tagged sales in the last 7 days
outside a sale. None passed, so the switch (`CORNER_CARD_ON` / `DEALS_POPUP_ON` / `PROMO_POP_ON`) is false. The sale bar,
in-page offers and price rows stay. The test ends early with no winner. Turn one back on only for a real sale, and measure it.


## 2026-12-03: Ad placements that get no clicks are switched off (owner)

Bill (2026-12-03): "can we also remove any of the other ads that aren't getting clicks pls", after the pop-ups went the same day.
Measured over 19 Nov to 3 Dec in Vercel Web Analytics (buy_click by placement) and over 30 days in the earnings tags. The banner
pairs, gutter columns, phone docks and strips drew about 1 clicking visitor per 1,000: DexCompare 21 of 20,352 visitors for its
banner pair and 15 for its gutters, MTG Compare 23 of 41,525 and 5, RiftCompare 18 of 6,473 and 4 (dock 3). Their 30-day earnings
across every site were about A$70, most of it in the Cyber Weekend sale; most sites' blocks earned nothing. The bar is the pop-ups'
one: a placement stays only at 2+ clicks per 100 viewers or A$20+ a week outside a sale. None of these passed, so each has an
`*_ON = false` switch at the top of its component (mounts left in place, so turning one back on is one line). What stays: the price
rows with eBay and TCGplayer at the top, the sale bar, the quick view's eBay and TCGplayer pair where it earns (DexCompare: 186
clicking visitors and about A$100 in 30 days), and the heavy-ad test's own placements until it is read on 10 Dec. Ads that stay are
shown to everyone, Premium included.

## 2026-12-04: The offer bar shows only on dated sale days

Owner, 2026-12-04 ("yep lets change it then please"), after the 3 Dec read of the top bar. Over 30 days the bar's paid
TCGplayer button drew about one click per 1,000 visitors (Dex 6 of 9,184 visitors in the sale and 4 of 5,977 after it,
MTG 4 of 4,830 and 1 of 1,914, Rift 4 of 961 and OP 3 of 355 after it). Its tagged earnings were A$0. What the bar was
worth came from sending visitors to the deals pages during the sale (Dex deal pages ~1,100 visitors with 287 buy
clickers, MTG ~950 with 112), and that traffic fell away once the sale ended.

So `offerBarDue` (lib/offer-calendar.ts) now decides whether the bar shows at all. It shows for the site's own event,
on a named sale day (Black Friday, Cyber Monday, Boxing Day), or, on a TCGplayer site, while TCGplayer's Christmas
order-by date is still ahead. Any other day there is no bar. `offerBarPaid` allows the paid button only beside that
order-by date. The TCGplayer sale card (pop-up) is unchanged. This replaces the 28 Nov rule that the bar runs all year.

## 2026-12-05, owner (Bill): paid rows blend in as ordinary price rows at the top

Owner: paid rows blend in as ordinary price rows at the top; only the Best price tag and a small Ad tag remain; no coloured or larger pinned rows. The pinned eBay and Amazon rows (and the eBay search row) take the store row's padding and its own button (`rounded-lg bg-brand`, as a paid store's), not the eBay blue or the amber `btn-amazon`; the Amazon price rule is unchanged (an API price or no price). The ad strips in the in-content block and the phone dock are labelled "Ad", not "Sponsored". This supersedes the 2026-11-18 amber Amazon row button for the pinned row only; the compact `AmazonButton` keeps `.btn-amazon`.

## 2026-12-07: A buy button on every card, a verdict on the product page, a phone buy bar (owner picked the redesign)

Owner, 2026-12-07: "I like fable's redesign better - lets implement and deploy it to live", after a head-to-head HTML test
(`/mnt/project-files/design-test/fable/`). The site already had most of what the preview drew (the paid rows at the top, the
price check, the filters, the price board), so what shipped is the part that was new, aimed at buy clicks:

- **Cards carry "Buy at <store>".** `buyTarget` (lib/browse.ts) is the cheapest in-stock outright listing, only when its price is
  the card's own `bestPrice`; no button otherwise. It rides `PhoneSummary.buy` and the grid file (`GRID_FORMAT` 2). `PhoneCard` and
  `DealCard` are now an `<article>` with a stretched product link, so the button is a real link of its own, through `storeLink`
  (an Awin store keeps its tracked link). Clicks are `buy_click` kind `card` and `deal-card`.
- **The product page's verdict.** The price, the store that has it, how many stores share it, and one "Go to <store>" button
  (kind `top-store`), in one outlined box with the price check. The paid eBay button stays beside it as a second button (kind
  `ebay-top`, unchanged), so its clicks can be read against 30 Nov to 6 Dec. Never a button to a store without stock.
- **A phone buy bar** under 1024px (`data-buybar`, kind `buybar`): the price, the store and "Go to store". The bottom nav and
  the ad dock already step aside for `data-buybar`; the feedback button rides above it.
- **Home.** "Popular" links to the five most compared phones under the search, and the price board shows on phones too.

Not changed, on purpose: the order of the price rows (owner, 2026-12-05), the Amazon row (API price or no number), the Christmas
look, URLs, titles and structured data. Left out of this release: a buy button in search results (the search index has no store
URL, and adding one to every entry would grow a file each searching visitor downloads). Read on 14 Dec: `buy_click` by kind
(`card`, `deal-card`, `top-store`, `buybar`) and `ebay-top` clicks against the week before; if `ebay-top` falls by more than a
fifth with no rise in earnings elsewhere, give the eBay button its fill back.

## 2026-12-07: The redesign's card buy button is A/B tested (c1)

Owner, 2026-12-07: "a series of more A/B testings". The "Buy at <store>" button on every product card and deal card (shipped the same
day, #258) is held out for half the visitors from 8 to 22 Dec: `on` (the control, as shipped) or `off` (the card without it). The A/B
kit is DexCompare's (`lib/xp.ts`, `components/Xp.tsx`): a coin in the visitor's browser tossed in `<head>` before the first paint,
both arms in the server HTML, one `xp` event `c1:<arm>:<stage>`; the exposure is a card with a button drawn, the goals are buy clicks
(and paid clicks) per visit, counted from SiteAnalytics' one store-link listener. RiftCompare's reader puts it on Empire HQ and in
the Monday report. The rule fixed now: no verdict before 22 Dec; then p < 0.05 on buy clicks decides, otherwise the button stays.
This replaces the 14 Dec before/after read of buy_click by kind as the button's verdict (that read stays as a check). The boot script
also makes Vercel's event queue first, so an event sent on page load is never dropped. `tests/xp.test.ts`.

## 2026-12-07: Two buying guides for the categories visitors click most (owner: more guides on every site)

`/guides/best-graphics-cards-2026` and `/guides/best-laptops-2026`: laptops and graphics cards lead the buy clicks in
`data/demand.json` and neither had a guide. Both are built from the guide blocks (`by:` on GPU and Memory, `top:`), so every price is
a store's own; the prose makes no benchmark, release or forecast claim. The monitors and best-time-to-buy guides link them.

## 2026-12-11: One-off Premium passes on the Premium page, and no trial copy left

Owner (11 Dec): "once-off premium access, like one day premium access for like $1 … 1 day access, 1 week access … like gym
memberships … on all of our compare websites", and no trials on any subscription. The shared Premium service (RiftCompare
DECISIONS.md, same date) now sells a Day Pass US$0.99, a Week Pass US$2.99 and a Month Pass US$6.99 to every member not on a
subscription: one Stripe payment each, never renewed, time added to the end of what is left. Here `PassOffers.tsx` draws the
passes the service sends (title, price, line), so a price changes only there: signed-in members get their own list from
`/api/sister-premium/status`, signed-out visitors the public `/api/sister-premium/passes` and a "Sign in to buy" button. A
member whose Premium is a pass (`source: "pass"`) sees "Your Premium pass", the end and the time left, no Manage billing
(there is nothing to bill), and can add time; a cached membership stops the minute its end passes (`stillActive`). The plan
notes no longer say "after your 14 free days": checkout has charged at once since 3 Dec. The funnel event keeps its name
`premium_trial_click` so the reads stay comparable.

## 2026-12-11: The last "14 days free" lines are gone, and a pass holder can subscribe from the member card

Review of the one-off passes (same day). The Premium page's title and eyebrow, the sign-in perks, the account hub's tile and
banner and `PREMIUM_PRICE_LINE` still promised "14 days free", and the page said "You are not charged until day 15": checkout has
had no trial since 3 Dec. They now name the plan and the one-off passes. The member card: a pass holder sees "Subscribe for
US$4.99 a month or US$39.99 a year" (the shared service always allowed it; no button existed), and after a repeat purchase the
page waits for the new end before reloading instead of showing the old one for up to an hour.

## 2026-12-11: The Premium plan card, its passes and the price-rise note are on the first screen

- **Owner, 11 Dec:** "the actual prices and plan and note that premium is increasing is at the very top so people can see it
  without scrolling … there should also be one off passes - it should look like how riftcompare does it"; "could be another
  tab here that says one off passes, and also have the note that premium is increasing soon there".
- **The card** (`PremiumPanel`): the price-rise note first (`PriceRiseNote`: Premium rises to US$5.99/month or US$49.99/year
  for new subscribers on 1 January 2027, the shared service's decision of 8 Dec, RiftCompare DECISIONS.md; hidden from the
  cutover, 31 Dec 13:00 UTC, on), then the tabs **Monthly / Yearly / One-off pass**, the price, the button, a "or a one-off
  pass from US$0.99" link to the tab, then the features. `?plan=passes` opens the tab (the way back from signing in to buy).
- **The passes** (`PassOffers`) are stacked rows, name and length on the left and one button carrying the price on the right:
  the three side-by-side cards squashed the price into the name and the button into three lines in the card's column.
- **The page** puts the card beside a short title on a desktop and straight under it on a phone; the sentence, features and
  comparison follow it. A member still sees their own card. No trials, passes never renew, Premium keeps ads, the cheapest
  price is never paywalled.

## 2026-12-12: Premium page review fixes (the plan stays on a phone's first screen; the card follows the price rise)

Review of the 11 Dec change that put the plan card, the passes and the price-rise note at the top of `/premium` (owner: "at the very top so people can see it without scrolling"), run at 390px and 1440px.

- **The plan card shows the new prices from the rise** (`usePremiumRisen`, `PLANS_RISEN`): from 31 Dec 2026 13:00 UTC the shared Premium service charges a new subscriber US$5.99 a month or US$49.99 a year, and the card kept saying US$4.99 and US$39.99 ("−33%") once the note had hidden itself. It now reads US$5.99, US$49.99, US$4.17 a month, "−30%" from the same instant. Still to do before then: the other places that spell the old price (`PREMIUM_PRICE_LINE`, the account hub line).

## No pop-up ads for Premium members (owner, 2026-12-13)

A paying member wrote in, angry that a TCGplayer pop-up kept coming back. Owner: Premium members (plans, passes, lifetime and
granted Premium) never get a pop-up ad. `NoPopupsForPremium` wraps every pop-up surface (the takeover tests, the sale / eBay
pop-up card, the deals pop-up, the floating phone dock) and renders it only once the browser knows the visitor is signed out or
free. Price rows (eBay, Amazon, partners) and the in-content ad block still show to everyone: the 2026-12-02 "Premium sees all
ads" rule now excludes pop-ups. /premium lists "No pop-up ads". Ad test reads (takeovers, pop-up arms) now exclude members.

## 2026-12-16: the takeover pop-up, eBay only

Owner, 16 Dec: "apply the optimal recommendation to all our other sites too", "deploy these urgently. All sites should have popups",
"compareempire only has ebay", "Turn them on - the core update is not important". The shared kit (`lib/takeover-kit.ts`,
`components/TakeoverKit.tsx`, the same files on every site; DexCompare's 11-16 Dec "h3" rules: every page, 5 s close lock, once more
45 s after a close, at most 12 a visit, never while typing, never Premium, never Amazon) through `components/SiteTakeover.tsx`, 16 Dec
to 16 Jan 2027: the rails' eBay tiles for the region (/rails/<region>), tagged `ce-<region>-takeover-ebay-<cat>`. Event `takeover`.
Off: `SITE_TAKEOVER_ON = false`. (The grid gridProps test failed on the branch before this change.)

## 2026-12-17 — A member still sees the plans on /premium

Owner, 17 Dec: "for all our sites we should still have the prices and page home despite saying you're premium so people have
the option to change plans etc". A member saw only their membership card. Now the plan card (Monthly / Yearly / One-off pass,
today's prices) sits under it, their plan marked "Yours" (read from the shared service's `api/sister-premium/plan`). A member
checkout would refuse never gets a checkout button: their plan reads "Your current plan", a monthly plan gets "Switch to yearly"
(an in-place Stripe update through the same route, never a second subscription), anything else opens billing. A pass holder,
whom checkout accepts, keeps the ordinary buttons and the price-rise note; nobody already paying sees that note. Passes a member
cannot buy show as prices only. `tests/premium-member-plans.test.ts`; RiftCompare DECISIONS.md, 2026-12-17.

## 2026-12-18: Every guide has a real product photo

Owner, 18 Dec: "make sure all the guides we output have an image thumbnail of an actual product or card or item ... a requirement
for any guide or blog we write in the future". All 13 guides already did: `guidePhotos()` (`src/lib/guides.ts`) takes the `hero:`
products, the products the blocks name and the top rows of the [[top]] tables, all store product photos from our own data, and
the guide card, the page header and the share card read it. `tests/guide-photos.test.ts` now fails a guide that resolves to no
photo, so a new guide needs a `hero:` (or a block that names products). Never a drawn text cover, generic illustration or AI art.
## 2026-12-18: Ad placement impressions (boxes and cases programme, W1)

No placement here sent an impression, so no click rate per placement could be worked out. `lib/ad-seen.ts` (the same file in every
repo of the programme) watches every element with `data-ad` or `data-place` and sends ONE `ad_seen` {k: placement, w: 5} per page
view when it is half in view, from 1 page view in 5 (Vercel bills per event; a reader multiplies by w). `AdSeenTracker` in the
layout starts it on each page view. Hidden placements never count. Rift Compare's placement table reads it beside buy_click.
## 2026-12-19: Instagram less spammy (@tcgprices.app)

Owner, 19 Dec: "the automated Instagram posts are a bit spammy". The account was getting a reel every day from `daily-reel.yml` (and
the same again on @compareempire), the AI ad reel on top, and every caption carried the same seven-line block (bio-link pitch, "Free,
no sign-up", site plug, follow ask, the Cardboard Hero #ad line, "Which game or box should we price next?", a "Checked ..." footer)
plus eight to ten hashtags and the season kicker on every post. Now: reels on Mon, Wed, Fri and Sun only; the AI ad reel only on
Tue, Thu and Sat, so never two in a day; `caption()` in `social/reels/pick.mjs` writes the hook, the real numbers, ONE tip, a
bio-link pointer on about half the days, a question on about one day in five, the Cardboard Hero code on Saturdays only (it still
ends 24 Dec), a one-line price date, and at most three hashtags; the kicker stays on gift reels only. Every variant comes from the
day's seed, so a rerun writes the same caption. `tests/daily-reel.test.ts` pins it. The goal (1,000 followers by 31 Mar 2027) is
unchanged: fewer, more useful posts, no spend, no cold DMs.

## 2026-12-19: calmer pop-ups (owner)

A visitor wrote that a site of ours was "really annoying … mandatory pop up ads, with countdown timers … avoid it". The owner: "make
the pop-ups less mandatory … like 3 seconds". The takeover pop-up now locks its close button for 3 s (was 5), shows at most every
second page, never comes back on a page after it was closed (the 45-60 s same-page repeat is gone), and shows at most 6 times a visit
(was 8-12). Holdouts, Premium exclusion and the window are unchanged. Events carry a new settings version so the old and new periods
read apart.

## 2026-12-19: Ads and pop-ups wait for traffic (traffic gate)

Owner, 19 Dec 2026: "tone it down, the pop-up ads and like even ads in general on our growing websites, until it reaches ...
consistently 100 visitors a day ... the usual ads. And then pop-ups should be like 200 visitors a day consistently. Whereas our
flagship sites ... can have those pop-up ads." Flagships (RiftCompare, DexCompare, MTG Compare, TCG Prices) are not gated.

- RiftCompare's daily job (TCGEmpire `traffic-gates.yml`, `scripts/traffic-gates.mjs`) reads each growing site's Vercel Web
  Analytics visitors, China left out (script-running bot traffic, no market there), and publishes on/off per site (no counts)
  to TCGEmpire's `traffic-gates` branch. "Consistently" = the median of the last 7 full UTC days at or above the line; once on,
  a switch stays on until the 14-day median falls under 80% of the line.
- This repo reads it once per build in `next.config` (`traffic-gate.cjs`) into `NEXT_PUBLIC_TRAFFIC_ADS` /
  `NEXT_PUBLIC_TRAFFIC_POPUPS`; `src/lib/traffic-gate.ts` gives `ADS_ON` / `POPUPS_ON` (pop-ups never without ads), falling back
  to the committed `src/lib/traffic-gate.json`. Every ad switch (strips, rails, in-content blocks, docks, banners) carries
  `&& ADS_ON`, every pop-up switch `&& POPUPS_ON` (`tests/traffic-gate.test.ts`). The gate only turns things off: a switch that
  is false stays false. Paid price rows, buy buttons and Premium are not ads here and are never gated.
- The site switches on by itself at the first build after it crosses a line. Never hand-edit the JSON to force ads on.

## 2026-12-22: Crawl audit: pages Google can read whole, and reach

Bill: "I want fully optimised for crawling", and visitors first. From a crawl of the network's sites as phone and desktop Google.

- **The menu's brand links reach the brand pages.** They were `/brands/<brand>?cat=<category>`, and robots.txt blocks every query URL, so a sitewide menu gave the brand pages nothing. They are now `/brands/<brand>#cat=<category>`: a crawler follows the plain page, and `PhoneBrowser` turns the fragment into the same filter for a visitor.
- **The seasonal pages have a way in.** /boxing-day, /january-sales and /lunar-new-year were in the sitemap with no followed link to them. The deals page links whichever is in season (`salesInSeason`), as one quiet text line. It also links /is-this-a-good-price.

## Guides high on the home page, on phones too (owner, 2026-12-20)

Bill: "blogs and guides are our biggest lever to get visitors ... I see a lot of sites putting it on the homepage." The home's
"Buying guides" section (GuideCard, real product photos) moves from near the bottom to right after "Most compared phones", before
the launches and category shelves, and shows four guides; on a phone it is a sideways row instead of the first two only.

## 2026-12-21 — IndexNow streams in small groups, not one daily batch

Bing Webmaster Tools flagged "IndexNow is in batch mode" (Moderate) for compareempire.com: one POST of ~1,100 URLs a day.
`scripts/indexnow.ts` now sends the same list (same sitemap tier, `productInIndexNow`, hubs first) in groups of 50, 90 seconds
apart, for at most 75 minutes (`INDEXNOW_GROUP`, `INDEXNOW_GAP_SEC`, `INDEXNOW_MAX_MIN`); a longer list rides the last group, a 429
stops the run. No new workflow, no extra deploy and the daily `[deploy]` gate is untouched; the gradual fetches also soften the
empty-CDN burst the 2026-11-06 entry cut. `indexNowGroups` in `lib/indexing.ts`, `tests/indexing.test.ts`.

## 2026-12-22: The phone buy bar waits until the price table has scrolled away (owner: "make it better")

After "I want all the intrusive stuff removed", the owner took our recommendation for the buy bar stuck to the bottom of phone
product pages: it no longer covers the hero or the price table. `BuyBarReveal` slides it up only once the price table has gone
above the top of the screen; hidden, it is `data-buybar="hidden"`, aria-hidden and inert. It is one line and one button (the
cheapest price, the store, its button): the paid-alternative line and any second eBay button left the bar (they stay in the hero
and the price table). `tests/buybar-reveal.test.ts`.


## 2026-12-22: No floating Feedback button (owner: "make it better")

After "I want all the intrusive stuff removed", the owner took our recommendation: the floating Feedback button is off
(`FEEDBACK_FLOAT_ON = false`), so nothing floats over the page. Feedback stays inline: the footer's "Was this page useful?" line
and the /feedback (or /contact) page.


## 2026-12-22: The price line says where, when and who checked (AI answers)

Owner, 22 Dec: "Im starting to realise how important AEO is so we need to focus". Studies of ChatGPT's own index this month
found that its free, instant answers use a page's title and about 200 characters from its heading on, and open no page at all.
Ours read "iPhone 18 Pro Max Lowest price · 256GB · 8 stores compared $2,244at digiDirect": no country, no day, no name to
credit, and the price run into the shop. Assistants open about 460 of this site's pages a day, most of them products, deals and
category pages.

- Product pages: the small line over the price is now "Lowest price in Australia on 22 December 2026 · 256GB · Compare Empire checked
  8 stores". The day is when the cheapest store was read (`storeCheckedAt`), in the country's own clock. Nothing in stock says so.
- Category pages: the count sentence gains the cheapest price, our name and the day. Deals pages open with their first card in words.
- No new line for people to read on product and category pages, and no title, heading or internal link changed (Google freeze to 25 Dec).
- Fixed on the way: picking a colour showed the option's best price beside the colour's cheapest shop. The figure is now that shop's.

Words in `src/lib/price-label.ts`, pinned by `tests/price-label.test.ts`.

## 2026-12-22: Released the same day, on the owner's yes

The owner asked for one urgent release of everything merged on 22 December ("When all pending tasks are done do an urgent deploys of all
these changes"), rather than waiting for the next scheduled build. This entry is that release; no code changes with it.

## 2026-12-22: The home and sale pages open with a price, a store and a day (AI answers)

Owner, 22 Dec: "Im starting to realise how important AEO is so we need to focus", and visitors first. A day of request counts showed
that the page AI assistants open most is the home page (48 opens a day here, about 570 over all our sites), and it began with what
the site does: no price, no day, no store, and "we" for a name. ChatGPT's free answers read the title and about 200 characters from
the heading on, and open nothing.

- Home pages: "Cheapest Apple iPhone 17 Pro (256GB) in US stores on December 21, 2026: $1,139.99 at Swiftronics. Compare Empire checks
  98 US stores every morning. Every price saved since October 24." The product is the first of the page's own "Popular" order whose
  lowest price a second store backs up: the same option, in stock, at most a fifth dearer (`firstBacked`, `lib/store-rows.ts`). A lone
  low price is the likeliest misread listing, so it never opens a page. Pre-orders, plans, eBay and Amazon rows are out. The "was it
  ever $1,499?" promise stays where the history can keep it. Phones hide the line as before (2026-11-26); it is in the HTML.
- Deals, Boxing Day, January sales and the other sale pages: the first line names the two deals people open most (`rankDeals`), of
  different products, each backed the same way, instead of the first card, which was the widest gap on the page. No deal backed: the
  first card, as before. A sale page then says its day in one sentence (`saleWhen`); what the sale is, and "check the price before you
  buy", moved under the deals (`SaleAbout`), so a phone reaches the first deal sooner.
- **A product's price is one a shopper can pay (`lowestBuyable`, `build-catalog.ts`).** The card took the lowest price of any option,
  so a sold-out 128GB could set it: 48 products today (US 12, Australia 17, UK 16, Singapore 3), such as the Pixel 10 Pro at $889.99
  in the US with nothing in stock under $999. A sold-out option counts only when every option is sold out. From the next price check.

No title, heading, description or link changed (Google freeze to 25 Dec). `tests/store-rows.test.ts`, `tests/price-label.test.ts`,
`tests/sale-seasons.test.ts`.

## 2026-12-22: Second release of the day, on the owner's yes

A second release of what merged after the first one. The owner asked for urgent release of the 22 December work ("When all pending tasks are done do an urgent deploys of all
these changes"), rather than waiting for the next scheduled build. This entry is the second release; no code changes with it.

## 2026-12-23 — Only eBay and Amazon above the stores; the other searches go under them

Owner (video of the iPhone Duo page on a phone): between the eBay and Amazon rows and the first store sat three more eBay
searches (New, Refurbished, Used), four "Search Harvey Norman / Big W / Kmart / Kogan" rows and the affiliate fine print, so a
visitor scrolled a full screen before the first real store price. "We just want eBay, Amazon at the very top", and no second eBay
link where an eBay price already shows. Reverses the 2026-12-05 "searches and big-chain links at the top too" for this site.
Now: eBay (its listing, or the search when there is none) and Amazon sit on top; the store rows follow; under them ONE "Also
search" line holds Refurbished and Used on eBay and the big chains, with the fine print. "New on eBay" is gone (the eBay row is
already eBay's new listing). Every link keeps its tag, rel and buy_click kind. On phones the priced eBay and Amazon rows show the
store row's small arrow instead of the wide button, which had squeezed "Amazon AU" into one word a line.

## 2026-12-24: Boxing Day sales take over from Christmas Eve here too

Owner, 2026-12-23: "start re theming for boxing day" and "leverage as much boxing day promotions as possible". Sixteen sister sites
changed that day and this one was missed, although it has a Boxing Day page for Australia. The shared files now match theirs
(`lib/offer-calendar.ts`, `BfModeBar.tsx`): the bar says "Boxing Day sales" from 24 to 26 December, "Boxing Week" from the 27th to the
31st, and the new year's from 1 to 7 January, each from the visitor's own midnight, linking `/boxing-day` and then `/january-sales`. The
Christmas look ends on 23 December (`CHRISTMAS_TO`). No store's sale, code or date is claimed: Amazon Australia had not confirmed its
2026 dates on 23 December. `tests/offer-calendar.test.ts`, `tests/season.test.ts`.

## 2026-12-25: One full-screen hero, scroll motion and a chip wafer

Owner, 25 Dec: the hero should be "just one massive screen, and it filled up the entire screen", with "more scroll animations" and
graphics instead of one flat colour. The home page's hero (`src/components/HomeHero.tsx`) now fills the first screen: the same headline,
first sentence, search, country picker and links, then the most wanted product of each of the five busiest categories, fanned in 3D over
a chip wafer that turns as you scroll, and the six busiest categories with today's lowest price. This replaces the 27 Nov masthead; its
picture, today's widest price gap (`HeroBoard`), moved beside "Price drops today". Categories, drops, guides, ads, partner offers, the
newsletter and every heading are unchanged. On a short laptop the row of popular products is left out of the hero, so the hand shows.

All of the look is one block at the end of `globals.css` (`show:start` to `show:end`): delete it and HomeHero's use to undo. Motion is
CSS scroll timelines only: transforms, nothing fades in or hides, no script, and all of it is off for reduced motion.

## 2026-12-25: Bronze, Silver, Gold and Diamond, and a Premium drop-down (owner)

Bill, 25 Dec 2026: "It should be bronze. Bronze is free tier. Bronze, silver, gold, and then diamond ... diamond is the LGS functionality, and it
should be quite a lot more expensive", "silver should start at our lowest price currently", "a drop-down menu of premium ... for all of our websites".

- **Plans.** Silver is what Premium was (US$4.99 a month or 39.99 a year, 5.99 / 49.99 for new subscribers from 1 January 2027); Gold US$9.99 / 79.99;
  Diamond, for stores, US$79.99 / 799.99. The shared account bills them; a member keeps what they pay for. Passes give Silver.
- **/premium** is the shared plan page (`components/plans/`, the same files on every site; `lib/plan-config.ts` is this site's own words).
- **Eleven tools** at `/premium/<tool>` (noindex): nine for Gold, two for Diamond. Everyone sees the first five rows.
- **Data: the stores' own prices only, in stock and sold outright.** Phone plans and pre-orders are left out; eBay's and Amazon's terms do not
  allow a paid tool built on their data, so their prices never reach these files (`src/lib/gold-source.ts`, `tests/gold.test.ts`). One row per
  product and size, so a 128 GB phone is never compared with a 256 GB one. `scripts/gold.ts` folds each price update into
  `data/gold/store-history.json` and writes `data/gold/gold-<MARKET>.json`. The first 62 days come from our own `store-series.json` files; a day
  on which a category was not read (under 70% of the day before) carries the day before, so a missed read is never shown as sold out. A
  member's browser reads the day's file from the default branch through the rewrite `/api/gold/<MARKET>`: no function, no database. "Check
  Premium tool files" in `refresh-prices.yml` fails once they are over four days old.
- **What Silver means here:** no pop-ups, and the same membership on every one of our sites. Price alerts stay free, so no plan sells them.
- **The header and the phone menu** carry the Premium drop-down with every tool. The cheapest price and every price row stay free. `/premium` and
  `/account` belong to no country, so the tools open on the visitor's own.

## 2026-12-25: The sitemap offers fewer, better pages with true dates (owner: "completely redesign the way we get SEO"; "make sure we redesign the other sites too")

- **Pages for shops, partners and lawyers are not offered** (contact, creators, widgets, embed, advertise, list your store, legal), nor the Black
  Friday and Cyber Monday pages outside 1 October to 7 December. They stay live, linked and allowed. One list: `lib/sitemap-rules.ts`,
  `tests/sitemap-rules.test.ts`.
- **Google is offered product pages with five or more stores, or that search already finds** (`productForGoogle`), about 430 instead of 1,450. Google
  had kept 2 of a sample of 90. Pages with three or four stores stay live, linked and open to Bing and the rest (a googlebot tag only;
  IndexNow still sends them). hreflang, brand pages and head-to-heads follow the same rule. To undo: `GOOGLE_MIN_STORES` back to 3.

## The sign-in page: a pale, drawn panel (2026-12-25)

Owner: "I hate the block on the left where it's just one solid color … it should be a lighter color … even in like dark mode". The panel beside the sign-in form is pale in both themes, with drawings (`JoinArt.tsx`: sealed boxes, cards, an alert envelope) on layered washes of colour; its palette is the `--join-*` list in the `join:start … join:end` block at the end of globals.css. Never one flat colour, never red. On a phone the form comes first and the panel after it.

## The product lists: the photo is the tile (2026-12-25)

Owner: "the other pages can be designed so it's much nicer … we got to redesign all the other pages of our websites now that we got the homepage right."

- **A product is its photo on a lit plate, with no box around it** (`PhoneCard`, `DealCard`), the plate's floor in its department's colour (`data-k`).
  Kept as they were: one badge per photo, the save heart, Compare, eBay's price line and the "Buy at <store>" button with its `c1` test and tags.
- **One bar in place of the filter box on the left** (`PhoneBrowser`): search, two price bands, In stock, All filters (a `<dialog>`), with the biggest
  brands as pills above it (categories on a brand's page). Pictures or a price list, remembered (`list/WallView.tsx`).
- **A filter changes the address with `history.replaceState`, not `router.replace`:** the router asked the server for a page it already had, and a second
  tap inside that wait lost the first. Every query key is the same, so shared links and the `gq` head script still work.
- Category, deals, brand, browse, launch, hot toy and store pages share `list/ListHead.tsx` and `list/ListCard.tsx`; category emoji are product photos.
- Words, headings, URLs, JSON-LD and links are unchanged. The look is the `wall:start … wall:end` block of globals.css.

## 2026-12-25: /premium is a member's dashboard (owner)

Owner: "for users who are already premium ... Can we design the premium dashboard a bit better? And like when they click premium, they
immediately enter the dashboard, and then within the dashboard, they have the option to like change the plan as well."

- **A member's /premium is their home** (`components/plans/MemberHome.tsx`, the same file on every site): their plan and its next date, four
  counts and a board from today's Gold file, their own watches, and every tool their plan opens. A visitor and a free member still see the plans.
- **Premium goes straight there.** In the header the word is a link for a member (hovering still opens the list of tools); the phone menu
  opens with "Premium dashboard".
- **"Change plan" opens the plans in place.** Up to Gold, over to yearly, down from Gold to Silver, and keeping a plan that is set to end all
  happen on the subscription the member already has, behind a second press that says what happens to the money. Never a second checkout.
  the shared account service's `/api/sister-premium/plan` does the step and says which steps are open; a step it does not offer is not shown.
- A Silver member sees the free top rows of the Gold tools, labelled so. Only shops' own prices and shop counts, as in the tools.

## 2026-12-25: Product, set and guide pages: the photo leads

Bill, 25 Dec: "Now we've got to focus on our other pages ... So yeah, we got to redesign all the other pages of our websites now
that we got the homepage right."

- **Product page.** The photo stands on a lit plate and the price panel has a soft blue edge instead of a black outline.
- **Lists** (brand, army, category, series and theme pages) were rebuilt earlier today.
- **Guides.** Each opens with the product photos it already used for its card and link picture; they stand as white cards on a soft gradient, under the title.
- **Unchanged:** addresses, titles, headings, structured data, price tables, paid rows and their order, ads.
- Styles are one block, `stage:start ... stage:end`, near the end of `globals.css`.

## 2026-12-26: the Premium button on a phone

Owner: "the premium button on mobile is still a bit glitchy". Tapped on every site in an iPhone browser. Rules that came out of it:

- **An open menu survives a small scroll.** It used to shut after 3px, which is a thumb resting on the screen. It shuts after 80px of page scroll, a tap outside, Escape or a second tap on the button.
- **On a phone the menu is a sheet from the header to the foot of the screen.** Its own list scrolls, never the page under it, and "See Premium plans" stays in reach above any bottom bar.
- **A star button opens the same menu;** it does not jump to the plan page. The button never sits on another control or disappears on a common phone size.
- Check it by tapping and scrolling at 360, 393 and 430px, not from a photo. `tests/premium-menu-phone.test.ts` pins the parts a test can read.

## 2026-12-26: Pasteur Pharmacy (US) added

The owner of pasteurpharmacy.com asked to be listed. A New York pharmacy on Shopify, US dollars, company name, address and phone on its terms pages,
products online since August 2025, and `robots.txt` allows its feed. Read for hair care only, the one category here it sells.
Undo: delete `scripts/scrapers/regions/us/pasteurpharmacy.ts` and its line in `src/lib/retailers-us.ts`.

## 2026-12-26: One iPhone Duo, one page

The weekly freshness check found the iPhone Duo split by store wording: Betta's "iPhone Duo Foldable Smartphone" had its own page beside the
nine-store one, and in the UK Clove's "iPhone Duo eSIM + eSIM Night Sky 256GB + 12GB RAM" made a page per colour and none called iPhone Duo.

- `parseTitle` drops "Foldable", "eSIM + eSIM" and "+ 12GB RAM" from an iPhone Duo title and reads a colour written before the storage. Run over
  all 2,453 phone titles we hold, only those five listings changed.
- The three old addresses redirect to the iPhone Duo page of their market. Enterprise Edition phones stay their own SKU.
- Not touched: other UK phones that Clove names the same way ("iPhone 16 Dual SIM Black 128GB + 8GB RAM") keep their pages for now, because
  merging them moves many addresses and needs its own redirects.

## 2026-12-28: Filters are all in view on a phone

A RiftCompare visitor on a phone could not get at the card filters ("il est plutôt difficile d'accéder aux différents filtres des cartes en
haut"). Checked on every site at 360 and 390px: the rows of pills over the lists scrolled sideways with a hidden scrollbar, so only two or three of them showed and nothing said there were more (on a mouse, some could not be reached at all). Bill asked for the fix on every site at once.

A row that does not fit now ends in a "More" button that opens all of it, wrapped (`src/components/MoreRow.tsx`); a row that fits has none.
Nothing moves on load, every link stays in the HTML, headings and addresses are unchanged. Not chosen: wrapping every row from the start,
which pushed the products down up to 400px. A new row of pills goes inside `MoreRow` (`tests/filters-in-view.test.ts`).

## 2026-12-26 · The phone header is one row, and Premium is one steady button

Owner: "Premium is still super glitchy on mobile phones and also I don't want two rows for the header. Fix pls".

- One row on a phone: the search is a button that opens the full-screen search (also what the bottom bar's Search opens), and the
  home page's hero shows its search.
- What glitched: the button was a `<button>` until the account answered, then a wider link in its place, so it moved under the finger
  and a tap in between was lost; and its panel was fixed inside a blurred header, which is the box such a child is placed in.
- `PremiumMenu` is now ONE link for everyone, the same width before and after the account answers (this browser remembers the last
  plan). For a visitor a tap opens the list; a member goes to the dashboard. A tap before the scripts arrive still leads there. The
  list hangs from `<body>` and on a phone is a sheet under the header with its own scroll. `tests/premium-menu-phone.test.ts`.

## 2026-12-27 · Boxing Day look off

The owner, 27 Dec: "boxing day is now over so the sites should now go back to default theme with smarter ad placements".

- **Look:** the Boxing Day and Boxing Week dressing ends on 26 Dec (it was set to run on to 31 Dec, then a January sales bar). The offer bar at the top is gone.
  The `/boxing-day` and January sales pages keep their addresses and plain text links: Reddit posts point at them.
- **Ads:** unchanged here; the in-page fix of the same day was for the card sites' TCGplayer block.

## 2026-12-28 · Links to our other sites stop counting for Google

The owner's card, 28 Dec: "Yes, one site per game" (YGO, SWU, Fab, Gundam cards and release-date product pages hidden from Google only;
links between our sites stop counting; all stay open, and it can be undone). Why: a dozen of our sites carry the same prices of the same
products and mostly link to each other, and Google has taken most of them out whole. That this is the cause is our best reading, not proven.

- **Links between our own sites are `nofollow`** (`/network` and the compare-prices pages). They look and work the same for people. Rift Compare's change waits for
  February (its release push). Undo: take `nofollow` off again; the tests that pin it say where.
- Nothing else here changes.

## 2026-12-28 · Premium, quieter (owner)

"i feel like premium has too much now and looks way too flashy. I want it more subtle and the same vibe as mtgstocks". Newer than, and in
place of, the gradients, medals and graphics of 25 Dec. The same change on every site.

- **Header:** plain "Premium" text with a small arrow. The menu is one column of about ten names, a line, then "See Premium plans". The other
  tools are one press away, on the plan page, the dashboard and along the top of every tool.
- **Plan page:** a headline, two lines, the billing switch and four flat cards. Only Gold has a solid button. The full comparison is folded under
  the cards, and the questions are down to four. The art, the photo fan, the ribbon, the medals and "What's inside" are gone.
- **Home page:** one tool, two real rows and two faded ones, one button. No tabs.
- **Dashboard:** a plain heading, and the tools as a list of names.
- Plans, prices, what each plan includes, checkout, and every address are unchanged. `tests/premium-quiet.test.ts` keeps the look.

## 2026-12-28: Louder ads on the sites that are not about trading cards

Owner: "For our non-TCG websites, I think we need to go hard on the ads. Go much, much harder on all of the ads ... So much more pop-ups, much more everything.
Whereas for our TCG websites, let's not do that", and the same day "we don't want to hurt the Google ranking ... Or like ChatGPT ... we probably shouldn't have a
timer on it. And they should also look much nicer". The same change is on Compare Empire, ScentCompare, BrickCompare, FigureCompare, CamCompare and WargameCompare.

- **Top shelf** (`TopShelf.tsx`, tag `top-ebay`): one eBay row under the header on every page. 112px on a phone, 90px on a computer, reserved in the server HTML, so
  the page's own heading still starts on the first screen and nothing moves.
- **"Suggested for you"** (`SuggestPanel.tsx`, tag `suggest-ebay`): products like the ones the visitor opened, else the popular ones. A tab at the side on every page; it
  opens itself on pages 2, 5, 9 and 14 of a visit, and on a computer's first page after a screen of scrolling. Minimise holds for the visit, "Don't show again" for good.
- **Where the limit is:** it never opens itself on the first page of a phone visit, because Google marks down a page that covers itself for people arriving from
  search on a phone. Most visitors see one page, so there the shelf does the work. No timer, no backdrop, never over a buy button or while typing, never Amazon
  (its terms), never for Premium members. Account, legal and contact pages have neither.
- The traffic gate (ads only from 100 visitors a day, 2026-12-19) no longer holds this site: `NOT_TCG` in `lib/traffic-gate.ts`. Back on: the in-content eBay and Amazon rows and, from 1600px, the side rails. One list of 24 eBay products feeds them all, so they do not repeat.
- The older takeover, corner deals card and phone dock stay off: the panel took their place.
- Reading it: `suggest` events (k: shown, open, minimise, close, click) and the two tags in eBay's report. No earnings are promised: these sites' audiences are small.

Off switches: `TOP_SHELF_ON` and `SUGGEST_ON` in `src/components/MoreAds.tsx`. Tests: `tests/more-ads.test.ts`.

## 2026-12-28 · Quick view: eBay's listing first (owner)

"why did they add listings at the very bottom of the quick view now? They should be at the very, very top ... the ad listings take up more of
the page on the right side ... above the price rows", with a sketch. Quick view only; product pages are unchanged.

- **Computer:** photo, name and the cheapest price on the left; on the right eBay's listing (photo, title, price), the price history, the
  rows. **Phone:** the same order in one column. With no listing the top is a slim eBay search row with no price.
- The cheapest line and the table read the same rows (`pick`), so they name the same winner. The paid rows in the table are unchanged.
- The chart is the product page's own (`checkVariant`): `/api/products` adds it only when asked for one whole product.
- New click kinds: `ebay-quickview-tile`, `ebay-quickview-search`. No new eBay call. `tests/quickview-order.test.ts`.

## Will tech get cheaper in 2027, and scroll-driven blocks in guides (2026-12-29)

Bill, 29 Dec: new-year guides on every site, "make them really cool, dynamic, like have some scroll animations". The guide uses our own
series: early November, Black Friday weekend and 28 December, 3,939 products in the US, UK and Australia. Shares only, never a typed price.

- `[[story:name]]` places a block from `src/lib/guide-stories.ts` (`src/lib/story.ts`, `src/app/story.css`): plain HTML and CSS scroll
  timelines, no script, readable without motion, still for reduced motion. The figures are dated counts, the same in every region.
- Forecasts are TrendForce's, named and linked. We make none of our own.

## 2026-12-29 · The home page shows what the site does while you scroll, and the search box can be tried with a tap (owner)

"when you scroll down, it visually like shows you like what our website does ... like the price rows and everything in a very, very like very cool
dynamic visual way", and "some suggestions in the search bar for people to click on ... it kind of auto fills it".

- `components/home/PriceStory.tsx`, right after the ads under the hero: one still stage, four steps set by the scroll (`use-moving-stage.ts`). A
  search is typed, the shops' prices arrive, they fall into order with the cheapest on top, then the price line draws. It answers "is this a shop?"
  by showing: you buy from the store, never from us.
- Every figure is real and in the shop's own currency: a product four or more independent shops have in stock today, five of them spread from the
  cheapest up (none over 1.6 times it, so the gap is not flattering), and its recorded daily prices. No eBay or Amazon price is in it. No
  such product in a market: no section.
- Only opacity and transform move (the line is revealed by a clip). Nothing is pinned under reduced motion or in a window it does not fit: the steps
  are buttons then. The scene is hidden from screen readers; the four steps and the link to all the prices are words in the HTML.
- `components/home/SearchTries.tsx`: up to four searches under the hero's box. A tap types one letter by letter, as keys would, so the box's own list
  opens. It never sends the search. On a phone the box is not focused, because the keyboard would cover the list.
- Counted as `home_moving` `story:step:N`, `story:open` and `story:try:N`. The shared files are the same on every site; `story-site.tsx` and
  `HomeStory.tsx` are each site's own. `tests/price-story.test.ts`.
- Here: the product comes from any category four shops sell it in (`rankSummaries`), its option with the most shops, outright prices only.
- The "Suggested for you" card does not open itself over the story's prices, as over a buy button (`.ps-scene` in `SuggestPanel.tsx`, the same file on the six
  non-card sites); it opens right after, and its tab stays.

## 2026-12-29 · The scroll story sits after the ads and the products (owner)

"the scroll through demo should come after and all the ads and everything should still be the main focus on the homepage"

- `HomeStory` moves from right under the hero to below the ads, the moving prices, the product rows and the guides, just above the page's closing
  text and questions. This replaces the place given in the entry above. The story itself and the searches under the search box are unchanged.
- Never put it above an ad, a price row or a product row again. `tests/home-story-place.test.ts`.

## 2026-12-29 · Amazon's API is shared out by buy clicks (owner)

Bill: "We should give the API based on the ratio of buy clicks a site gets." Every site shares one Amazon allowance per country, and
since about 8 December Amazon sizes it by what the API's links sell. The 28 days to 28 December set each site's share of about 3,300
US calls and 1,000 calls in each other country (searches in one import plus price calls in one build). Here: US 90 searches and 40 price calls, 10 and 30 elsewhere (was 100/30 everywhere).
The numbers are ceilings: an environment variable can only lower them, and prices, matching and links work as before. This replaces the
splits of 2026-11-19 and later. To change it, take fresh buy-click totals for all sites and change every site together.

## 2026-12-30 · Price charts: 1 and 7 days free, the full history is Premium (owner)

Bill: "for non-premium accounts, they can only see like a 1-day change and a 7-day change. Whereas for premium users, they get the full
price history data. So the site should default to a 7-day change", and a press on 30 days, 3 months or All should "show like, get premium now".

- Every chart opens on 7 days, for members too. 30D, 3M and All are shown with a small padlock; a press opens one quiet line in place with a
  link to `/premium?from=price_history`. It never opens by itself. A range the record cannot fill yet is not offered (3M needs more than 91
  recorded days), and a product with a week or less has nothing locked. Rules: `src/lib/history-access.ts`, `components/HistoryRanges.tsx`.
- Pages and the quick view's data are one CDN copy for everyone, so they carry only the last week and the number of recorded days. A member's
  browser asks for the rest from its own CDN-cached route. The lock is on the page, like the Gold tools: the record itself is no secret.
- **The paid ranges draw the shops' own prices only**, never eBay's or Amazon's: their terms do not let us sell their data.
- Market index charts, a member's own collection chart and guide texts are not changed.

## 2026-12-30 · The item page follows the quick view (owner)

"I want that structure for our item pages as well. Right now we have the best price on the item page. I don't like that ... We don't need to
have that there. Yeah, have the same format, please."

- Left: the photo and the name, the price alert. Right: eBay, the price history, then the price rows. A
  block with nothing in it is not drawn. A phone reads one column: product, eBay, history, alert, rows.
- The best-price box and the jump links are gone. The one-line answer under the name stays (search and AI assistants quote it), with one link
  down to the price rows.
- The listings are the quick view's own blocks and data: no new call to eBay, never a price row, a rank or "the cheapest".
- Unchanged: addresses, titles, the h1, JSON-LD, the order of the price rows.
- `tests/item-page-order.test.ts`.

## 2026-12-30 · Premium opens at once, a dashboard anyone can see, and a 7-day trial (owner)

"if I hover over it, it should have the drop down, yes, but if I click on it, it should take me to the page"; "Let's give people a 7-day trial ...
we can just say like $0 today"; "a premium dashboard that even non-premium users can see ... a really cool scroll animation"; "it just says my
watches. It doesn't have any details there."

- The header's Premium is a plain link to `/premium` for everyone. A mouse over it still shows the list; a visitor's Silver lines there open that
  feature on the dashboard, which says what it does and how to get it.
- `/premium` opens with the trial button, then every feature with its icon, then the scroll show (`components/plans/PremiumShow.tsx`): one feature
  at a time on a still stage, moved by opacity and transform (soft focus on a computer only), drawn plainly under reduced motion. Its figures are the shops' own prices.
- The trial is 7 days, card required, one per person, on Silver and Gold, given by RiftCompare's shared checkout, which also tells us when an
  account has had it. This replaces "no trials" (11 December).
- Locked controls lead straight to `/premium`. The signed-out alerts page says what alerts do, what is free and both ways in. One line about
  Premium follows a set alert (and the deals list, where there is one). No new pop-up.
- The collection is free, so it is no longer sold as a Premium feature. `tests/premium-open.test.ts`.

## 2026-12-30: A free day of Premium for coming back (owner)

Bill: "we need a better loyalty system [...] there should be like a progress bar towards like 1 day of premium, and they can claim it".

- One slim row (`components/plans/DayBar.tsx`) shows the points toward a day of Premium, today's check-in and the claim: on the home page under the
  ads, on the account page and on the Premium pages. 28 points is a day (seven check-ins in a row), one a week at most. The rules live with
  the shared account service (TCGEmpire `lib/loyalty.ts`, DECISIONS.md same date); this site only draws them and keeps no balance.
- `DayBar.tsx` and `day-bar.css` are the same file on every site with accounts; only `day-bar-adapter.ts` differs. Change all of them.
- Nothing opens by itself and nothing is checked in without a press. The page is served with the signed-out row, and every state is as tall.
  The answer is kept in the browser for an hour, so it costs at most one request an hour and only for someone signed in. A dot on the
  account link says today's check-in is waiting.
- Points are never given for pressing an eBay, Amazon or TCGplayer link: Amazon's programme bans it and eBay has not approved it.
- `tests/day-bar.test.ts`.

## 2026-12-30 · No page spotlights the best price or the store that has it (owner)

"we should not have like an area saying like just specifically spotlighting the best price, like buy from, like cheapest at this site [...] It should be like
a non-biased price row where you have all the price rows, and we still just have eBay and TCG Play at the very top [...] I think it should be like global
standard."

- Gone everywhere: a box, sticky bar, button, tile line, answer sentence, FAQ answer, share text or link picture that names one store as the cheapest.
- In their place: "From $X · N stores" and a link to the price rows. On a phone the bar at the bottom says "See all prices" and goes to the rows.
- Kept: the rows themselves with the small Best price tag, paid rows on top, lists of deals on several products, carts and basket plans, price alerts.
- The "Buy at <store>" button on every product tile (2026-12-07) is now "See all prices". The A/B `c1` had ended. Deal cards keep theirs: each is one listing.
- Search titles and snippets no longer name the cheapest store; snippets list stores A to Z.
- Expect fewer one-tap clicks to stores from the release date: the short cuts to one store are gone. It is not a fault.
- `tests/no-price-spotlight.test.ts`.

## 2026-12-30 · The Premium page has one order (owner: "the scroll organisation is messy")

Every feature was told twice before the plans, and the plans started more than six screens down on a computer. The page is now, on every site:

- The offer with the price note; "What Premium does"; the four plans; "Not ready for a plan?" (the ways in without one); "Every feature, by plan" with the
  folded comparison under it; the questions. One heading each, one gap between them.
- The scroll show keeps the list of its features in view and changes only what is inside one still card. One feature leaves before the next arrives, and each
  takes about half a screen of scroll. A screen under 620px high, no scripts or reduced motion: plain cards one under the other.
- `PremiumShow.tsx` and `show.css` are the same files on every site (OP Compare's import differs). `tests/premium-open.test.ts` pins the order.

## 2026-12-30 · Our widgets' credit line is our name, nofollow

Google counts a keyword-rich, followed link handed out inside a widget as link spam, and every snippet we gave away had one ("X price on
Compare Empire"). The line under each widget now names only Compare Empire, with `rel="nofollow"`, and so does the store badge. It still brings readers; it no
longer asks search engines for anything. Links worth having come from pages people quote, not from widgets.

## 2026-12-31 · A fast scroll speeds the home page's scroll animations up and skips none (owner)

"if I scroll relatively or moderately fast then it skips a lot of the animations which sucks - it should just speed it up but not skip them".
Measured: even a steady 500 pixels a second showed step 1 and then nothing until the scroll rested, because a passing scroll was kept from
changing anything (2026-12-29) and then went straight to the last. That rule is gone.

- `components/home/use-moving-stage.ts` (the same file on every site): the steps follow the scroll one after another, up or down, none left out.
  When the scroll is quicker than they are, every animation on the stage runs quicker (its playback rate, at most 6 times, no step under 240 ms)
  and is back at its calm pace once it has caught up. A tap still goes straight there; reduced motion is unchanged.
- The stage stands still a little longer (56% of a screen for a step of the story, was 42; 44% for a board of moving prices where there is one,
  was 38), so that a quick scroll has room for all of them.
- The story's search results had been there before the search was typed (the CSS variable they wait for was out of their reach). They now arrive as
  it is typed, and the typing is a fifth quicker.
- Checked at 500 to 5,000 pixels a second, with thumb flicks on a slowed phone and with a wheel: every step shows up to about 1,500 a second and
  on repeated flicks. A single sweep of three or more screens a second can carry the stage off the screen before its last step.
  `tests/price-story.test.ts`.

## 2027-01-01: a Galaxy S27 guide, seven weeks before the reported launch (owner)

Owner: "every time a new set comes out, we can create guides and blog posts that can give us a lot more like traffic ... can we fix the other ones".
Our version of a new set is a phone launch, and our launch pages came late: the iPhone pages had 4 Google clicks from 996 views, the Galaxy pages none
from 2,044. `/guides/samsung-galaxy-s27-release-date` answers the question people ask before a launch (when, what changes, wait or buy now) with
live S26 prices. Every S27 fact in it is a labelled rumour with its reporter linked; the day Samsung announces, rewrite it from Samsung's own page and
add the launch to `src/content/launches.ts`. For the next launch: the same page about eight weeks ahead, one per launch, not one per model.

## 2027-01-01: The region row is on the phone home page (owner)

Owner: "On mobile phone we should include the region switcher on the home page to pick a region".

- It replaces the phone rule that hid the row (26 November and 21 December, to cut clutter above the products): one line under the
  search, flag and code, every region in view, no second row and no sideways scroll.
- `globals.css` `region-strip` is the same block on every site; the header keeps its own region menu. Nothing changes at 640px and up.
  `tests/phone-region-row.test.ts`.

## 2027-01-01: 20% off the first year of Premium until 10 January (owner)

Owner: "lets give a new year discount for premium".

- 20% off the first 12 months of a new Silver or Gold plan, monthly or yearly, after the free trial. Silver US$4.79 a month or US$39.99 a
  year, Gold US$7.99 or US$63.99, then the normal price. Not Diamond, not passes, not a member's change of plan.
- It ends at midnight US Pacific after 10 January 2027 and switches itself off (`lib/premium-sale.ts`, the same file on every site). Pages
  are stored for hours, so the browser reads the clock (`components/plans/sale.tsx`).
- Why 20%: it brings back last year's yearly price without going under what members who joined before 1 January pay.
- RiftCompare's checkout takes it off for this site, so this must not go live before RiftCompare's. `tests/premium-sale.test.ts`.

## 2027-01-01: Silver's next price rise is 1 March 2027, and product pages say what Premium does (owner)

Owner: "lets get more people to pay for premium. Also the prices should have increased by now. Can we schedule the next price increase for
March 2027 please?" He set the month; the figures and the day are ours, and the 1 January rise (to US$5.99 / 49.99) did happen on time.

- From 1 March 2027, 00:00 Sydney, a NEW Silver member pays US$6.99 a month or US$59.99 a year, and a Month Pass is US$7.99 (it must cost more
  than a month of the plan). Gold, Diamond and the other passes stay. Nobody already paying is re-priced.
- It happens by the clock, with no release that day: `lib/plans.ts` (the same file on every site). RiftCompare's checkout charges for this site by the same clock.
- The note about it shows from 1 to 28 February only. Two months of "going up soon" is noise, and January already has the New Year offer.
- Why so few paid: the plan page sells, but hardly anyone saw it (RiftCompare 42, MTG Compare 33, DexCompare 28 visitors in two weeks). Most
  visitors only see a product page, so one quiet line sits under its price rows (`PremiumLine at="item"`). Never above a price, no pop-up, gone
  for a member.
- `premium_press` in Vercel counts a press on any Premium link, with where it was. Google's count misses visitors who refuse its cookies.
- Read two weeks after it goes live: presses, visits to /premium, checkouts. No presses on the line, and it goes. `tests/premium-item-line.test.ts`.

## 2027-01-01: The March rise is 30%, and it is said now with what waiting costs (owner)

Owner: "we should make this price rise quite significant as well. We should make it like a 30% price rise. ... it's called cost of delay. So people are
more incentivized to pay for something now if there is a cost for the delay", and "maybe we should say like, we'll be increasing the price every 3 months,
every quarter". This replaces the figures and the February start in the entry above.

- From 1 March 2027, 00:00 Sydney, a NEW Silver member pays US$7.79 a month or US$64.99 a year (30% more on both), and a Month Pass is US$8.99 (it must
  cost more than a month of the plan). Gold, Diamond and the other passes stay. Nobody already paying is re-priced.
- The note on the plan page shows from now until that day: today's price, the March price and day, and what waiting costs over a year (US$21.60 on the
  monthly plan). One quiet line, no countdown, no pop-up. Its figures are worked out from the prices (`RISE_HEADLINE`, `RISE_LINE`).
- It says the price for new members goes up every three months. That must stay true: the next rises are due 1 June, 1 September and 1 December 2027, and each
  is set before the one ahead of it happens. If a rise is ever skipped, take the sentence out the same day.

## 2027-01-02: The free day leads to a plan, and a padlock is one press from the free trial

Bill, 2 Jan 2027: "I like the retention idea ... check in to get like a day of premium. But we also want to try to get more people to pay for
premium because that's our stable source of income ... do everything in our power to, you know, get people to pay for premium."

- **A free day that ends somewhere.** While an earned day or a pass is on, the check-in row names its end and, once today's check-in is done,
  offers "Keep it" with the price after the free days, straight to checkout. When it is over one quiet link stays until the next one opens. The
  member's own Premium page has the same button at its top. Checkout already took these members, with the trial; no page had told them.
- **One press from a padlock.** The offer under a locked chart range starts the free trial itself (`plans/trial-start.tsx`), with "See plans"
  beside it. It used to open /premium, where the same button waited. An account that has had its free days is no longer told "7 days free" there.
- **Nothing more is given away.** The day still takes 28 points, one a week, never for a member on a plan. No pop-up, no email. Presses are
  counted as `nudge:free-day` and `gate:price-history`. `tests/keep-the-day.test.ts`.

## 2027-01-02: eBay and Amazon always open the price rows; one "View deal" button

Bill, 2 January 2027: "EVEN IF THERE ISNT A PRICE - THE TOP THREE ROWS SHOULD BE 1. TCGPLAYER, 2. EBAY, 3. AMAZON - AND IF THERE IS NO PRICE JUST MAKE THE BUTTON SAY
"CHECK ON XXX"", "ALL OTHER VIEW DEALS SHOULD BE GREY - BUT THE EBAY AND TCG PLAYER AND AMAZON ONES ARE GREEN", on all our sites. TCGplayer does not sell what this
site compares, so here it is eBay, then Amazon.

- Both rows are always drawn, each a tagged link; with no price the button says where it goes and no number is made up.
- On a phone every row had only a small arrow; the button now sits under the price there, so the colour shows on phones too.
- One button, two colours, same words: `lib/buy-button.ts`, pinned by `tests/three-rows.test.ts`. Green is no claim of being cheapest: the small tags still say that.

## 2027-01-02: small region switches where prices are read

Bill: "there should be some more small areas that helps the users switch regions in our websites". The header and the home page had the switch; someone who
landed on a list, an item or a quick view had to scroll back up for it. `src/components/RegionLine.tsx` is one line, a flag and the region's name with the browser's own
menu behind it, and it now stands on lists, by the price rows, in the quick view and in the footer wherever one was missing. It is 8 files here.

- The choices are the site's own `REGION_IDS`: a region added or closed changes every switch with no edit.
- It uses the header's own way of switching, so the pick is remembered and the page reprices or moves to the same page in that region.
- Never a pop-up, a banner or a heading, and no price is converted. 32px to the eye, 44px to a finger.

## 2027-01-02: Visitor counting starts when a person does something

Bill: "whats going on today? This is a huge issue can we fix please? I cant sustain this amount of cost"; "make sure you fix the other sites too". On 1 January a fleet of
robots running real Chrome opened some 200,000 TCG Prices card pages; each fired paid Vercel Web Analytics events, US$25 in a day. Of its sampled visits 73,000
loaded a page and 177 ever moved a mouse, scrolled, tapped or typed.

- `components/HumanAnalytics.tsx` and `lib/human-visit.ts` (the same files on every site) load Vercel's script only at the first real tap, key, scroll or mouse
  move. What came before (the page view, its source, test exposures) is held and sent then. A tab sends at most 300 events.
- Nobody is blocked and no link, tag, price or page waits for it. A person who leaves without touching anything is no longer counted, so visitor numbers step down
  on the day this goes live; buy clicks do not. Compare rates across that day with care.
- `tests/human-analytics.test.ts` fails a bare `<Analytics>`.

## 2027-01-02: the visitor counting fix went out at once

Owner, 2027-01-02: "make urgent releases just in case our other sites get flooded tomorrow". So the change that makes visitor counting
wait for a real person was released out of turn, with `[owner-now] [urgent] [deploy]`, instead of riding the next price release. That yes
covered this one release only.

## 2027-01-02: Vercel counts buy clicks only

Owner: "I only care about the buy-click events really. So can we remove all of the useless analytics across all of our websites so that it's only the
buy-click events that are showing through Versal analytics?" Vercel bills every page view and event, and buy clicks were under 2% of them.

- `lib/human-visit.ts` `KEEP_EVENTS` (`buy_click`, and `buy_product`, the same click with its product named) is the whole list. `guardCalls` stands in front
  of Vercel's `window.va`, so every other `track()` call is dropped in the browser and costs nothing; the calls themselves were left in the code.
  `COUNT_PAGE_VIEWS` is false: page views and visitors are no longer counted. Turning it on counts people who did something again.
- A server-side `track()` would skip that gate, so there is none (`tests/human-analytics.test.ts`).
- What stops: visitor and page view numbers, A/B test results (they need the "seen" event), visit steps, page speed, AI referrals, search words, ad views.

## 2027-01-02: Premium leads with the price lock

Owner: "Please make it clear that the prices are locked in for premium and it wont go up if you pay today when the prices go up"; "this is a big
selling point". The promise was the last clause of a small grey note.

- Under the plan page's main button there is now one plain box (`components/plans/PriceLock.tsx`): the lock first, then the March rise and what
  waiting costs. Each paid plan says its own price is locked in, and so do the padlock offers.
- It always names the normal price, never the New Year one: that 20% lasts a year, then the joined-at price applies.
- What is true in the billing: a running plan stays on the price it was bought at, monthly or yearly. Changing plan or billing, or cancelling and
  joining again, takes that day's price, and a pass is paid once and locks nothing. The page says so under "Will my price go up?".
- So never move a member's running plan to a dearer price: the page promises it. The dated box goes by the clock on 1 March 2027; the lock stays.
- `tests/price-lock.test.ts`.

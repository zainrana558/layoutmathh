# LayoutMath publishing plan — one guide every two days

Local branch `adsense-indexing-fixes` is structured so publishing can be
staggered. Nothing here is deployed until Zain pushes/deploys.

## Release order

- **Day 0** — deploy the fixes + methodology: commits up to and including
  "fix(seo): contextual internal linking…" (phase 1 fixes, methodology and
  validation, linking/performance/CI, guide-template CSS) plus the baluster FAQ formula fix commit at the branch tip (cherry-pick it into Day 0; it corrects a live calculator page, not a guide). Resubmit
  `sitemap.xml` in Google Search Console and Bing Webmaster Tools, request
  indexing for `/methodology/` and the top calculators, enable Cloudflare
  Crawler Hints (IndexNow).
- **Day 2** — How much mulch do I need?
- **Day 4** — How many deck boards do I need?
- **Day 6** — Reading a tape measure (fractions, decimals, millimeters)
- **Day 8** — Roof pitch conversion chart
- **Day 10** — Stair stringer layout
- **Day 12** — Gravel cubic yards to tons
- **Day 14** — How many bags of concrete do I need?
- **Day 16** — Baluster spacing layout

Order rationale: mulch and deck first (Zain's call; both had proven October
impressions), then tape-measure fractions (supports the feet-and-inches
calculator, 61% of October impressions), roof pitch (462 impressions), stair
stringer (301), gravel (242), concrete, baluster (127).

## How each guide release works

Each guide is exactly one commit on this branch, containing the guide page
(unique template), its `/guides/` index row + ItemList entry, `sitemap.xml`
URL, `llms.txt` line, HTML site-map entry, `feed.xml` entry, any CSV data
file, and the internal links that point to it from calculators/sibling
guides. To release one guide: cherry-pick (or merge up to) that guide's
commit, then:

1. **Set the dates to the actual release date** — never backdate. In the
   guide file update `datePublished`/`dateModified` in the Article JSON-LD
   and the "Updated …" byline; in `sitemap.xml` set that URL's `lastmod`
   (and the `/guides/` lastmod) to the release date; in `feed.xml` set the
   entry `<published>`/`<updated>` and the feed `<updated>`.
2. Deploy (Cloudflare Pages, `site/` folder).
3. Google Search Console: URL Inspection → Request indexing for the guide
   URL. Resubmit `sitemap.xml` only if it errors; otherwise Google picks
   up the new lastmod on its own crawl.
4. IndexNow: ping the guide URL (or rely on Cloudflare Crawler Hints).
   Bing Webmaster Tools: check the URL appears after the ping.
5. Verify live: guide loads, internal links from its calculator resolve,
   feed validates, no other guide leaked early (check `/guides/` count).

Guide dates currently in the files (22 December 2026) are the writing date,
not a publish date — step 1 above is mandatory at release time.

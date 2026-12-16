# LayoutMath rewrite, version 4, 16 December 2026

Deploy the `site` folder as before (Cloudflare Pages). Nothing has been deployed. This replaces the version 3 zip; everything from version 3 is still in it.

## What version 4 adds: a competitor gap check

I compared our calculators with pages that rank for the same jobs: Calculator Soup (mulch), Inch Calculator (gravel and roofing), Omni Calculator (stairs), roofslopecalculator.com (roof pitch) and vibecalc (balusters), plus the competitor strategy PDF in your Drive folder. I listed what each offers a user (inputs, units, outputs, tables, worked examples, questions answered) and checked it against version 3. No competitor text, table or layout was copied; every new line is written fresh, and every rule or figure that is not plain arithmetic is linked in the page's Sources box.

### Gaps filled

| Page | Gap found | What was added | Source |
|---|---|---|---|
| Feet and inches | Competitors and your keyword file both point at "how to read a tape measure" (6,600 searches) and our page did not explain it | "How to read a tape measure" section: mark lengths, a worked reading, why the hook slides, the 16 in stud marks, the 19.2 in diamonds and the span warning that goes with them, the metric edge; new question on the black diamonds | Home Depot how-to, NSCC open textbook Essential Trade Skills: Numeracy (CC BY 4.0), Fine Homebuilding |
| Roof pitch | roofslopecalculator.com answers the common pitch questions; our page had no questions at all | Five questions: 4/12 in degrees, what pitch 30° is, lowest pitch for asphalt shingles, when a roof counts as steep, what a pitch multiplier is (also added to the page's FAQ markup) | IRC R905; OSHA 29 CFR 1926.500 (low-slope is 4 in 12 or flatter, steep is steeper) |
| Roofing (roof area) | Inch Calculator tells readers to order drip edge and edge pieces by the foot but gives no numbers; we only listed them | "The rest of the order, by the foot" table for the starting house: starter strip 84 ft, drip edge 155.6 ft, ridge cap 42 ft, plus the hip roof version (10 ft ridge, four 24 ft hips) and the hip length formula; new question "Does it work for a hip roof?" | Arithmetic from the page's own example |
| Stair | Omni answers "how many stairs for 8 feet" and stair angle; we did not | Two questions: 8 ft rise gives 13 risers of about 7⅜ in, 12 treads, 10 ft run, about 36°; steepest IRC stair is about 37.8° | IRC R311.7 (already cited) |
| Mulch | Calculator Soup covers topping up an existing bed; we did not | Question "How much mulch do I add to an old bed?": measure what is left, keep 2 to 4 in settled, never past 4 in, enter only the difference | Virginia Cooperative Extension (already cited, rechecked) |
| Concrete | Post holes are one of the most common bag questions and our round-column setting fills the whole hole | "Bags for one fence or deck post hole" table: 4×4 and 6×6 posts in 10 and 12 in holes at 24 to 42 in deep, with the post's own volume taken out, in 80 lb and 50 lb bags | Quikrete bag yields (already cited); arithmetic |

### Already covered in version 3 (no change needed)
- Mulch bag coverage at several depths, the 324 shortcut, ring around a tree.
- Gravel coverage per yard and per ton, three weights side by side, tons or yards.
- Baluster count for 3 to 10 ft openings, stair spacing rule, on center versus gap.
- Squaring diagonals for ten common sizes, what to do when diagonals differ, 3-4-5 multiples.
- Stair stringer length, headroom, landings, the 2R + G comfort check in the calculator.
- Metric toggle, Job Sheet, copy, print and a worked example on every calculator.

### Seen on competitors but left out, and why
- **Sand, topsoil and riprap on the gravel calculator (Inch Calculator):** a different job with different weights; adding it would thin the page. A separate page could be a later idea.
- **Gravel type and size chart (pea gravel, #57, crusher run):** sizes differ by state specification and supplier, and I did not find one clean public source to cite. The calculator's presets already cover the weights.
- **Walkability and snow shedding columns on the pitch chart:** these are judgment calls, not rules, and safety-related; I kept to the OSHA definition instead.
- **Comfort rules like "rule of 27" for stairs:** no source I could cite; the calculator's own 2R + G check stays.
- **UK 100 mm baluster rule:** I did not verify the current UK wording, so I left it out rather than guess.
- **Very long pages (2,000 to 4,800 words) and dense keyword-stuffed openings, which the strategy PDF suggests copying:** Google's helpful content guidance rewards answers, not length, and padding is the low-value signal AdSense flagged. Pages grew only where a real question was missing.
- **Embed widgets, "cite this calculator" buttons and app downloads:** not something a reader needs to finish the job.
- **A "Related calculators" block everywhere:** pages already link the calculators that come before and after them in the text.

## Things only you can do
1. **EU, UK and Swiss consent:** in AdSense, go to Privacy & messaging and turn on Google's own consent message (a Google-certified CMP). Google requires one to show personalised ads to visitors there. Your privacy page already has the disclosures AdSense asks for.
2. After you deploy: in Search Console, submit sitemap.xml again and use URL Inspection to request indexing for the 17 pages. Leave "validate fix" until the new pages are live.
3. In Bing Webmaster Tools, submit the sitemap too; turning on Cloudflare's Crawler Hints sends IndexNow pings for changed pages.
4. Rewrite the About section in your own words (see the placeholder).
5. Wait about 4 to 8 weeks, until most pages show as indexed, before you apply to AdSense again.

## Placeholders for you (HTML comments, invisible to visitors)
Search the files for `LM-TODO`. Add a real photo or example where one fits, or delete the comment. Do not fill them with anything that is not yours.
- about/index.html: LM-TODO-TEXT: This section holds only what Zain has said so far: web developer, student, GitHub zainrana558. Rewrite it in your own words, and add why you built LayoutMath and what you have used it for, only if it is real.
- editorial-policy/index.html: LM-TODO-TEXT: The second bullet says Zain reads and edits every page before it goes live. Keep it only if that is true; otherwise change it to describe what you actually do.
- guides/deck-joist-spacing/index.html: LM-TODO-PHOTO: A photo of your own joist layout marks on a ledger or rim board, if you have one.
- guides/deck-railing-post-spacing/index.html: LM-TODO-PHOTO: A photo of your own railing or stair balusters with a spacer block in a gap.
- guides/how-to-build-deck-stairs/index.html: LM-TODO-PHOTO: Photo of the first stringer laid out on the board before cutting, with the gauges on the square.
- guides/how-to-build-deck-stairs/index.html: LM-TODO-PHOTO: A photo or sketch of a turning stair you built, if you have one.
- guides/how-to-cut-rafters/index.html: LM-TODO-PHOTO: Photo of a marked birdsmouth on your pattern rafter.
- guides/roof-pitches/index.html: LM-TODO-PHOTO: A photo of a pitch reading taken in an attic with a level and tape, if you have one.
- guides/squaring-a-foundation/index.html: LM-TODO-PHOTO: Photo of the two diagonal tapes being read at the string crossing.
- tools/baluster-calculator/index.html: LM-TODO-PHOTO: A photo of a finished railing section, ideally with a 4 in block or gauge held in a gap, if you have one of your own.
- tools/concrete-calculator/index.html: LM-TODO-PHOTO: A real pour you did: slab size, what the calculator said and what you ordered. Only if it is your own.
- tools/deck-calculator/index.html: LM-TODO-PHOTO: A photo or short description of a deck you built or measured with this calculator: size, boards used and what you actually bought. Only add it if it is real.
- tools/gravel-calculator/index.html: LM-TODO-PHOTO: A photo of your own gravel path, driveway or base, or a delivery ticket showing what you ordered against what the calculator said. Only if it is yours.
- tools/mulch-calculator/index.html: LM-TODO-PHOTO: A photo of a bed or tree ring you mulched, with the size you measured and the bags or yards you used. Only if it is yours.
- tools/rafter-calculator/index.html: LM-TODO-PHOTO: A photo of a pattern rafter you cut, with the ridge plumb cut and the birdsmouth visible. Put it after step 5.
- tools/roof-area-calculator/index.html: LM-TODO-PHOTO: Your own example if you have one: a real roof you measured, the squares the calculator gave, and what the supplier delivered.
- tools/roof-pitch-calculator/index.html: LM-TODO-PHOTO: A photo of you measuring pitch with a level and tape, if you have one.
- tools/squaring-calculator/index.html: LM-TODO-PHOTO: A photo of string lines or a deck frame being checked with two tapes on the diagonals, if you have one.
- tools/stair-calculator/index.html: LM-TODO-PHOTO: A photo of your own stringer marked out with a framing square, with the riser and tread marks visible. Put it after step 4.

## Before and after you deploy
- Read each page. Your name is on it, and the Editorial policy says Zain reads and edits every page.
- Rewrite the About section in your own words.
- In Google Search Console: resubmit sitemap.xml, request indexing for the home page and the top calculators, and check that the site is included in Search generative AI features (Google lists this as a requirement for showing in AI Overviews and AI Mode).
- In Bing Webmaster Tools: submit sitemap.xml. The site already has an IndexNow key file; turning on Crawler Hints in Cloudflare sends IndexNow pings when pages change.
- Page speed: the AdSense script still loads in the head of every page and was the main cause of the slow mobile first paint in the earlier audit. I left it as it is because AdSense review needs it.

## Version 3 notes
The full version 3 change list (sources table, keyword changes, technical fixes) is in the version 3 zip next to this one.

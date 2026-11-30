# Columbus Heights — columbusheights.estate

Independent lot map and registry check for Columbus Heights, an owner-built, off-grid
community in the hills above Costa Rica's central Pacific coast (Quebrada Amarilla, Jacó).
Static site, six pages, no build step, deployed to GitHub Pages from `main`. The site
serves two audiences through one door — prospective buyers and existing lot owners —
and sells nothing directly: every service is a request answered personally.

---

## Strategic decisions (don't re-litigate without good reason)

**Positioning.** An independent map and registry check of Columbus Heights lots,
made by people who live here. For buyers who have heard stories about problem
lots and want facts; for owners who want to know what their lot is worth.
Not a digital service, not a listings board, not the HOA.

**Entry point: the map.** The home page tells one story — rumours speak about
the whole community, documents speak about specific lots — and the clickable lot
map is its centrepiece. Every lot shows, without registration: the colour of the
check on a given date (four colours), a price range from five
comparable closed sales, area, plano number, relief, cover. Three tiers:
1. Map — free, no registration.
2. Registration — email, name, explicit consent to be contacted, optional
   "I own lot(s) #…". Unlocks the five comparable sales (without lot numbers)
   and the methodology.
3. Service request — lot report ($250 for one lot, each further lot in the same
   order $50, at most five per order: five for $450), orientation call ($50),
   visit (half day / full day), guesthouse stay, a seller's contact in the card. A request
   creates a record and an email to Denis; he answers personally.

**Two audiences, one door.** Newcomers and lot owners both enter through the
map. Owners go "value my lot" → register → request a listing or a report.
Newcomers go map → register → call → visit → report → deal with their own
lawyer. Every step is optional; no pressure.

**The buyer ladder (section "How it works").** Map → registration → 15-minute
orientation call ($50, credited toward later services) → visit (half or full
day, optional guesthouse) → lot report before making an offer → deal with the
buyer's lawyer; we accompany and introduce neighbours.

**No payments on the site.** Nothing is purchasable on the page. Prices are
guides ("from $…"). Payment (SINPE, transfer, cash, PayPal) is agreed personally
after a request. No payment provider, no webhooks, no report-file storage.
Revisit a CR gateway (Onvopay / Tilopay) only when requests exceed a few per
month. Gumroad and Cal.com are no longer on the site.

**Registry data rules (hard).**
- Four colours, names from the `legend` block of `map_public.json`
  (EN/ES/RU): green "No findings", yellow "Findings", orange "Significant
  findings", red "Transfers blocked" (inmovilización only). Every outline on the
  map is a registry parcel; numbers that never became parcels (18–24, 29, 51,
  52, 55) are not drawn. Number 62 is not a lot on the site: its ground is the
  main entrance lane and its polygon is part of the entrance (common land), as
  the data's own note says. No record, status, card, number or any other
  information about it anywhere on the site or in this repository. The colour weighs the National Registry
  and the Garabito municipal tax portal. Green = nothing found in the sources
  checked, nothing else. Yellow and orange group several kinds of findings; the
  specific reason for a lot is never named publicly, only in the lot report.
- Every lot card shows its own `checked_on` plus: "Data as of <date>. Records
  may have changed. An up-to-date check of this lot is part of the paid
  report." Never call the map a "demo"; it is a snapshot on a date.
- Never publish owner names, ID numbers, company names, debt amounts, court
  case numbers, or lot numbers inside the comparable-sales list. Never describe
  how the transfers of a lot with a note took place. Never use "disputed",
  "fraud", "stolen", "suspicious", "safe", "clean" — nor "scam", except in the
  one FAQ question that quotes a visitor (`faq.scam.q`, queue 2).
- Company-owned lot: "registered owner is a company; a company check is part of
  the report."
- Declared deed prices can be understated; small samples — show n next to every
  figure. "Registry check, not legal advice; hire a Costa Rican lawyer."
- Tone: "no findings", "registry note", "court proceedings are under way",
  "matches on key points lots carrying such a note" — never a conclusion about
  what that means. First what is good, then what needs attention.

**The lot report.** $250 for one lot, each further lot in the same order $50,
at most five per order (five for $450); the request form takes up to five lot
numbers. Contents: price range explained, our drawing of the boundaries,
satellite series by year, registry history in one table, every finding with
instructions on where to open the primary source, particulars of the lot, the
seller's sign if there is one, what to re-check on the day of signing. No names,
no document numbers of persons, no debt amounts, no copies of deeds. Relief in
the report is described only as "refined by our own measurements on the
ground"; the way it is measured is never named — not "walk", "GPS", "phone",
"drone", "from the road" — in any language. All prices live in `window.PRICES`
(`js/site.js`) and in `<span data-p="…">` in the markup and dictionaries.

**The for-sale layer (decision of 2026-11-30).** A lot with `for_sale.seen_on` in
`map_public.json` keeps its colour, gets a dark border and a white placard on a
stem at an interior point: 7 px on the overview, 18 px at zoom 16, the words
"For sale / En venta / Продаётся" from zoom 17. The other lots are NOT muted
(muting read as extra statuses). No dollar sign, coin or emoji. It is a fact of
observation ("a sign stands on the lot, seen on <date>"), free for every such
lot, independent of the colour and of any payment. What the sign says never
enters the public file. Without any `for_sale` in the data the map looks as
before. Local layout check: `http://localhost:8000/?sale=47,101` (ignored on
the live site; `&mute=1` and `&mark=ring` show the rejected variants).

**Disclosure ("How we earn", decision of 2026-11-30).** Denis owns lots 47 and
123, both green by the same rule as every lot. Buyers pay for calls, visits and
reports. Sellers and agents pay one fixed, published fee for their contact in
the lot card (`PRICES.contactMonth`, $20 a month as a guide until approved).
Nothing from a sale: no commission, no part in negotiations or the deal, no
role labels, no "verified listing" line.

**Seller's contact rule.** The for-sale mark is free for every lot with a sign.
A contact appears only with the written consent of its owner, entered by the
Cowork session into `for_sale.contact` {role owner|agent, name, phone,
listed_until}, never by hand in the repository; hidden once `listed_until` has
passed. Available for a lot of any colour; the colour never depends on payment
and changes on the map the same day it changes in the data. Without a paid
contact the card says "The seller's contact is in the lot report."

**No public contact back-channels.** Public ways in: the map, registration,
the request form. No phone, no WhatsApp, no mailto on any page. Operator
contacts live in replies, never on the site. The single exception is a seller's
paid contact above, which comes from the data, not from the markup.

**Honest framing stays.** No developer, volunteer HOA, owner-built community.
"No grid electricity" — update only after ICE actually reconnects (works under
way as of Nov 2026). Footer on every page: "Not affiliated with the Columbus
Heights HOA."

**Public repository rules.** Only `map_public.json`, `stats_public.json`,
`lots_public.json`, `lots_geometry_public.geojson` may be committed. Never: HANDOFF.md, `*_internal*.json`,
owner tables, anything from the HOA folder, raw registry extracts, `.env`.

**Platform.** Stage 0: static files on GitHub Pages, forms via Tally.
Stage 1: Cloudflare (static assets + Workers + D1), magic-link login, gated
comparable sales, request table, owner claims, listings with role label,
privacy policy and deletion on request. Languages: EN / ES / RU.

**Out of scope (first version).** Payments, neighbours' section, owners'
directory, agents' catalogue, house sales, time-to-sell forecast, lot-care
packages.

**Archive — the 2026-05 model.** Single entry via a $50 orientation call paid on
Gumroad, scheduled on Cal.com via the receipt email; three follow-on Gumroad
products with a $50 coupon. Abandoned attempts: Gumroad/Lemon Squeezy in-page
iframe modal (commit `ca9d2da`), Cal.com native payments (PayPal/HitPay/Stripe
blocked for a CR merchant), Stripe Atlas / UAE entity (deferred). Kept here so
nobody retries them by accident.

---

## Architecture (pages and files)

```
index.html          first screen (intro), the rumours (#story), four numbers (#counts), map +
                    lot card (#map-section), how we check (#sources), the lot report (#report),
                    How it works (#how), For owners (#owners), come and see (#visit), FAQ (#faq)
how-we-count.html   methodology and its limits
how-we-earn.html    disclosure: our lots 47 and 123, what we are paid for, nothing from a sale
market.html         statistics from data/stats_public.json (js/market.js)
request.html        service request (Tally), prefilled from ?lot=N&service=…
disagree.html       "disagree with the estimate" (Tally), prefilled from ?lot=N
css/site.css        shared styles: tokens, nav, intro band, map + card, steps, owners, FAQ,
                    footer, prose pages, charts, forms
js/map.js           Leaflet 1.9.4 + OSM tiles; joins data/lots_geometry_public.geojson (outlines, lot id)
                    with data/map_public.json; legend names/texts from its `legend` block,
                    the rest keyed; four counts for the home page; for-sale layer; deep link #lot=N
js/i18n.js          EN lives in the markup; ES/RU come from i18n/*.json via data-i18n (text)
                    and data-i18n-html (markup); ?lang=xx, localStorage; fires 'langchange'
js/site.js          reveal on scroll, FAQ accordion, active nav link, window.PRICES + [data-p] fill
js/market.js        inline-SVG charts + tables; purchases per year shown from 2019
i18n/es.json, i18n/ru.json   every key (JS-built strings have EN defaults inside the JS)
data/lots_geometry_public.geojson   cadastral outlines (SIRI), 213 polygons: 211 lots + two
                    entrance polygons; properties {lot: string ("47", "53A", "63-64",
                    "entrance-main", "entrance-gate"), kind: lot|common, source: cadastre|approx,
                    note}. Lot 41 is `approx`
                    (its polygon is the 1.6 ha unassigned area around it; use area_m2 from the data)
data/map_public.json  211 lots; lot is a number except "53A" and "63-64" (join by String(lot));
                    per lot: status (green/yellow/orange/red), status_text (EN, not used by the
                    site), checked_on, area_m2, plano, finca, relief, cover, borders_river,
                    owner_is_company, price_range_usd or price_range_note, optional origin_note,
                    registered_since, for_sale {seen_on, contact?}; top level: data_as_of, notes,
                    legend {green,yellow,orange,red: en/es/ru names, text_* long texts, full_* for orange}
data/stats_public.json, data/lots_public.json   public snapshot files
images/             hero, day, place, house, solar, garden, kitchen (see pipeline note below)
```

Nav and footer are copied into every page — change all six files together.

**Lot card rules (js/map.js).** The lot id is a string everywhere (`#lot=63-64`,
`request.html?lot=53A`). Status key = `status` from map_public.json; no special or grey
states, no per-lot overrides. The status line: green = the legend's long text; yellow = name
+ "Details in the lot report"; orange = `full_*` + the same suffix; red = name.
Yellow/orange/red get a `<details>` "What this colour means" with the legend's long text.
`origin_note` (53A, 63-64) is one line under the area, keyed `origin.<id>` with the data's EN
text as fallback. A lot with `price_range_note` (17, 63-64) shows the keyed translation of
that note instead of a range. Lot 41 (`source: approx`) has a dashed border and the line
"Approximate outline…" under the status. The entrance (`kind: common`, two polygons) is drawn
as one neutral shape without a line between its polygons, without status, number or click, with
the single word "Entrance / Entrada / Въезд" (`map.entrance`) from zoom 16, and is not counted. Every card shows `checked_on` and the
freshness line directly under the status, then the for-sale line if any. Company-owned lots
get the company line. Three quiet links: method, talk to us (request?service=call), order a
lot report (request?service=report). Legend items with a long text are buttons that open it
under the legend; the four counts and the "{n} lots as of {date}" title are computed from
the data (211 = green + yellow + orange + red).

**Image pipeline.** Python PIL with `ImageOps.exif_transpose`, `thumbnail()` to a max box,
JPEG quality 55–75, progressive. Wrappers use `overflow:hidden` + `object-fit:cover`.

---

## Live integrations

- **Tally** — two forms: service request (`request.html`) and "disagree with the estimate"
  (`disagree.html`). Both pages currently embed the OLD questionnaire `aQ2b8W` as a
  placeholder; replace the IDs once the new forms exist. Hidden fields `lot` and `service`
  must be created in the Tally editor; the official `embed.js` forwards the page's query
  parameters into them, and the page also appends them to `data-tally-src`. The required
  consent checkbox lives inside Tally.
- **OpenStreetMap** tiles via Leaflet 1.9.4 (unpkg). **Google Fonts** (Cormorant Garamond, Inter).
- No payment or scheduling integration. Gumroad products and the Cal.com event may still
  exist in their accounts but are not linked from the site.

---

## Data pipeline (operator-side, outside the repository)

Registry extracts, owner tables, internal flags, the comparable-sales dataset and HOA data
live in a folder on Denis's Mac and are never committed (`.gitignore` guards the obvious
names). Publishing a new snapshot = copy `map_public.json`, `stats_public.json`,
`lots_public.json` and, when outlines change, `lots_geometry_public.geojson` into `data/`; `data_as_of` and per-lot `checked_on` travel with the files.
Known wrinkles: `stats_public.json` still carries a five-category
`registry_status_summary` (with a key named `lots_with_fraud_prevention_note`) that the site
no longer reads — the market page counts the four colours from `map_public.json` instead; a
newer `stats_public.json` (2026-11-28) in the handoff folder renames the price keys and
changes the price method, and was not adopted — see Open items. `checked_on` (2026-11-24) and
`data_as_of` (2026-11-30) differ in the current snapshot.

---

## Open items

- Create the two Tally forms; replace the placeholder IDs in `request.html` / `disagree.html`.
- Git history still holds the contact names and phones removed from `data/lots.json` on
  2026-11-25; rewriting history was not done.
- Data questions for the Cowork session (2026-11-30): which `stats_public.json` is current
  (the repo's 2026-11-24 or the folder's 2026-11-28 with renamed keys and colones deeds
  included); whether `checked_on` should move to the municipal-portal check date; `text_*`
  for red in the `legend` block, so the site stops carrying it; relief and cover for 53A
  and 63-64 (empty in the snapshot, shown as "—").
- Queue 2 (after the lawyer): "what the documents showed" section, the "scam" FAQ, the
  seller's contact in the lot card, the new earning scheme on how-we-earn.html. Queue 3
  (after data): relief in the report, "we update monthly", the sample report button.
- Guesthouse price is "on request" until decided.
- Lawyer: traffic-light wording and report disclaimers; accountant: receiving payment;
  law 8968 privacy text before Stage 1 collects emails.
- "No grid electricity" copy (FAQ, market page) — update only after ICE actually reconnects.
- Optional satellite tile layer (check tile terms first).
- Stage 1 on Cloudflare (planned, not started): Workers + static assets with Workers Builds,
  D1 (users, login_tokens, sessions, owner_claims, service_requests, messages, comps,
  listings), magic-link login, gated comparable sales, request notifications to Denis,
  privacy page and deletion on request. Needs the domain on Cloudflare DNS; email to users
  needs Workers Paid or Resend; notifications to our own verified address are free.

---

## Tone & design conventions

- Typography: Cormorant Garamond display serif paired with Inter for body. Italic + gold for emphasis words.
- Palette tokens: `--forest`, `--forest-deep`, `--cream`, `--cream-soft`, `--clay`, `--gold`, `--gold-soft`. Status colours (`--s-green` #4c8a5f, `--s-yellow` #d9a441, `--s-orange` #dd7622, `--s-red` #c1272d) are duplicated in `COLORS` in js/map.js; keep both in step. Chosen so that yellow/orange and orange/red stay apart under protan, deutan and tritan vision (OKLab distance ≥ 8); red lots are drawn with a denser fill.
- First-person "we" voice throughout. **No names on the site.** The first screen shows the family on the terrace of the house (a wide shot, Denis's choice, 2026-11-30); the lot from above and the tent at dusk illustrate "come and see". No close-up faces, no new photos of people without his word.
- In prose the word is "lot" ("участок" in RU); "Lot N" / "Лот N" stays only as the number label in the card. Russian texts are approved by Denis and go in verbatim; EN and ES are translations he approves.
- No exclamation marks. No "discover/explore/unlock" sales verbs. No emojis.
- Em dashes are the user's natural style — preserve them.
- If a change makes the page louder or more commercial, push back. The brief is warm and considered.

---

## Workflow

1. Edit the files directly. No build step.
2. Test locally: `python3 -m http.server 8000` (launch config `static`), open `http://localhost:8000`.
3. Text changes: English goes in the markup with a `data-i18n` / `data-i18n-html` key; add the
   same key to `i18n/es.json` and `i18n/ru.json`. Strings built in JS have EN defaults in
   `js/map.js` / `js/market.js` and the same keys in the dictionaries.
4. Before pushing, grep HTML/JS/i18n for `disputed`, `fraud`, `stolen`, `suspicious`, `safe`,
   `clean`, `demo`, phone numbers, `gumroad`, `cal.com`, `whatsapp`, `mailto` — none should
   appear (the FAQ question quoting "scam" is the one allowed exception). Also grep for
   `walk`, `GPS`, `phone`, `drone` next to relief: the measuring method is never named.
5. `git status` and `git diff --cached --stat` before every commit: no `HANDOFF*`,
   `*_internal*`, `*_antes_*`, mock-up images.
6. Work on a branch; merge into `main` only on Denis's word. GitHub Pages deploys `main`
   within about a minute.

External resources: Google Fonts, Leaflet + OpenStreetMap tiles, Tally embed script.

---

## Strategic context (the longer story)

User (Denis) lives at Columbus Heights with his family. The actual goals, in priority order:

1. **Attract three or four like-minded families to move in.** This is the real win.
2. **Modest aligned income** ($300–$1000/mo). The principle is symmetry, not greed. Over five years of free tours, ~100 families visited, two bought lots, zero commission to us. The asymmetry is what's being fixed.
3. **Personal acquisition.** Continue buying lots cheaply for generational wealth — fruit forest, low-entropy build, autonomy for the long term.

Tensions to keep in mind:

- Low prices benefit acquisition; high prices benefit commission. Optimize for *aligned* cash flow, not *maximum* cash flow.
- Honesty about the place attracts the right people but can upset neighbors who treat lots as speculation. The page leans into honesty without explicitly advertising lots or prices, which would anchor the local market.
- Squatting / adverse-possession ideas were considered and consciously parked. Public encouragement is off-limits; private title research and outreach to absentee owners is legitimate. Not on the public site.

The For Owners section was added after a real Tally submission from a lot owner who wanted to sell — direct evidence that lot owners are a distinct audience the page now needs to serve.

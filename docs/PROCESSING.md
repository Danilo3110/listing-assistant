# Processing items ("obradi")

The app has no AI built in, and no API key to pay for. The owner adds items on their phone. Later, in a chat with an AI agent opened in this repository on their computer, they write **"obradi"** ("process"). The agent then works through every waiting item with `npm run agent` and the steps below. When it's done, each item has a written listing, a suggested price and edited photos, and its status is "Listing ready".

The script talks to the app through `/api/agent/*` with the `AGENT_TOKEN` bearer token. The same commands work against the local dev server and the deployed app.

Only the **owner's** items are processed: the agent API never returns items of invited users or of the demo account, whatever their status. Invited users write their own listings in the app.

## Setup (once)

| Target           | What to do                                                                                                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local dev server | `AGENT_TOKEN` and `AGENT_BASE_URL="http://127.0.0.1:5186"` in `.env`. Start the server with `npm run dev`.                                                                                                                                                    |
| Deployed app     | Create `.env.agent` (git-ignored, and not loaded by Next.js, so a local production build keeps its own values) with `AGENT_BASE_URL="https://<app>.vercel.app"` and the same `AGENT_TOKEN` as in the Vercel project. Add `--env .env.agent` to every command. |

`.env*` files are git-ignored. Never print the token in the chat.

## Commands

```bash
npm run agent -- list [--status WAITING|READY|POSTED|PAUSED|REMOVED|SOLD|all]   # default: all
npm run agent -- pull [--status WAITING] [--id 12]                # default: WAITING; --id pulls one item whatever its status
npm run agent -- render work/oglas-studio.vercel.app/12-columbia-jakna   # edits.json -> final/*.jpg
npm run agent -- push work/oglas-studio.vercel.app/12-columbia-jakna     # final photos, then listing.json
npm run agent -- backup                                                  # data and photos to backups/<app>/
```

`pull` writes one folder per item, under a folder for the app it came from (`work/` is git-ignored). Item ids start at 1 in every database, so the local item 1 and the deployed item 1 never share a folder, and `render` and `push` refuse a folder that belongs to another app than the one `--env` points at:

```
work/oglas-studio.vercel.app/12-columbia-jakna/
  item.json        everything the owner entered, with Serbian labels and the KP field values
  original/01.jpg  the photos as uploaded (up to 15, at most 2048 px), in the owner's order
  preview/01.jpg   1600 px copies, to look at
  edits.json       written by the agent: photo order, crop, straightening, light
  listing.json     written by the agent: title, description, price and research
  final/01.jpg     made by render: 2000 px JPEGs (max 4 MB) and 480 px thumbnails
```

`backup` writes `data-<date and time>.json` (settings, and every item with its listing, sales and photo list) and downloads every photo and thumbnail to `backups/<app>/photos/<item id>/` (git-ignored). Files already there are skipped, so it's quick to run again. Only after a photo is on disk does the app mark it as backed up: from then on the owner may press "Delete large photos of sold items" in Admin → Storage, which keeps the thumbnails. `pull` skips a photo whose large file was deleted that way and says so.

## The workflow

### 1. Pull and read

1. `npm run agent -- list --status WAITING`, then `npm run agent -- pull`.
2. For each folder, read `item.json` and look at **every** preview. The labels matter most: the brand label, the size label, the composition and care label, a style or model code. Shoes, bags and accessories have their own labels: the size inside the tongue or on the insole, the model code on a bag's inner tag.
3. Note what `item.json` already says, and what's empty. Every field is optional on purpose: the owner adds what they know, the photos carry the rest.

What to check in `item.json`:

| Field                                 | Meaning                                                                                                               |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `brand`                               | Empty means "read it from the labels". If the photos don't show it either, don't guess.                               |
| `model`                               | The model name or code the owner knows (`Air Max 90`, `Oak Harbor II`). Use it to find the product.                   |
| `kpCategory`, `kpCondition`, `kpSize` | Values for the KupujemProdajem posting form. `kpCategory` is the default for the kind of item.                        |
| `kpColors`, `kpMaterials`             | KP's own colour and material choices, mapped from the owner's `color` and `material`. Empty if nothing matched.       |
| `fit`, `fitLabel`                     | How it fits against its label (`Manje od broja` …). Say so in the listing: buyers ask.                                |
| `measurements`                        | A list of `{ key, label, value, unit }`: flat measurements in `cm`, a bag's volume in `l`. Plus `customMeasurements`. |
| `productLink`                         | A page of the exact product the owner found. Check it against the labels before you use it.                           |
| `purchase`                            | Where and when it was bought (`Intersport, 2023`). Mention it only if it helps, e.g. an official store.               |
| `priceFixed`, `exchange`              | Ticks for KP's "Fiksno" and "Zamena" boxes. Not written in the text; with `priceFixed`, skip "room to haggle".        |
| `features`                            | Ticks such as `Vodootporna`, `Kapuljača`, `Imam račun`. True, but say them in your own words.                         |
| `defects`                             | Must be mentioned in the listing, honestly and calmly, and shown in a photo if there is one.                          |
| `notes`                               | The owner's own notes in short points. Use the facts, not the wording.                                                |
| `prices.paidNew`                      | What it cost new, if known.                                                                                           |
| `prices.ownerEstimate`                | The owner's guess. A hint, not the answer.                                                                            |
| `prices.lowestAccepted`               | **Private.** Never suggest less, and never mention it in the listing or the price note.                               |
| `listing`                             | The current listing, if any. See "Owner's text" below.                                                                |
| `listingOutdated`                     | The item changed after the listing was written: update the listing to match.                                          |
| `settings`                            | City, pickup and shipping, who the clothes fit (`fitHeight`, `fitWeight`, `build`) and the owner's `footer`.          |
| `status`                              | Usually `WAITING`. An item already on sale (`POSTED`, `PAUSED` …) keeps its status and its sales history when pushed. |

### 2. Find the product

Start from `productLink` and `model` when the owner gave them. Otherwise search the web for the exact product: brand + model name or style code from the label + colour. When you find the same item (same model, not just the same brand), note its official name in `productName` and the page in `productUrl`. Use it to get facts right: insulation, membrane, materials, the original price. If you're not sure it's the same product, leave both empty and don't borrow its specifications.

### 3. Research the price

Look for the same or similar items on KupujemProdajem (brand + kind of item, then similar brands), and note 3–8 comparable listings in `comparables` with title, price and link. Then pick a price that sells **quickly**:

- start from the middle of comparable listings in the same condition, then go a little below it, because the goal is a fast sale;
- new with tags is worth clearly more than worn; a known outdoor or ski brand holds its value better;
- check it against `paidNew` and `ownerEstimate`, and never go below `lowestAccepted`;
- round it the way people do on KP: to 100 under 3.000 din, to 500 under 20.000 din, to 1.000 above.

`priceNote` explains the price to the owner in one or two Serbian sentences, e.g. "Slične Columbia jakne na KP-u su od 6.000 do 9.000 din. Nova sa etiketom, pa 7.500 din prodaje brzo, a ostavlja malo prostora za cenkanje."

### 4. Write `listing.json`

Listings are always in **Serbian, Latin script**, whatever language the owner uses in the app.

**Title** (5–100 characters, aim for 50–70): what buyers type into search, in this order: brand, kind of item, the strongest feature, size, condition.

> Columbia zimska jakna, vodootporna, XL, nova sa etiketom

**Description** (20–5000 characters): short, factual, easy to scan on a phone.

```
Nova Columbia zimska jakna sa etiketom, nikad nošena.

• Veličina: XL (52), mere ispod
• Vodootporna i ne propušta vetar, topla postava
• Kapuljača se skida, dva džepa na rajsferšlus

Mere (ravno položena):
Pazuh – pazuh 62 cm · Ramena 50 cm · Dužina 76 cm · Rukav 66 cm

Odgovara za visinu oko 178–184 cm i 80–90 kg, širih ramena.

Mana: sitna fleka na levom rukavu, vidi se na poslednjoj slici.
```

- Every fact comes from the labels, the owner's fields or a product page you're sure about. Leave out what you don't know.
- Measurements exactly as entered, with their labels and units. "Odgovara za" comes from the item's measurements and `settings` (height, weight, build). For shoes, say the insole length and whether they run small or large (`fitLabel`); for bags, the volume and size.
- Colour and material in plain words, from the label when there is one.
- Defects are always mentioned.
- No delivery and no `settings.footer`: KP shows the location and delivery in their own fields, and the app shows the footer under the description, with its own copy button. The description is only about the item.
- No capital-letter shouting, no keyword lists, no emoji, no phone number.

**`kpCategory`**: keep the one from `item.json` unless another KP category clearly fits better (e.g. a ski jacket under "Sport i razonoda › Ski oprema").

```json
{
  "title": "Columbia zimska jakna, vodootporna, XL, nova sa etiketom",
  "description": "Nova Columbia zimska jakna sa etiketom, nikad nošena.\n\n• Veličina: XL (52) …",
  "price": 7500,
  "priceNote": "Slične Columbia jakne na KP-u su od 6.000 do 9.000 din …",
  "comparables": [
    { "title": "Columbia jakna XL", "price": 8000, "url": "https://www.kupujemprodajem.com/…" }
  ],
  "productName": "Columbia Oak Harbor II Insulated Jacket",
  "productUrl": "https://www.columbia.com/…",
  "kpCategory": "Odeća | Muška › Jakne i šuškavci"
}
```

#### Owner's text

When `listing.ownerEdited` is `true`, the owner wrote or edited the listing in the app. Keep their wording and their price. Only fix clear mistakes, add facts that are missing (measurements, defects) and fill in the research fields. If they asked in the chat for a rewrite, do that instead.

### 5. Edit the photos

Write `edits.json`. The order of `photos` is the order in the listing, and the first one is the cover.

```json
{
  "photos": [
    { "source": 3, "rotate": -1.5, "crop": { "top": 0.04, "bottom": 0.06 }, "brightness": 1.06 },
    { "source": 1, "crop": { "left": 0.08, "right": 0.08 } },
    { "source": 5, "turn": 90, "sharpen": true },
    { "source": 7 }
  ]
}
```

| Field        | Range                        | Use                                                                     |
| ------------ | ---------------------------- | ----------------------------------------------------------------------- |
| `source`     | original number, or a path   | `3` is `original/03.*`. A path is a file inside the item folder.        |
| `turn`       | 0, 90, 180, 270              | A photo saved sideways.                                                 |
| `rotate`     | −10 to 10 degrees, clockwise | Straighten a tilted photo. The empty corners are cut off automatically. |
| `crop`       | 0–0.45 of each side          | Cut clutter around the item: floor, feet, other clothes.                |
| `brightness` | 0.6–1.5, default 1           | A dark photo: usually 1.03–1.12.                                        |
| `contrast`   | 0.6–1.5, default 1           | A flat photo: usually 1.03–1.08.                                        |
| `saturation` | 0–1.6, default 1             | Leave it at 1. The colour of the clothes must stay true.                |
| `sharpen`    | true / false                 | Close-ups of labels and details.                                        |

Choosing and ordering:

1. **Cover**: the whole item from the front, flat or on a hanger, sharp and well lit.
2. The back, then details (hood, zips, pockets, lining, membrane label).
3. The brand and size labels.
4. Defects, so buyers see exactly what was described.

Leave out blurry shots and near duplicates. Up to 15 photos, as many as KP takes. Keep the edits light: straighten, crop, a little light. Never retouch the item itself, change its colour or remove a defect. The result has to look like a good phone photo, not a generated image.

Run `npm run agent -- render work/<app>/<folder>`, then look at every `final/*.jpg`. Fix `edits.json` and render again if a crop cuts the item or a photo is still too dark.

### 6. Push

`npm run agent -- push work/<app>/<folder>` replaces the item's listing photos with `final/*.jpg` and then saves `listing.json`. The listing goes last, so an item never shows up as ready with half its photos. A waiting item becomes "Listing ready". Items that are already on sale, paused, taken down or sold keep their status and their sales history. To change only the text, add `--no-photos`. In the app the owner can reorder the listing photos or remove some; a push with photos replaces them with `final/` again.

If the owner edited the item, its photos or its listing text in the app after the pull, the push stops and says so: the owner's edit wins. Every request of the push checks this, so an edit made before the push saves nothing at all; an edit made in the seconds while it runs stops it halfway, and the message says which part is already in. Either way, pull the item again and process it from the new data. Recording a market step (posted, sold …) in the meantime is not a change.

### 7. Report

Tell the owner, in Serbian, per item: the title, the price and the reason in one line, and anything they should check (a brand read from a blurry label, a missing measurement, a defect you spotted that they didn't mention).

## Rules

- Never invent facts, brands, materials or measurements.
- Never mention `lowestAccepted`.
- Respect the owner's text (`listing.ownerEdited`).
- Write listings in Serbian, Latin script.
- Photo edits stay light and honest.
- Don't print the agent token, the owner's email or other personal details in the chat.

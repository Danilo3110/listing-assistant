# Oglas Studio – from phone photos to a ready classified ad

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2d3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1?logo=postgresql&logoColor=white)
[![CI](https://github.com/Danilo3110/listing-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/Danilo3110/listing-assistant/actions/workflows/ci.yml)

A private web app for selling second-hand clothes on [KupujemProdajem](https://www.kupujemprodajem.com), Serbia's largest classifieds site. The owner photographs an item on their phone, adds a few measurements and notes, and gets back a finished listing: a searchable title, a clear description, a price that sells quickly, the values for the KP posting form and lightly edited photos in the right order.

The writing, the product and price research and the photo edits are done by Claude in a chat (Claude Code), not by an API built into the app. The app stores everything and exposes a small token-protected API, and a script in the repository does the rest. Running it costs nothing beyond the hosting free tiers.

## How it works

```
phone (owner)                  app on Vercel                       chat with Claude Code
-------------                  -------------                       ---------------------
photos, measurements,   --->   items, photos (private Blob),
ticks, notes                   status "Waiting"
                                                                   "obradi"
                                        <--- npm run agent pull ---  reads the item and the photos
                                                                     reads labels, finds the product,
                                                                     compares prices on KP,
                                                                     writes the listing in Serbian,
                                                                     crops and straightens the photos
                                        <--- npm run agent push ---
copy the text, save the        status "Listing ready",
photos, post on KP             listing + edited photos
mark as posted, then sold
```

The full processing workflow, including the rules for titles, prices and photo edits, is in [docs/PROCESSING.md](docs/PROCESSING.md).

## Features

- **Fast entry on a phone:**
  - up to 10 photos per item, picked from the camera or the gallery, or dragged in on a computer
  - originals are stored untouched at full resolution: the browser only makes a small thumbnail, and in production uploads the original straight to Vercel Blob, so the 4.5 MB function limit doesn't apply
  - every field is optional except the kind of item: the brand can be read from the label, the price is suggested from research
  - measurement fields that match the kind of item (chest, shoulders, length and sleeve for tops; waist, outseam, inseam and leg opening for trousers), each with a hint on how to measure, plus custom ones
  - quick ticks that buyers ask about (waterproof, down, detachable hood, ski pass pocket, braces, receipt …), defects and free notes
  - the owner's price estimate, the lowest price they would accept (private, never written in the listing) and what it cost new
  - the form keeps the kind of item after saving, so a pile of jackets goes in quickly
- **A listing ready to copy:**
  - title, description and price, each with a copy button
  - "For the KP form": category, condition, size (`XL (52)`), brand and delivery, mapped to the choices in KupujemProdajem's own form
  - the price note and the comparable KP listings the price is based on
  - edited photos in listing order with the cover marked, downloadable one by one or as a zip
  - the owner can write the listing themselves or edit the suggested one; processing the item again keeps their wording
- **Status tracking:** waiting, listing ready, posted, sold (with the final price), filters and counts on the list. Editing an item after its listing was written puts it back in the queue.
- **Two languages and dark mode:** Serbian and English interface (listings themselves are always in Serbian), and a light, dark or system theme. Both are remembered in a cookie and rendered on the server, so there's no flash on load.
- **Private by design:** one owner account, no public sign-up. Photos sit in a private Blob store and are only served to the signed-in owner, through short-lived signed links.
- **Tested:** 73 Vitest tests for validation, price and size parsing, image type detection, the agent token, the photo geometry, the translator and the Server Actions (with a mocked database), and GitHub Actions runs lint, type check, tests and a production build on every push.

## Tech stack

| Area      | Used                                                                         |
| --------- | ---------------------------------------------------------------------------- |
| Framework | Next.js 16 (App Router, Server Actions, Turbopack)                           |
| UI        | React 19, Tailwind CSS 4, lucide-react                                       |
| Data      | PostgreSQL, Prisma 7 with the `pg` driver adapter, Zod 4                     |
| Files     | Vercel Blob (private access, direct uploads from the browser, signed links)  |
| Auth      | Better Auth (email and password, sign-up turned off)                         |
| Photos    | sharp in the processing script, fflate for zip downloads                     |
| Language  | TypeScript in strict mode                                                    |
| Testing   | Vitest, GitHub Actions                                                       |
| Tooling   | ESLint (Next.js core web vitals rules), Prettier with Tailwind class sorting |
| Hosting   | Vercel, Prisma Postgres                                                      |

## Architecture notes

### Photos without quality loss

Phone photos are 3–8 MB, more than a Vercel function accepts in one request. The browser therefore asks `/api/items/[id]/photos/token` for a one-time upload token, limited to a random key in that item's folder, a few image types and 30 MB. It then uploads the original straight to Blob, and registers it with the app together with a 480 px thumbnail. The server reads the first bytes of the stored file to check that it really is a JPEG, PNG or WebP and to get its size. Grids load the thumbnails. A photo opened in full redirects to a signed Blob link that expires after 15 minutes.

In development, photos go to a local `.data` folder through the same `PhotoStorage` interface, so the app runs without any cloud account.

### The agent API

```
GET    /api/agent/items?status=WAITING          items with Serbian labels, KP values, settings and photo links
GET    /api/agent/photos/[id]                   an original photo
DELETE /api/agent/items/[id]/final-photos       clears the previous edited set
POST   /api/agent/items/[id]/final-photos       one edited photo and its thumbnail
PUT    /api/agent/items/[id]/listing            the listing (Zod-validated), item becomes READY
```

Every route compares the `Authorization: Bearer` header with `AGENT_TOKEN` in constant time (on SHA-256 digests, so the lengths don't leak either). The listing is saved last, so an item never shows up as ready with half its photos.

The script (`scripts/agent.ts`) keeps one folder per item under `work/<app host>/`, so items of the local and the deployed app never mix. Photo edits are described in a small JSON file (order, quarter turns, straightening, crop, light) and rendered with sharp: straightening cuts the largest centred rectangle without empty corners, and the result is a 2400 px JPEG under 4 MB with all metadata (including GPS) removed.

### Access checks

`proxy.ts` sends visitors without a session cookie to the sign-in page. That's only a shortcut: every page, Server Action and route handler checks the session itself and looks items up by id **and** owner, because Server Actions are public POST endpoints.

### Translations

Texts are typed TypeScript objects. The Serbian dictionary is the source, and the English one is typed from it, so a missing key fails the type check. Serbian has three plural forms ("1 slika, 3 slike, 5 slika"), picked with `Intl.PluralRules`, and prices and measurements are formatted per language (`12.500 din` / `12,500 RSD`). The messages are passed once from the root layout to a client context, so Client Components share them without each importing the dictionaries. Error messages travel between server and browser as codes and are translated where they're shown.

### Dark mode

Colours are Tailwind theme tokens (`bg-paper`, `text-ink`, `bg-primary` …) whose values switch with a `dark` variant. The variant applies when `<html data-theme="dark">` is set, or when the theme is "system" and the device prefers dark. The server renders the attribute from a cookie, so the first paint already has the right colours.

## Getting started

Requires Node.js 24 or newer.

```bash
npm install
cp .env.example .env # then fill in BETTER_AUTH_SECRET (npx auth secret), ADMIN_PASSWORD and AGENT_TOKEN
npm run db:start     # local Postgres, no install or password needed
npm run db:migrate   # creates the tables
npm run db:seed      # creates the owner's account from .env
npm run dev          # http://127.0.0.1:5186
```

The dev server also listens on your local network, so you can open it on your phone (`http://<your computer's IP>:5186`) and add items with the real camera. On Windows, `start.cmd` installs the dependencies on first run, starts the server and opens the browser.

| Script               | What it does                                                           |
| -------------------- | ---------------------------------------------------------------------- |
| `npm run dev`        | Development server on http://127.0.0.1:5186                            |
| `npm run build`      | Production build                                                       |
| `npm run start`      | Serves the production build on http://127.0.0.1:5187                   |
| `npm run db:start`   | Starts the local Postgres server in the background                     |
| `npm run db:migrate` | Applies database migrations                                            |
| `npm run db:seed`    | Creates or updates the owner's account                                 |
| `npm run db:studio`  | Opens Prisma Studio                                                    |
| `npm run agent`      | The processing script, see [docs/PROCESSING.md](docs/PROCESSING.md)    |
| `npm run lint`       | ESLint                                                                 |
| `npm run typecheck`  | TypeScript check without emitting files                                |
| `npm test`           | Runs the Vitest tests once (`npm run test:watch` to keep them running) |
| `npm run format`     | Prettier, including Tailwind class order                               |

## Project structure

```
.github/workflows/     CI: lint, type check, tests and build on every push
docs/PROCESSING.md     how items are processed in a chat with Claude Code
prisma/
  schema.prisma        items, photos, listings, settings and the Better Auth tables
  migrations/          SQL migrations
  seed.ts              the owner's account from .env
scripts/agent.ts       processing script: list, pull, render, push
src/
  app/
    page.tsx           landing page
    login/             sign-in
    (app)/             signed-in area: header, items list, item details, new and edit
                       forms, settings
    api/items/         photo upload token, photo registration, zip download
    api/photos/        serves a photo (signed Blob link or local file)
    api/agent/         the token-protected API for the processing script
  components/          ItemForm, PhotoField, ListingText, StatusActions, Preferences
                       (language and theme) and smaller pieces
  i18n/
    config.ts          languages, themes, Accept-Language parsing
    messages/          sr.ts (source) and en.ts (typed from it)
    translator.ts      format, plural, rich text, prices and measurements
    server.ts          getI18n() for Server Components
    client.tsx         I18nProvider and useI18n() for Client Components
  lib/
    catalog.ts         categories, measurements, features and their KP equivalents
    item.ts            item validation (Zod), shared by the form and the Server Actions
    listing.ts         validation of the listing the owner writes
    item-actions.ts    Server Actions: create, update, delete, save listing, change status
    photos.ts          photo checks and registration
    storage.ts         Vercel Blob and local folder behind one interface
    agent.ts           agent token check and the listing schema
    photo-edit.ts      straightening and crop geometry for the script
    image-info.ts      image type and size from the first bytes
  proxy.ts             sends visitors without a session to the sign-in page
  **/*.test.ts         Vitest tests, next to the code they test
```

## License

No license has been specified. © 2026 Danilo Lukić, all rights reserved.

# Oglas Studio – from phone photos to a sold item

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2d3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1?logo=postgresql&logoColor=white)
[![CI](https://github.com/Danilo3110/listing-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/Danilo3110/listing-assistant/actions/workflows/ci.yml)

Oglas Studio is a web app for selling second-hand clothes, shoes and bags on [KupujemProdajem](https://www.kupujemprodajem.com) (KP), Serbia's largest classifieds site, and on Facebook or Instagram. You photograph an item on your phone and add a few measurements and notes. You get back a finished listing: a title people search for, a clear description, a price that sells quickly, the values for KP's posting form and lightly edited photos in the right order. Once the item is posted, the app keeps track of where it's listed, every price cut and the final sale, and shows what you've earned and how long things take to sell.

## Live demo

**[oglas-studio.vercel.app](https://oglas-studio.vercel.app)** – press **"Probaj demo"** on the home page, or sign in with:

| Email    | `demo@oglas-studio.example` |
| -------- | --------------------------- |
| Password | `probaj-demo`               |

The demo account is shared by everyone who tries it. It holds eight sample items in every stage, from waiting for a listing to sold, with a few months of sales history behind the analytics. You can change anything: edit the samples, add up to four items of your own, write listings, record sales. Uploading photos is turned off, and from time to time the owner puts the account back to the samples, so nothing you enter there is kept. The interface is in Serbian by default; switch to English in the top corner.

## Screenshots

The demo account in English. Listings stay in Serbian: they're written for KP's buyers.

![The items list on a desktop: every item with its status, photo count and price](docs/screenshots/items.webp)

<p>
  <img src="docs/screenshots/item-mobile.webp" width="32%" alt="An item on a phone: the photos in posting order and the listing, ready to copy">
  <img src="docs/screenshots/sales-mobile.webp" width="32%" alt="The sale panel in the dark theme: dates, the current price and the next steps">
  <img src="docs/screenshots/new-mobile.webp" width="32%" alt="The new item form on a phone">
</p>

![Analytics in the dark theme: earnings by month and the main numbers](docs/screenshots/analytics.webp)

## Using it

Every item goes through three steps, and the items list is split the same way: **Getting ready**, **On sale** and **Done**.

1. **Get it ready.** Photograph the item and its labels, add the measurements and the lowest price you'd accept. The listing is then written for you (see below), or you write it yourself on the item's page.
2. **Post it.** The item's page walks you through KP's form in its own order: photos, title, the form fields, price, description. Each "Copy" ticks its step, and at the end you paste the ad's link.
3. **Sell it.** After two weeks without a sale the app suggests a lower price. When the item sells, you record for how much and where, and Analytics shows what sells best and where.

The top of the items list says what to do next: listings to post, items due for a lower price and items still waiting for a listing. The same three steps are explained in the app, at the bottom of Settings.

## How it works

```
phone                          app on Vercel                       AI agent on the owner's computer
-----                          -------------                       --------------------------------
photos, measurements,   --->   items, photos (private Blob),
ticks, notes                   status "Waiting"
                                                                   "obradi"
                                        <--- npm run agent pull ---  reads the item and the photos,
                                                                     reads the labels, finds the product,
                                                                     compares prices on KP,
                                                                     writes the listing in Serbian,
                                                                     crops and straightens the photos
                                        <--- npm run agent push ---
copy the text, save the        status "Listing ready",
photos, post on KP             listing + edited photos
record where it's posted,      sales history, analytics
price cuts and the sale
```

The writing, the product and price research and the photo edits are done by an AI agent in a chat session on the owner's computer, not by an API built into the app, so there's no API key to pay for. The app stores everything and exposes a small token-protected API, and a script in the repository does the rest. The full processing workflow, including the rules for titles, prices and photo edits, is in [docs/PROCESSING.md](docs/PROCESSING.md).

The agent only processes the owner's items. Invited users, and the demo, write their own listings in the app.

## Features

### Fast entry on a phone

- Up to 15 photos per item, the most KP accepts, from the camera or the gallery, or dragged in on a computer.
- Photos upload in the background, three at a time, while you fill in the rest of the form, so saving is instant. The browser makes a copy of at most 2048 px at JPEG quality 0.88 first: a fraction of the size of a phone photo, still sharp enough to read every label, and without GPS or other metadata.
- 18 kinds of items in five groups: jackets, vests, hoodies, sweaters, shirts and T-shirts; trousers, jeans and ski pants; sneakers, shoes and boots; backpacks and bags; caps, gloves and belts.
- Measurement fields that match the kind of item, each with a hint on how to measure: chest, shoulders, length and sleeve for tops, waist and inseam for trousers, insole length for shoes, height, width, depth and volume for bags.
- Brand, model, size and how it fits against the label, colour, material, condition, defects and free notes. Every field is optional except the kind of item: the brand can be read from the label, and the price comes from research.
- Quick ticks that buyers ask about (waterproof, down, detachable hood, receipt …), a link to the product page, where it was bought, and KP's "fixed price" and "exchange" boxes.
- Your own price estimate, the lowest price you'd accept (private, never written in the listing) and what it cost new.
- Photos go in any order: drag one with a finger by the number in its corner, with the mouse anywhere on it, or move it with the arrow keys.
- The form keeps the kind of item after saving, so a pile of jackets goes in quickly.
- Every action confirms itself in a notice at the top of the screen: green when it worked, red when it didn't.

### A listing ready to copy

- One-click copy buttons for the title, the description and the price, each on its own, ready to paste into KP's form.
- "For the KP form", right after the title, because KP asks for it before the description: category, condition, size (`XL (52)`, `43`), colour, material, brand, fixed price, exchange and delivery, mapped to the choices in KP's own form.
- The price note and the comparable KP listings the price is based on.
- Edited photos in listing order with the cover marked, downloadable one by one or as a zip. Edit changes their order or removes one without processing the item again.
- You can write the listing yourself or edit the suggested one, on the item page or in Edit together with the item. Processing the item again keeps your wording.
- "Post it on KP, step by step": while an item's listing is ready, its page is a checklist in KP's order – photos, title, the form values, price, description and footer – with a progress bar. Copying a block ticks its step, and the description and the footer are copied together, because KP has one field for both. The ticks are kept on the device until the item is posted. The last step takes the ad's link and records the posting.

### Sales tracking

- Statuses that follow an item through the market: waiting, listing ready, on sale, paused, taken down and sold, filtered in three groups: getting ready, on sale and done.
- Record each step with the day it happened (today by default, any earlier day allowed): posted, price changed, paused, back on sale, taken down, sold.
- The item page puts first what its status needs: the listing while it's being prepared and posted, the sales panel once it's on the market. For a sold or taken-down item the listing folds away.
- A price cut is a price change, kept in the item's history: the list shows the current price with the first one struck through.
- After 14 days on sale at one price, the app suggests a price about 10 % lower, rounded to a step that suits the price (100, 500 or 1,000 dinars) and never below the lowest price you'd accept. One tap opens the price form with it filled in, along with a reminder and a link to change the price in the ad itself.
- When an item sells you can record where: KP, Facebook, Instagram or elsewhere. With only one place listed, it's chosen for you.
- Where it's listed – KP, Facebook, Instagram or elsewhere – each with a link to the ad.
- Days on sale, counted without the days the ad was paused or taken down.
- A history of every step, and undo for the last one.
- Dates everywhere: each card says when the item was added and since when it's on sale, paused, taken down or sold; the item page adds the day and time of the last change and of the written listing.

### Storage and backups

- **Admin → Storage** shows how much of the free Blob plan is used: stored bytes and this month's Blob operations. Every upload and folder listing is counted in the database as it happens. Just before either limit the app stops taking new photos, because Vercel locks the whole store for 30 days once a free limit is passed and every photo would stop loading.
- Photos uploaded from the form for an item that's never saved are recorded and deleted after a day, without listing the store. A button in Admin → Storage clears the ones left from before that record.
- `npm run agent -- backup` saves everything on the owner's computer: one JSON file with the items, listings, sales and settings, and every photo with its thumbnail. It downloads only what isn't there yet, so running it again is quick.
- Photos are deleted only when you remove them in Edit, delete the item, or press "Delete large photos of sold items" in Admin → Storage. That button takes only photos the backup has already saved, and keeps the thumbnails, so sold items still show in the list and the analytics.

### Analytics

- A period for everything on the page: all time, this year or the last 12 months.
- Earnings per month, with the best month marked, a value on hover or focus and a table view of the same numbers.
- Totals: earned, items sold, the average sale price, and what's on sale now and for how much.
- On sale, longest first, with the suggested lower price one tap away.
- Time to sell: the average and median days on sale, split into items sold at their first price and items sold after a price cut, and how many of the items posted in the period have sold.
- Discounts: how far the final price was from the first asking price, how often you lowered it, and how much of what it cost new you got back.
- By place: how many items were posted and sold on KP, Facebook and Instagram, what they earned and how fast they sold.
- By kind of item: sales, earnings, days to sell and the discount.

### Accounts

- Invite-only: the owner creates an invitation link, valid for 7 days and usable once, and sends it however they like. There's no public sign-up and no email service.
- Forgotten password: the owner creates a new-password link for that account, valid for 24 hours and usable once. Setting the new password signs the account out everywhere.
- Every account sees only its own items, photos, listings and analytics.
- Two-step sign-in for any account except the demo: a code from an authenticator app (Microsoft or Google Authenticator, 1Password …), ten one-time backup codes, and "don't ask again on this device for 30 days".
- A public demo account that can't store files; the owner restores its samples with one button.

### Everywhere

- Serbian and English interface (listings themselves are always in Serbian), and a light, dark or system theme. Both are remembered in a cookie and rendered on the server, so there's no flash on load.
- Built for a phone first: a bottom navigation bar, large touch targets and forms that work with one thumb.
- Add it to the home screen (Safari → Share → "Add to Home Screen") and it opens like an app, with its own icon and without the browser's bars. The same logo is the favicon.

## Privacy and security

- **Your items are yours.** Every page, Server Action and route handler looks items up by id **and** owner, because Server Actions are public POST endpoints. Another account can't read or change your items, even by guessing ids.
- **Photos are private.** They sit in a private Vercel Blob store. Opening one checks that it belongs to you and then redirects to a signed link that expires after 15 minutes.
- **No open sign-up.** Better Auth's own endpoints are closed except reading and ending the session: signing in, joining with an invitation and setting a new password go through Server Actions with their own checks. Invitation and new-password tokens are 32 random bytes, and only their SHA-256 is stored, so a database leak doesn't reveal working links. Each link is claimed in one atomic update, so it can't be used twice at the same time.
- **Password guessing is slowed down.** Five wrong passwords for one account from one address, twenty from one address, or fifty for one account from anywhere stop sign-in for 15 minutes. The failures are counted in the database, because Server Actions call Better Auth directly, past its built-in rate limiter. With two-step sign-in on, ten wrong codes lock the account for 15 minutes.
- **The agent API** accepts only a bearer token compared in constant time, and only ever sees the owner's items.
- **The demo account** has a public password, so it can't upload photos, can't create links, can't turn on two-step sign-in, can't reach other accounts, can add at most four items, and only the owner can restore its samples.
- **Security headers on every response.** No other site can show the app in a frame, forms can only post back to it, browsers don't guess file types, and links to other sites don't carry the page address. Dependencies pass `npm audit` with no known vulnerabilities.
- **No secrets in the repository.** The code is public; the data and every key live only in the hosting project's environment variables and a local, git-ignored `.env`.

## Tech stack

| Area      | Used                                                                            |
| --------- | ------------------------------------------------------------------------------- |
| Framework | Next.js 16 (App Router, Server Actions, Turbopack)                              |
| UI        | React 19, Tailwind CSS 4, lucide-react                                          |
| Data      | PostgreSQL, Prisma 7 with the `pg` driver adapter, Zod 4                        |
| Files     | Vercel Blob (private access, direct uploads from the browser, signed links)     |
| Auth      | Better Auth (email and password, authenticator codes, invitations in the app)   |
| Photos    | Canvas in the browser, sharp in the processing script, fflate for zip downloads |
| Language  | TypeScript in strict mode                                                       |
| Testing   | Vitest, GitHub Actions                                                          |
| Tooling   | ESLint (Next.js core web vitals rules), Prettier with Tailwind class sorting    |
| Hosting   | Vercel, Prisma Postgres                                                         |

## Architecture notes

### Photos

Each photo is prepared in the browser as soon as it's picked: a copy of at most 2048 px and a 480 px thumbnail. Both are uploaded right away under `uploads/` with a random 128-bit name, at most three photos at a time. In production the browser uploads straight to Vercel Blob with a short-lived token from `/api/uploads/token`, because a function accepts at most 4.5 MB per request; in development the files go to `/api/uploads` and a local `.data` folder through the same `PhotoStorage` interface, so the app runs without any cloud account.

Saving the item sends only the keys. The server checks that each key is a valid upload pair, reads the first bytes of the stored file to confirm it's really a JPEG, PNG or WebP and to get its size, and registers it as the item's photo. Uploads that were never saved are deleted after a day. Before handing out an upload token, the server adds up the stored photos and this month's uploads from the database and refuses at 95 % of the free plan's limits.

### Sales history as events

An item's market life is a list of dated events: posted, price, paused, resumed, removed, sold. The status, the current and first price, the days on sale and the sale itself are all worked out from that list (`src/lib/market.ts`), so they can't disagree with each other. A new event is checked against the item's current status, has to be dated between the last event and today, and a price change has to change the price. Undo deletes the last event and works everything out again. Dates are calendar days in Serbia, stored at midnight UTC, so a sale recorded late in the evening lands on the right day.

A sale can carry the place where the buyer found the item. Analytics uses it, or the only place the item was listed when it's missing, and counts the rest as unknown. The lower price suggestion (`src/lib/pricing.ts`) is worked out from the same events: the days on sale since the last price change or the posting, without pauses.

### Analytics

`src/lib/analytics.ts` turns the items and their events into the numbers on the analytics page in one pure function, which keeps it easy to test. The month chart is plain HTML and CSS: one colour, thin bars with rounded tops on a quiet grid, round axis steps, a label only on the best month, a tooltip per bar for mouse, touch and keyboard, and a table with the same numbers for screen readers.

### Invitations and the demo

An invitation or new-password link carries a random token; the database keeps only its SHA-256, the kind of link, who made it and when it expires. Joining checks the link, claims it with a single conditional update, creates the account and signs it in.

The owner restores the demo account from Admin → Users. One transaction locks the demo user and replaces its items with the samples, with sales dated relative to that day so the analytics always have something to show. The sample photos are drawn by `scripts/demo-images.mjs` and committed in `public/demo/`.

### The agent API

```
GET    /api/agent/items?status=WAITING          the owner's items with Serbian labels, KP values, settings and photo links
GET    /api/agent/photos/[id]                   an original photo (?size=thumb for its thumbnail)
GET    /api/agent/backup                        settings and every item with its listing, sales and photo list
POST   /api/agent/backup                        marks photos as saved on the owner's computer
DELETE /api/agent/items/[id]/final-photos       clears the previous edited set
POST   /api/agent/items/[id]/final-photos       one edited photo and its thumbnail
PUT    /api/agent/items/[id]/listing            the listing (Zod-validated), a waiting item becomes READY
```

Every route compares the `Authorization: Bearer` header with `AGENT_TOKEN` in constant time (on SHA-256 digests, so the lengths don't leak either), and only finds items of the owner's account. The listing is saved last, so an item never shows up as ready with half its photos.

The script (`scripts/agent.ts`) keeps one folder per item under `work/<app host>/`, so items of the local and the deployed app never mix. Photo edits are described in a small JSON file (order, quarter turns, straightening, crop, light) and rendered with sharp: straightening cuts the largest centred rectangle without empty corners, and the result is a 2000 px JPEG under 4 MB with all metadata removed.

### Translations

Texts are typed TypeScript objects. The Serbian dictionary is the source, and the English one is typed from it, so a missing key fails the type check. Serbian has three plural forms ("1 slika, 3 slike, 5 slika"), picked with `Intl.PluralRules`, and prices, months and measurements are formatted per language (`12.500 din` / `12,500 RSD`). Error messages travel between server and browser as codes and are translated where they're shown.

### Dark mode

Colours are Tailwind theme tokens (`bg-paper`, `text-ink`, `bg-primary`, `bg-chart` …) whose values switch with a `dark` variant. The variant applies when `<html data-theme="dark">` is set, or when the theme is "system" and the device prefers dark. The server renders the attribute from a cookie, so the first paint already has the right colours.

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

To try the demo locally, sign in as the owner, open **Admin → Users** ("Korisnici") and create the demo account.

| Script                         | What it does                                                           |
| ------------------------------ | ---------------------------------------------------------------------- |
| `npm run dev`                  | Development server on http://127.0.0.1:5186                            |
| `npm run build`                | Production build                                                       |
| `npm run start`                | Serves the production build on http://127.0.0.1:5187                   |
| `npm run db:start`             | Starts the local Postgres server in the background                     |
| `npm run db:migrate`           | Creates and applies migrations in development                          |
| `npm run db:seed`              | Creates or updates the owner's account                                 |
| `npm run db:studio`            | Opens Prisma Studio                                                    |
| `npm run agent`                | The processing script, see [docs/PROCESSING.md](docs/PROCESSING.md)    |
| `node scripts/demo-images.mjs` | Draws the demo account's sample photos into `public/demo/`             |
| `npx tsx scripts/app-icons.ts` | Makes the favicon and the home-screen icons from `src/lib/logo.ts`     |
| `npm run lint`                 | ESLint                                                                 |
| `npm run typecheck`            | TypeScript check without emitting files                                |
| `npm test`                     | Runs the Vitest tests once (`npm run test:watch` to keep them running) |
| `npm run format`               | Prettier, including Tailwind class order                               |

## Project structure

```
.github/workflows/     CI: lint, type check, tests and build on every push
docs/PROCESSING.md     how the AI agent processes items
docs/screenshots/      the pictures in this README
prisma/
  schema.prisma        items, photos, listings, sales events, postings, invitations, settings
                       and the Better Auth tables
  migrations/          SQL migrations
  seed.ts              the owner's account from .env
public/demo/           the demo account's sample photos
public/icons/          home-screen icons for the web app manifest
scripts/
  agent.ts             processing script: list, pull, render, push
  demo-images.mjs      draws the demo photos
  app-icons.ts         makes the favicon and the home-screen icons from the logo
src/
  app/
    page.tsx           landing page
    manifest.ts        web app manifest; icon.svg, favicon.ico and apple-icon.png sit next to it
    opengraph-image.tsx  the picture shared links show, drawn from the logo
    robots.ts, sitemap.ts  only the landing and sign-in pages are for search engines
    login/             sign-in with the demo button, and the two-step code page
    join/, reset/      joining with an invitation, setting a new password
    (app)/             signed-in area: items list, item details with the sales panel, new and
                       edit forms, analytics, settings, and admin (users, storage; owner only)
    api/uploads/       photo uploads before an item is saved (Blob token, or local in development)
    api/items/         zip download of an item's photos
    api/photos/        serves a photo (signed Blob link or local file)
    api/agent/         the token-protected API for the processing script
    api/auth/          Better Auth, reduced to reading and ending the session
  components/          ItemForm, PhotoField, ListingText, CopyButton, PostGuide, MarketPanel,
                       MonthChart, HowItWorks, UsersPanel, JoinForm, Preferences (language and
                       theme) and smaller pieces
  i18n/
    config.ts          languages, themes, Accept-Language parsing
    messages/          sr.ts (source) and en.ts (typed from it)
    translator.ts      format, plural, rich text, prices, months and measurements
    server.ts          getI18n() for Server Components
    client.tsx         I18nProvider and useI18n() for Client Components
  lib/
    catalog.ts         kinds of items, measurements, features and their KP equivalents
    item.ts            item validation (Zod), shared by the form and the Server Actions
    item-actions.ts    Server Actions: create, update and delete items, save the listing
    market.ts          sales events: allowed steps, status, prices and days on sale
    market-actions.ts  Server Actions: record or undo a step, places and links
    analytics.ts       the numbers on the analytics page
    pricing.ts         days at the current price and the lower price suggestion
    invites.ts         invitation and new-password tokens
    invite-actions.ts  Server Actions: create links, join, set a new password
    demo-reset.ts      the demo account's samples, restored by the owner
    sign-in-limit.ts   wrong-password counting
    two-factor-actions.ts  Server Actions: turn two-step sign-in on and off
    storage-usage.ts   Blob usage against the free plan's limits
    free-space.ts      deletes backed-up large photos of sold items
    prepare-photo.ts   resizing and background uploads in the browser
    uploads.ts         checks and registration of uploaded photos
    photos.ts          photo checks and errors
    storage.ts         Vercel Blob and local folder behind one interface
    agent.ts           agent token check, the owner-only filter and the listing schema
    photo-edit.ts      straightening and crop geometry for the script
    image-info.ts      image type and size from the first bytes
    logo.ts            the logo drawing, shared by the header and the icon script
  proxy.ts             sends visitors without a session to the sign-in page
  **/*.test.ts         Vitest tests, next to the code they test
```

Tests cover validation, the sales rules, price suggestions and analytics, the sign-in limit, storage limits and freeing space, invitation tokens, upload keys, the upload queue, price and size parsing, image type detection, the agent token, the photo geometry, the translator and the Server Actions (with a mocked database). GitHub Actions runs lint, type check, tests and a production build on every push.

## License

[MIT](LICENSE) © 2026 Danilo Lukić

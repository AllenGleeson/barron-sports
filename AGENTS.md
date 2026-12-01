<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Barron Sports

Website for Barron Sports, a shooting and outdoor equipment shop in Ennis, Co. Clare, Ireland. Next.js 16 (App Router) + React 19 + Tailwind CSS v4 + TypeScript. Irish English in copy (e.g. "enrol", "colour"), prices in euro.

## Commands

- `npm run dev` — dev server on http://localhost:3000
- `npm run build` — production build (what Vercel runs)
- `npm run preview` — production build, then serve it on http://localhost:3000
- `npm run lint` — ESLint (no test suite exists)
- `npm run contact:test` — sends sample enquiries to the contact API on the dev server. Under `npm run dev` without `RESEND_API_KEY` nothing is emailed: each email is saved to `documents/contact-outbox/` (.html + .txt). The email layout is `src/lib/contact/email.ts`.
- `npm run import-stock` — regenerates `src/data/firearm-stock.ts` from `documents/products/Stock.xlsx` (Python 3). Don't hand-edit the generated file.

## Hosting (read before adding features)

- Deployed on **Vercel** from GitHub: every push to `main` deploys production, other branches get preview URLs. No `vercel.json`; Vercel detects Next.js. Setup steps are in `README.md`.
- Environment variables live in the Vercel project settings (locally in `.env.local`); env files are gitignored. The site uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; the Supabase integration also adds `SUPABASE_SECRET_KEY` (server only) and Postgres connection strings. `NEXT_PUBLIC_` values are public (built into the browser bundle); server secrets must not use that prefix. Changing a variable needs a redeploy.
- **Supabase** (project `supabase-barron-sports`, Dublin) was added through the Vercel Marketplace, which manages its keys in Vercel. Vercel Functions run in `dub1`, next to the database. Use the publishable/secret keys, not the legacy anon/service-role ones.
- All pages are static (prerendered at build time). Server code is limited to the Route Handlers in `src/app/api/`: course payments (`course/checkout`, `course/checkout/status`, `stripe/webhook`), course progress and quizzes (`course/progress`, `course/quiz`), admin user and payment management (`admin/users`, `admin/payments`), and the contact form (`contact`, sends email through Resend). They use `src/lib/supabase/server.ts` and `src/lib/stripe/server.ts`, which import `server-only`. API URLs end in `/` too (trailing slash). `products/[slug]` uses `generateStaticParams` with `dynamicParams = false`, so unknown slugs 404.
- Stripe env vars: `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (test keys until launch). Setup steps are in `README.md`.
- Images are `unoptimized` because admin users can enter any image URL. `images.remotePatterns` still lists the known hosts; add new ones there.
- `trailingSlash: true`: URLs end in `/` (Next redirects the bare form). Internal `href`s are written without the slash (`/products/dogtrace`).

## Layout

- `src/app/(site)/` — public pages (home, about, brands, contact-us, special-offers; the course lives in `_course`, switched off). Wrapped in `SiteChrome` (header/footer).
- `src/app/products/` — category listing and `products/[slug]` category pages (own layout, also uses `SiteChrome`).
- `src/app/admin/` — admin area (products, services, brands, users, payments), wrapped in `AdminApp`, `noindex`. Special offers and packages are managed on the products page (`?view=offers` / `?view=packages`). Users lists the real Supabase Auth accounts (Students and Admins, by `app_metadata.role`) with their course access, payments and lesson progress (`UserCourse.tsx`), through the admin-only routes in `src/app/api/admin/users/` (`src/lib/admin/usersServer.ts` checks the caller is an admin and enforces: super admins only changeable by a super admin, never remove the last active admin, no removing your own access). Record emails there are still a preview. Payments lists every `course_payments` row with totals and a CSV export; in-shop and free payments are recorded from the student's page.
- `src/components/` — grouped by area: `admin`, `home`, `products`, `course`, `cards`, `layout`, `ui`, etc.
- `src/lib/site.ts` — the content entry point. Holds shop details, nav, services and `pageImages`, and re-exports everything in `src/lib/content/` (categories, offers, brands, products, catalogues, course). Always import content from `@/lib/site`; edit it in the matching `content/` file. Most copy changes happen here.
- `src/lib/admin/` — admin data model, store, validation, seed data, sign-in.
- `src/lib/supabase/` — Supabase clients.
- `src/lib/course/` — firearms safety course: curriculum, progress, certificate, enrolment.
- `public/` — images by section (`brand/`, `categories/`, `products/`, `offers/`, ...).
- `documents/` — local working files (stock spreadsheet etc.), gitignored.

Import alias: `@/*` → `src/*`.

## How data works (important)

Admin content lives in **Supabase**. The browser talks to Supabase directly, and database access rules do the protecting; the only server code is course payments.

- **Tables:** `categories`, `brands`, `services`, `products` (special offers and packages are products). The schema and access rules are in `supabase/migrations/`; apply a new migration in the Supabase SQL Editor and commit the file. Columns are the admin model's fields in snake_case; `src/lib/admin/rows.ts` converts by name, so a new field needs a matching column.
- **Access rules (RLS):** visitors read published rows only; admins (`public.is_admin()`) read everything and write. Never rely on the admin UI alone for protection.
- **Admin:** `AdminStoreProvider` (`src/lib/admin/store.tsx`) loads all tables when the admin opens, applies changes on screen straight away, and writes them to Supabase; on a failed write it alerts and reloads.
- **Seeding:** `npm run db:seed` (`scripts/seed-supabase.ts`) inserts the built-in content from `site.ts` via `seed.ts`. It only adds missing rows (by id), never overwrites admin edits. Needs `SUPABASE_SECRET_KEY` in `.env.local`.
- **Admin sign-in** uses Supabase Auth (email + password) via `src/lib/admin/auth.ts`. An account is an admin when its `app_metadata.role` is `"admin"`; only SQL or the secret key can set that. `AdminGate` hides the admin UI from everyone else, but that's UI only: database access rules (RLS) must check the same role. The browser client is `getSupabaseBrowser()` in `src/lib/supabase/client.ts` (cookie sessions via `@supabase/ssr`, so server code can read them later). It returns null when the env vars are missing.
- **Public pages** are prerendered from `site.ts`, then `usePublicOffers` / `usePublicServices` (`src/lib/admin/publicContent.ts`) fetch published special offers, packages and services from Supabase and replace the built-in ones. If Supabase is unreachable or not set up (no categories), the built-in content stays. Other catalogue pages (products, brands, categories) still come from `site.ts` only.
- **Course accounts and payment:** learners are Supabase Auth users (no role) managed by `src/lib/course/account.ts` (register, sign in, change name/password; their name is `user_metadata.full_name`). Flow: `/course/register` → `/course/dashboard` → `/course/checkout` (Stripe embedded Checkout) → `/course/checkout/complete` → `/course/learn`. Pages gate with `RequireLearner`; `/course/learn` also needs an `active` row in `course_enrolments`.
- **Course tables** (all keyed by `course_id`, `COURSE_ID` in `enrolment.ts`, so more courses can be added): `course_payments` (one row per payment; `method` `stripe` / `in_shop` / `free`, `status` `pending` / `paid` / `failed` / `refunded`; kept with a name/email copy when an account is deleted), `course_enrolments` (one per learner: access `active` / `revoked`, the payment it came from, record name, completion) and `course_progress` (one per learner per lesson). Learners can read their own rows; **only the server writes them**, with the secret key (`src/lib/course/purchase.ts` for payments and access, `src/lib/course/learnerServer.ts` for progress). Never let the browser write them.
- **Payments:** each Checkout Session is one payment row. Access is given once Stripe reports it paid for the full `courseEnrolmentOffer` price. The webhook also handles `charge.refunded` (a full refund marks the payment refunded and revokes access) and expired/failed sessions. Online refunds are made in the Stripe dashboard, not the admin.
- **Quizzes are graded on the server.** Correct answers and explanations live in `src/lib/course/quizAnswers.ts` (`server-only`), not in `curriculum.ts`, which ships to the browser. A new question needs an entry in both. The server also enforces lesson order (unless `COURSE_UNLOCK_ALL`).
- **The record is locked:** `certificate_name` is copied from the learner's name when they pay (from the Checkout Session metadata, or by the admin for shop/free), and the record always uses it (learners can edit their name only before paying). `completed_at` is set once by the server when the last quiz is passed; after that the course shows as finished on every device and can't be retaken. There is no learner-facing reset.
- The contact form posts to `/api/contact/`, which emails the shop through Resend (`src/lib/contact/server.ts`, `RESEND_API_KEY`; setup in `README.md`). The recipient stays server side. Spam checks: a hidden `website` field, a minimum fill time and a per-IP limit (5 an hour, counted in the `contact_sends` table by `src/lib/contact/rateLimit.ts`, which stores only a keyed hash of the IP and deletes rows after a day; if Supabase fails, the message is allowed). Field limits live in `src/lib/contact/validation.ts`, shared by form and route.

## Styling

- Tailwind v4, configured in CSS (`src/app/globals.css` `@theme`), no `tailwind.config`. Use the theme colour tokens: `ink`, `forest`, `moss`, `panel`, `brass`, `brass-light` (hover), `brass-dim`, `cream`, `parchment`, `stone`, `line`, `line-soft`, `danger`. No hex values in components; add a token instead.
- Fonts: `font-sans` (Source Sans 3) for body, `font-display` (Cormorant Garamond) for headings, loaded via `@fontsource-variable`.
- Dark, heritage look: dark green/ink backgrounds, cream text, brass accents. Reuse the shared pieces rather than restyling from scratch:
  - `ui/Button` (links) and `ActionButton` (`<button>`), with `variant` (`primary`, `secondary`, `ghost`, `danger`) and `size` (`md`, `sm`). Anything else that needs button styles uses `buttonClass()` from `ui/styles.ts`; admin uses `adminButton` (the `sm` size).
  - `ui/styles.ts`: `focusRing`, `fieldClass` (public form inputs), `fieldLabelClass`.
  - `ui/Eyebrow` (`wide` above page and section titles), `ui/SectionHeading`, `ui/Container`, `interior/PageHero`, `ui/Accordion` (`AccordionList` / `AccordionItem` / `Chevron` for mobile `<details>` lists), and the `cards/*` components.
- No `clsx`/`cn` helper: compose classes with template strings and accept an optional `className = ""` prop.
- Site-specific CSS (marquees, header hover) lives as plain classes in `globals.css`; everything else is Tailwind utilities inline.

## Conventions

### Code style

- Named exports everywhere (`export function OfferCard`). `export default` only for `page.tsx` / `layout.tsx`.
- Use `type`, not `interface`. Component props are a `type FooProps = {...}` above the component, or inline for one or two props.
- Imports use the `@/` alias, never relative paths across folders. Use `import type` / `type X` for type-only imports.
- Constants are `UPPER_SNAKE_CASE` (`STORAGE_KEY`, `MIN_PRODUCTS_FOR_SEARCH`); data lists are camelCase (`categories`, `brands`).
- Use `null` (not `undefined`) for "no value" in data shapes (`imageUrl: string | null`). Dates are ISO strings (`new Date().toISOString()`).

### Pages and components

- `page.tsx` files are thin Server Components. They export `metadata` (or `generateMetadata`) with a `title` and a `description`, then render a client component when interactivity is needed (e.g. `admin/products/page.tsx` → `<ProductsAdmin />`, `course/learn/page.tsx` → `<EnrolmentGate />`).
- Page titles use the root template (`%s | Barron Sports`), so set only the page name.
- Public pages build their metadata with `pageMetadata({ title, description, path })` from `src/lib/seo.ts`, which sets the canonical URL and social card (`path` ends in `/`). Add new public pages to `src/app/sitemap.ts`. The live domain is `site.url` (www.barronsports.ie); `next.config.ts` redirects the old BaseKit URLs (`/products1/...`, `/services`, `/gallery`), so don't remove those.
- Interior pages start with `PageHero` (eyebrow, title, description, image, optional `actions`), then `<section className="bg-ink py-…"><Container>…</Container></section>`.
- Use `Button` for links styled as buttons (handles `tel:`, `mailto:`, and external links). Use `CoverImage` for images (wraps `next/image`). Plain `<img>` is only for admin previews.
- Give sections a heading id and `aria-labelledby`.

### Server Components and browser storage

- Server Components by default. Add `"use client"` only where browser state or storage is needed (all admin and course components are client).
- Pages are prerendered, so storage doesn't exist on the first render. Don't read storage in a `useEffect` and copy it into state (the `react-hooks/set-state-in-effect` lint rule rejects it). Instead:
  - For values that should stay in sync, use `useStorageItem` (`src/lib/useBrowserStorage.ts`). It returns `undefined` before hydration and re-renders after every `writeStorage`/`writeJson`. See `useAdminStoreData`, `useAdminUnlocked`.
  - For state that is loaded once and then edited locally, render inside `<ClientOnly fallback={…}>` and read storage in a `useState` initialiser.
  - Use `useHydrated()` for anything else that needs to know whether it's running in the browser yet.
- Public overlay hooks (`usePublicOffers`, `usePublicServices`) return `null` until hydrated. Callers render `fromStore ?? staticData`, and treat `null` as "not loaded yet", not "empty".
- Keep React hooks out of `src/lib/browserStorage.ts`: server pages can import modules that use it, and the build fails if it pulls in a hook.

### Stored data (`localStorage`)

- Keys are prefixed `barron-` and end with a version (`barron-learn-preview-v1`, `barron-course-enrol-preview-v2`). Nothing uses `localStorage` at the moment (course progress moved to the server); keep it for per-device conveniences only. Each module keeps its key in a local `STORAGE_KEY` constant.
- Read and write only through `src/lib/browserStorage.ts` (`readJson`, `writeJson`, `writeStorage`), never `localStorage` directly. The helpers cope with blocked storage and re-render subscribed components.
- Each module provides `load…`/`save…` functions that check the shape and fall back to fresh/seed data instead of throwing. Write a `normalize…` function for older or partial records (`normalizeAdminOffer`, `normalizeProgress`).

### Admin

- Admin records share these fields: `id`, `slug`, `sortOrder`, `published`, `createdAt`, `updatedAt`. Create IDs with `newAdminId()` and set `updatedAt` on every save.
- Special offers and packages are products, not a separate collection. `AdminProduct.kind` is `"product"` or `"package"` (a package lists other products in `productIds`). Any product or package with `specialOffer` shows on the Special Offers pages while published and inside its `offerStartsAt`/`offerEndsAt` window (`offerStatus()` in `productOffer.ts`). For packages, `priceCents` is the full price and `discountPriceCents` the package price.
- The store API is generic: `upsert(collection, row)`, `patch(collection, ids, fn)` (stamps `updatedAt`), `remove(collection, id)`. To add a collection, add it to `AdminRows` in `store.tsx`; don't write per-collection functions.
- Each `*Admin.tsx` editor follows the same pattern: `useAdminStore()` for data, a `draft` state for the open form, and the shared pieces from `admin/fields.tsx` (`AdminField`, `AdminInput`, …, `adminButton`), `admin/list.tsx` (`AdminTable`, `AdminFormActions`) and `admin/bulk.tsx` (`useRowSelection`, `SelectAllRow`, `SelectRowCell`, `useBulkFlag`). Confirm deletes with `AdminConfirmModal`. Copy an existing editor (`ServicesAdmin` is the simplest) rather than building a new pattern.
- List pages put everything above the table in `AdminToolbar` (`admin/toolbar.tsx`): title, Add, search, a **Filters** menu and an **Actions** menu. Describe filters as `FilterDef[]` (option lists in `admin/filters.ts` / `productFilters.ts`) and bulk actions as `ActionDef[]` (`needsSelection` greys them out until rows are ticked). Don't put filters in table headers or add panels above the table. Tables keep every size; hide less important columns on small screens with header/cell classes like `hidden md:table-cell`, and repeat key status under the name with the matching `…:hidden` class.
- Image inputs use `AdminImageField` (URL, gallery or upload, with preview). Uploads are compressed in the browser by `src/lib/admin/imageCompression.ts` (any format the browser can decode, plus HEIC via a lazily loaded `heic2any`; max 25 MB in; resized to 1600px and re-encoded as WebP aiming for ≤300 KB, which also strips EXIF/GPS), then stored by `imageLibrary` (`src/lib/admin/imageLibrary.ts`) in the public `images` Storage bucket, listed in the `images` table. Records only store the public URL. The bucket enforces 2 MB and WebP/JPEG/PNG server-side; keep those in step with `MAX_OUTPUT_BYTES` and the encoder.
- Validation helpers in `src/lib/admin/validation.ts` return a message string or `undefined` (`"Name is required."`). Collect them into `FieldErrors` with `compactErrors`.

### Domain helpers

- Money is stored as integer cents (`priceCents`, `discountPriceCents`). Use `src/lib/admin/money.ts` for parsing, `formatEuro` (`en-IE`, EUR) and discounts. Never do float euro maths inline.
- Slugs come from `slugify` / `uniqueSlug` in `src/lib/admin/slug.ts`.
- Category links come from `categoryHref(slug)`, and the header's Products menu is built from `categories`. Don't hand-write `/products/<slug>` paths.
- Firearm categories (`rifles`, `shotguns`) are special-cased only through `isFirearmCategory` / `FIREARM_CATEGORY_SLUGS` (list layout, no product images).
- Catalogue products have no ids, so offers are matched to products by title: always compare with `sameTitle()`. Offer category labels map to categories through `OFFER_CATEGORY_SLUGS`. 
- Page photos that don't belong to a category, offer or course entry live in `pageImages`. Don't inline image URLs in components.
- Unfinished features are hidden with the switches in `src/lib/features.ts` (`SHOW_COURSE`, `SHOW_CONTACT_PAGE`; import them from `@/lib/site`). While a switch is off, its links are hidden and `next.config.ts` redirects its pages to the home page (temporary 307). Keep that file import-free: `next.config.ts` reads it. The course pages are also switched off by their folder name, `src/app/(site)/_course` (private folders aren't routed); to launch the course, rename it to `course` and set `SHOW_COURSE = true`.
- Course features that aren't built yet say so in the copy ("Preview", "Placeholder film"). Keep that wording until the real feature ships. Use `COURSE_PASS_PERCENT` and `courseEnrolmentOffer` rather than writing the pass mark or price into copy.

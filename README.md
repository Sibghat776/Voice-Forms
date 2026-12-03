# Voice Forms

Event registration and form management for the **Voice of Private Schools Association (VPSA)**. Voice Forms pairs a public, mobile-first registration experience with a password-only admin workspace for building forms, following responses, and exporting data.

The seeded event is **Principals' Convention 2026**, open at `https://voice-forms.vercel.app/f/principals-convention-2026`.

## Stack

- Next.js 16 App Router, React 19, TypeScript (strict), Tailwind CSS 4
- MongoDB via Mongoose 9, with a cached serverless connection
- Zod 4 for validation, Motion for animation, Recharts for charts, dnd-kit for the form builder
- `@react-pdf/renderer` for PDF documents, `qrcode` for share QR codes
- Vitest, Testing Library, `mongodb-memory-server`, `pdf-lib`/`unpdf` for PDF assertions

## Getting started

Requirements: Node.js 22.x and a MongoDB connection string (MongoDB Atlas or a local server).

```bash
npm install
cp .env.example .env.local
# edit .env.local
npm run dev
```

Open `http://localhost:3000` for the public site and `http://localhost:3000/admin` for the admin sign-in.

### Environment variables

Only two variables are used. Production builds do not require them; runtime requests report a clear configuration error when they are missing.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string. Production uses database `voice_forms`; every other environment uses `voice_forms_dev`. |
| `ADMIN_PASSWORD` | The single admin password. Session IDs, CSRF secrets, receipt tokens, and IP hashes are derived from it with HKDF-SHA-256; changing it invalidates existing sessions and receipt links. |

Use a long, unique `ADMIN_PASSWORD` (16+ characters). There are no other secrets, API keys, or services to configure.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Production build (also validates types). |
| `npm start` | Serve the production build. |
| `npm run lint` | ESLint with the Next.js and React Compiler rule sets. |
| `npm run typecheck` | `tsc --noEmit` in strict mode. |
| `npm test` | Run the Vitest suite once (unit, security, database, PDF). |
| `npm run test:watch` | Vitest in watch mode. |
| `npm run test:e2e` | Run the Playwright walkthrough against a running app on port 3000. |
| `npm run format` | Format with Prettier. |

## Features

### Public experience

- Landing page with one large pressable card per open form, a subtle tilt/shine interaction, and an empty state.
- Public form at `/f/[slug]` with draft, scheduled, closed, and response-limit states.
- All field types: short/long text, email, phone (with country code), number, date, time, radio, checkbox group, select, consent, rating, file/image upload, signature, section headings, and repeaters.
- Conditional visibility, per-field validation, required markers, and a completion progress bar.
- Client-side image compression to roughly 300 KB; uploads are stored as base64 in MongoDB after server-side magic-byte checks.
- Success screen with reference number, confetti, receipt PDF, "add another response", and WhatsApp share.
- Honeypot, minimum completion time, per-IP rate limits, duplicate-answer checks, and a 4.5 MB request cap.

### Admin

- Password-only login with HttpOnly signed session cookies, CSRF protection, idle timeout, database-backed revocation, and lockout after repeated failures.
- Four-section admin: Overview, Forms, Responses, and Activity.
- Overview with four KPI cards, a Summary/Insights switch, responses over time, status split, daily heatmap, conversion funnel, organogram, and recent responses. Each widget has its own error boundary and skeleton.
- Forms manager with event filtering, duplicate, publish/close, and a share dialog with QR code, copy link, WhatsApp, and public preview.
- Form maker with drag-and-drop fields, field/form/design property tabs, conditional logic, repeaters, templates, theme colours, live preview, autosave, and undo/redo.
- Responses manager with search, event/form/status/date filters, sorting, pagination, bulk status updates, bulk delete, detail drawer, admin notes, per-response PDF, print, WhatsApp, and one filtered PDF report.
- Activity timeline backed by audit logs.
- 30-second in-memory stats cache, cleared whenever a response changes.

### PDFs

1. **Single response** — full A4 registration form with stamp/signature images, reference number, and event branding.
2. **Bulk report** — cover page, summary, then a paginated landscape table with repeated headers, page numbers, QR code, logo, and clickable WhatsApp links.
3. **Receipt** — one-page confirmation for the submitter with reference number and QR code.

Receipt downloads require a signed, time-limited token; there is no public enumeration of responses.

## How it works

- `src/lib/config.ts` — canonical URL (`https://voice-forms.vercel.app`), palette, environment parsing, database name, and session constants. This is the only place the domain appears in application code.
- `src/lib/form-schema.ts` — field definitions and runtime schemas, answer normalisation, image magic bytes, visibility, and progress.
- `src/lib/seed.ts` — idempotent seed guarded by a `Meta` flag; safe to call on every cold start. Seeding never overwrites existing content and never recreates deleted seed data.
- `src/lib/auth.ts`, `tokens.ts`, `edge-session.ts`, `src/proxy.ts` — HKDF key derivation, HMAC session cookies, CSRF, and edge-safe session checks. Protected layouts still verify the session in MongoDB.
- `src/lib/pdf/*` — document layouts and render helpers. Fonts and the logo are bundled read-only assets listed in `outputFileTracingIncludes`.
- `src/app/api/*` — Route Handlers for public submission, receipts, QR codes, auth, admin data, analytics, exports, health, and audit activity.
- `src/components/admin/builder/*` — the form maker state machine and canvas.

### Data model

| Collection | Purpose |
| --- | --- |
| `events` | Convention metadata, venue, dates, organogram partners. |
| `forms` | Fields, theme, settings, status, publish window, response limit. |
| `submissions` | Answers, uploaded files, reference number, status, notes, request metadata. Unique `(formId, refNo)` index. |
| `counters` | Per-form atomic sequence for reference numbers. |
| `formevents` | Privacy-light funnel events (view, start, submit, receipt). |
| `ratelimits` | Fixed-window counters with a TTL index. |
| `auditlogs` | Admin actions for the activity page. |
| `sessions` | Hashed session IDs, CSRF token, expiry, last seen. |
| `metas` | Seed and migration flags. |

## Deployment (Vercel)

See [DEPLOY.md](./DEPLOY.md) for the complete first-deploy checklist.

1. Import the repository into Vercel; the framework preset is Next.js, no build overrides are needed.
2. Set `MONGODB_URI` and `ADMIN_PASSWORD` for Production (and Preview if desired).
3. Deploy. The app seeds the convention event/form on first request in an empty database.
4. Verify `https://voice-forms.vercel.app/api/health`, then sign in at `/admin`.

Security headers, CSP, and HSTS are configured in `next.config.ts`. No writes are made to the filesystem at runtime, so the app is safe on Vercel's read-only lambdas.

## Testing

```bash
npm test
```

The suite covers field validation and visibility, image magic bytes, session/CSRF/rate-limit helpers, PDF page layout and links, seed idempotency, atomic counters, unique reference numbers, stats aggregation/cache, WCAG AA colour tokens, and audit entries. Database tests use an in-memory MongoDB and never touch a real database.

`npm run test:e2e` drives a production build through admin sign-in, dashboard, form creation, publish, public submission with a stamp and signature, response review, status change, both PDF downloads, WhatsApp share, and sign-out. It expects `http://localhost:3000` and writes screenshots to `screenshots/`.

## Operational notes

- Change the admin password to revoke all sessions and receipt links at once.
- There is no password recovery. Keep `ADMIN_PASSWORD` in a secret manager.
- Uploaded images live in MongoDB documents, so keep individual images small (the client compresses them).
- Back up the production database with Atlas snapshots before large exports or migrations.

## Ownership

Built for the Voice of Private Schools Association. The application code is maintained by the association's web team. Content, event dates, and contact details are owned by VPSA.

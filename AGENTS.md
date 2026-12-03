<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Voice Forms — agent notes

## Ground rules

- **Only two environment variables exist:** `MONGODB_URI` and `ADMIN_PASSWORD`. Do not add required env vars. Any signing material must be derived with HKDF from `ADMIN_PASSWORD` (see `src/lib/tokens.ts`).
- **The only production domain is `https://voice-forms.vercel.app`.** It lives in `SITE.canonicalUrl` in `src/lib/config.ts`. Do not hardcode it anywhere else.
- **Never write to disk at runtime.** Uploaded images are compressed client-side, validated as base64 with magic bytes, and stored in MongoDB. The only filesystem reads are bundled assets (fonts, `public/logo.png`).
- **Database selection is automatic:** `voice_forms` in production, `voice_forms_dev` otherwise. Tests must use `mongodb-memory-server` and must never point at a real database.
- **Keep the seed idempotent.** `ensureSeeded()` is guarded by a `Meta` flag; it must not recreate content deleted after the first run, and it must not overwrite admin edits.

## Verification

Run these before claiming a change is complete:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

All four must pass. `npm run build` is the only reliable check for App Router route/type issues and for PDF font tracing. When touching PDFs, run `tests/pdf.test.tsx`; it asserts page counts, repeated headers, links, images, and extracted text.

## Conventions

- TypeScript strict mode. Import server models from `@/models`; never import server-only modules into client components.
- Route Handlers live under `src/app/api`, return JSON via `src/lib/api.ts`, and must call `requireAdmin`/CSRF checks for admin mutations.
- Validation runs on both client and server. Server validation is authoritative; reuse Zod schemas from `src/lib/form-schema.ts`.
- Use `SITE`, `PALETTE`, and session constants from `src/lib/config.ts` instead of literals.
- Web fonts are bundled as WOFF2 in `src/app/layout.tsx`; PDFs use the TTF copies through `src/lib/pdf/fonts.ts`. Adding a font means adding both formats under `src/assets/fonts` and keeping the TTF in `outputFileTracingIncludes` (`next.config.ts`).
- The form builder's state lives in `src/components/admin/builder/builder.tsx`; keep the undo/redo document model and autosave contract intact. Saves are serialized through `saveQueueRef` so publish cannot race the first create.
- Test files live in `tests/` and run with Vitest. Do not weaken security assertions to make a test pass.

## Things that look odd on purpose

- `react-hooks/set-state-in-effect` is disabled because admin screens load data with effects and then set state.
- `jsx-a11y/alt-text` is disabled for `src/lib/pdf/*` only; react-pdf `Image` components do not use DOM `alt`.
- Session cookies are opaque `sid.exp.sig` values; `src/proxy.ts` checks signature and expiry at the edge, while the protected layout re-checks the session record, revocation, and idle timeout against MongoDB.
- Public form submissions require a same-origin `Origin` in production. Non-production requests without an `Origin` are allowed so server-side tests and tools work.

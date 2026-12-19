# VisaMOTION365 — Global Visa & Immigration Agency CRM

Next.js (App Router) + PostgreSQL (Drizzle ORM) + Tailwind CSS.

## First run
1. `npx drizzle-kit push` (creates the schema), then `npm run build && npm start`.
2. Open the app — the one-time `/setup` screen creates the Super Admin. Roles, the 7 country workspaces, visa categories and document checklists are seeded automatically (no demo applicants or fake data).
3. Staff create clients/applicants; clients can sign in at `/login` (or self-register at `/register`) to use the client portal at `/portal`.

## Security model
- scrypt password hashing, DB-backed sessions in HttpOnly cookies, login throttling.
- Role-based permissions stored in the `roles` table (editable by Super Admin in Admin Control Center). Every page and server action re-checks permissions server-side; clients can only reach their own applicants/applications.
- Documents live in the private `.storage/` directory (never in `/public`) and are delivered only through `/api/files/:id` with a session, per-applicant access check and a time-limited HMAC-signed URL. Upload type + magic-byte validation, 20 MB cap.
- Passport numbers are masked everywhere; revealing requires `passport.reveal` and is audit-logged.
- Audit log for logins, status changes, document access/review, exports, and administration.
- Application statuses are only ever changed manually by authorised staff; submission/decision statuses require recorded evidence. Nothing is auto-submitted or auto-approved.

Persist `.storage/` (volume) in production and set `AUTH_SECRET`.

## Deployment (Vercel + Supabase)

Live: https://visamotion365-crm.vercel.app — repo: https://github.com/Nasim8499/visamotion365-crm

- The project is linked to the Vercel Git integration: every push to `main` builds and deploys.
- Database: Supabase Postgres provisioned through the Vercel Marketplace. The integration injects
  `POSTGRES_URL` (pooled), `POSTGRES_URL_NON_POOLING`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`.
  `src/db/index.ts` accepts `DATABASE_URL` or any of those, and strips libpq `sslmode` hints before
  configuring TLS on the pool.
- `npm run build` runs `node scripts/migrate.mjs` first, so the schema in `drizzle/` is applied on every
  deployment (idempotent). Run `npm run migrate` manually if you prefer.
- `AUTH_SECRET` is set in the Vercel project (production + preview) and signs the time-limited document URLs.
- Serverless hosts cannot persist `./.storage`. On Vercel the private vault writes to `/tmp/.storage`
  (ephemeral). Attach object storage before using the document vault in production.

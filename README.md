# Al Mehdi Public School — website and school management system

Public website, office administration, and teacher, student and parent portals for a
Punjab Education Foundation (PEF) affiliated school where education is free. There is no fee or payment module by design.

## Run it on this computer
Needs Node.js 22+ and PostgreSQL 16 binaries (`brew install postgresql@16`).

```bash
npm install
cp .env.example .env          # if .env does not exist; set SUPER_ADMIN_PASSWORD
npm run db:start              # private database in .pgdata on port 5439
npm run db:deploy             # create tables
npm run db:seed               # first Super Admin, grading scale, basic lists
npm run dev                   # http://localhost:3000
```
Office sign-in: `/admin/login` with `SUPER_ADMIN_USERNAME` / `SUPER_ADMIN_PASSWORD` from `.env`. You must change the password at first sign-in.

### Try it with fictional data
```bash
npm run db:demo               # (re)creates the separate almehdi_demo database
npm run dev:demo
```
Accounts: `superadmin`, `office`, `teacher1`, `student1`, `parent1` — password `Demo-pass-2026`.
Demo screens carry a "DEMO DATA" banner. The demo script refuses to write to any database not ending in `_demo` or `_test`.
The demo shares the `storage/` folder for uploads, so do not upload real documents while using it.

## Tests
```bash
npm run build && npm run test && npm run test:e2e
```
Both suites rebuild the disposable `almehdi_test` database. Run `npx playwright install chromium` once first.

## Layout
| Path | Contents |
|---|---|
| `src/app/(site)` | public website |
| `src/app/admin`, `teacher`, `student`, `parent` | dashboards |
| `src/app/actions` | every change to data (each checks permission) |
| `src/lib/services` | business rules and record-level access |
| `src/lib/resources.tsx` | configuration of the simple record screens |
| `prisma/` | schema, migrations, seed |
| `docs/` | [plan](docs/PLAN.md) · [admin guide](docs/ADMIN_GUIDE.md) · [deployment](docs/DEPLOYMENT.md) |

## Known limitations
- No connection to PEF's online systems; PEF formats must be confirmed by the school and configured.
- Interface is English. PDF reports cannot print Urdu script (screen, Excel and browser printing can).
- No SMS or WhatsApp sending. Email is used only for password reset, and only if SMTP is configured (not tested against a real mail server).
- The Content Security Policy allows inline scripts, which Next.js requires without per-request nonces.
- A signed-in user opening a page they may not see gets a "Page not found" screen with HTTP status 200 (streaming). No data is sent.
- Lists are paginated; some reports and the promotion screen load a whole school or section at once, which suits a single school.
- `npm audit` reports advisories in transitive packages of the Prisma command-line tool and related dependencies; review before going live.
- Deletion of old inquiries, messages and withdrawn-student files is manual; agree a retention period.

## Design

Colours, type and shared styles are tokens in `src/app/globals.css`: ink navy, marigold, teal and warm ivory, with Newsreader for headings and Plus Jakarta Sans for text. Stock photos and their sources are in `public/photos/CREDITS.md`; the office can replace each one from the website settings. Browser tests run against the production build, so run `npm run build` before `npm run test:e2e`.


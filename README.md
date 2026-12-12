# CGPA Calculator

A Next.js (App Router) + TypeScript + Tailwind CSS + Prisma (PostgreSQL) web application for university students to calculate single-semester GPAs and cumulative CGPAs, manage semester history, and download formatted PDF and Word (`.docx`) academic reports.

## Tech Stack

- **Framework:** Next.js (App Router), React, TypeScript
- **Styling:** Tailwind CSS
- **Database:** PostgreSQL (Neon) with Prisma ORM
- **File Storage:** Vercel Blob (`@vercel/blob`) for optional profile photos
- **Authentication:** `bcrypt` password hashing + HMAC-SHA256 signed HTTP-only session cookies + route protection (`proxy.ts`) + PostgreSQL-backed rate limiting (`LoginAttempt`)
- **Document Exports:** `pdf-lib` (`.pdf`) and `docx` (`.docx`), generated in-memory on the Node.js runtime
- **Testing:** Vitest

## Grade Scale & Formulas

Grade points live exclusively on the backend in `lib/config.ts`:

- `A = 5`, `B = 4`, `C = 3`, `D = 2`, `E = 1`, `F = 0`

Formulas (`lib/calculator.ts`):

- **Course Quality Points** = `Credit Unit × Grade Point`
- **Semester GPA** = `Total Quality Points for Semester / Total Credit Units for Semester`
- **Cumulative CGPA** = `(Previous Total Quality Points + Current Total Quality Points) / (Previous Total Credit Units + Current Total Credit Units)`

All calculations truncate GPA and CGPA to 2 decimal places without rounding/approximation (e.g., `4.666666666` becomes `4.66`), while CGPA is always computed from stored total quality points and total credit units.

## Setup & Running Locally

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Required variables:
- `DATABASE_URL` — Neon PostgreSQL pooled connection string
- `DIRECT_URL` — Neon PostgreSQL direct (unpooled) connection string for migrations
- `SESSION_SECRET` — At least 32 random hex characters (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- `BLOB_READ_WRITE_TOKEN` — Vercel Blob read/write token (required when uploading profile photos)

### 3. Apply database migrations & generate Prisma Client

```bash
npx prisma migrate deploy
npx prisma generate
```

### 4. Seed demo data (optional)

Creates one demo student account with two sample semesters (`Year 1 - 1st Semester` and `Year 1 - 2nd Semester`):

```bash
npm run prisma:seed
```

**Demo Credentials:**
- **Full Name:** `Demo Student`
- **Password:** `demo1234`

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Deploying to Vercel

This project is configured for **Vercel's free Hobby plan** with zero runtime writes to the local filesystem:

1. **Create a Neon PostgreSQL database:**
   - Create a project on [Neon](https://neon.tech) and copy both the **pooled** connection string (`DATABASE_URL`) and the **direct/unpooled** connection string (`DIRECT_URL`).
2. **Create a Vercel Blob store:**
   - In your Vercel project dashboard, go to **Storage → Create Database → Blob** and attach it to your project so `BLOB_READ_WRITE_TOKEN` is provisioned.
3. **Configure Environment Variables in Vercel:**
   - Add `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET` (a strong 64-char hex secret), and `BLOB_READ_WRITE_TOKEN` for Production/Preview environments.
4. **Deploy:**
   - Push the repository to GitHub/GitLab/Bitbucket and import it into Vercel.
   - `package.json` runs `postinstall` (`prisma generate`) and `build` (`prisma generate && prisma migrate deploy && next build`), automatically applying PostgreSQL migrations during deployment.
   - Both `/api/records/[recordId]/pdf` and `/api/records/[recordId]/docx` run on `export const runtime = "nodejs"` and generate documents entirely in memory.

## Running Tests & Checks

```bash
npm test          # Run Vitest unit test suite
npm run lint      # Run ESLint
npx tsc --noEmit  # Run TypeScript typecheck
npx next build    # Run Next.js production build locally without running remote migrations
```

## Project Structure

- `app/` — App Router pages and API routes (`/`, `/sign-in`, `/dashboard`, `/select`, `/calculate`, `/results/[recordId]`, `/history`, `/api/auth/*`, `/api/records/*`)
- `components/` — Client/server UI components (`SignUpForm`, `SignInForm`, `SemesterSelector`, `CourseInputForm`, `HistoryList`, `DownloadPdfButton`, `ToastProvider`, `AppHeader`, `Breadcrumbs`)
- `lib/config.ts` — Backend-only grade point mapping (`A=5..F=0`)
- `lib/calculator.ts` — Pure GPA/CGPA calculation functions
- `lib/recalculate.ts` — Shared helper to recalculate all chronologically later semesters on update/delete
- `lib/auth.ts`, `lib/session-token.ts`, `lib/rate-limit.ts`, `lib/uploads.ts`, `lib/validation.ts`, `lib/course-validation.ts` — Stateless session cookies, PostgreSQL-backed `LoginAttempt` rate limiting, Vercel Blob uploads, and validation
- `lib/pdf-report.ts`, `lib/docx-report.ts`, `lib/report-data.ts` — In-memory PDF and `.docx` report generators
- `prisma/` — PostgreSQL schema, migrations, and `seed.ts`

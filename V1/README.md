# IETM — Interactive Electronic Technical Manual

A modern, full-stack **Interactive Electronic Technical Manual** platform built for
**TechFLUENT Solutions Pvt Ltd**. It implements an S1000D-inspired content model with
interactive data modules, fault isolation, an illustrated parts catalog, full-text search,
role-based access control, and collaboration features.

## Tech stack

| Layer     | Technology |
|-----------|------------|
| Backend   | NestJS 11, Prisma 6, PostgreSQL, Passport JWT, Swagger |
| Frontend  | React 19, Vite 6, TypeScript, Tailwind CSS v4, TanStack Query, React Router 7 |
| Database  | PostgreSQL (local) |

## Features

- **Publications & Data Modules** — S1000D-style hierarchical content (tree TOC) with
  Data Module Codes (DMC), issue/version tracking and lifecycle status.
- **Interactive content** — structured blocks: headings, paragraphs, warnings/cautions/notes,
  procedures with sub-steps, tables, figures and cross-references.
- **Interactive Fault Isolation** — guided troubleshooting as a decision graph
  (questions → actions → causes → resolution) the technician steps through.
- **Illustrated Parts Catalog (IPC)** — figures with clickable hotspots linked to a master parts
  list (part number, NSN, CAGE code, manufacturer).
- **Full-text search** — PostgreSQL `tsvector`-based search across all module content with snippets.
- **RBAC** — `ADMIN`, `AUTHOR`, `REVIEWER`, `VIEWER` roles enforced via JWT guards.
- **Collaboration** — bookmarks and per-module annotations.
- **Version history** — automatic content snapshots on every edit.
- **Audit trail & admin console** — user management and activity log.
- **Customization** — organization name, brand color, footer, reading font, and feature
  switches (search, parts, media, bookmarks, annotations, glossary, print) saved for the
  whole deployment.
- **Faster authoring** — content templates, paste-from-text, tables, cross-references,
  generated data module codes, and module duplication.

## Customization

Sign in as an administrator and open **Administration → Customization**. Changes apply to
every user: product name, colors, which areas of the manual are available, and how new
data modules are started. Turn off **Demo accounts on the sign-in page** before a customer
deployment.

New data modules can start from a template that matches the module type (description,
procedure, checklist, wiring, parts, fault). Inside the editor, **Paste text** converts
headings, notes, lists, numbered steps, and Markdown tables into content blocks.

## Project structure

```
IETM/
├── backend/          NestJS API + Prisma
│   ├── prisma/        schema.prisma, seed.ts, migrations
│   └── src/           auth, users, publications, data-modules, search,
│                      media, ipc, faults, collaboration, dashboard
└── frontend/         React + Vite SPA
    └── src/           pages, components, lib (api, auth, ui, branding)
```

## Prerequisites

- Node.js 20+ (tested on Node 25)
- PostgreSQL 16+ running locally on `localhost:5432`

## Setup

1. **Database** — the app expects a database named `ietm`. Create it if needed:

   ```sql
   CREATE DATABASE ietm;
   ```

   Connection string lives in `backend/.env` (`DATABASE_URL`). Default:
   `postgresql://postgres:password@localhost:5432/ietm`

2. **Install dependencies** (from the repo root, npm workspaces):

   ```bash
   npm install --workspaces
   ```

3. **Apply schema & seed sample data**:

   ```bash
   cd backend
   npx prisma migrate deploy   # or: npx prisma migrate dev
   npx prisma generate
   npx ts-node prisma/seed.ts
   ```

## Running

From the repo root you can run both apps together:

```bash
npm run dev
```

Or individually:

```bash
# Backend → http://localhost:3000/api  (Swagger at /api/docs)
cd backend && npm run dev

# Frontend → http://localhost:5173
cd frontend && npm run dev
```

The Vite dev server proxies `/api` and `/uploads` to the backend.

## Demo accounts

| Role   | Login | Password |
|--------|-------|----------|
| Admin  | `admin@techfluent.in` | `admin123` |
| Author | `author@ietm.local`   | `author123` |
| Viewer | `viewer@ietm.local`   | `viewer123` |

## API documentation

Interactive Swagger/OpenAPI docs are available at **http://localhost:3000/api/docs**.

## Useful scripts (root)

| Command | Description |
|---------|-------------|
| `npm run dev` | Run backend + frontend together |
| `npm run build` | Build both apps |
| `npm run db:migrate` | Run Prisma migrations |
| `npm run db:seed` | Seed sample data |
| `npm run db:studio` | Open Prisma Studio |

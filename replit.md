# Workspace

## Overview

Arabic RTL Educational Analysis System (نظام تحليل نتائج الطلاب) - A comprehensive school platform for analyzing pre/post test results from Microsoft Forms Excel exports. Built for Saudi Arabian schools with full Arabic RTL support.

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Charts**: Recharts
- **PDF Generation**: html2pdf.js (client-side)
- **ZIP/Download**: JSZip + file-saver
- **File Parsing**: xlsx (SheetJS)
- **File Upload**: multer (server-side)
- **Font**: Google Fonts Cairo
- **Animations**: framer-motion

## Architecture

### Frontend (artifacts/arabic-website)
- **Dashboard** (`/`) - Stats overview, recent imports, warnings, quick actions
- **Import Wizard** (`/import`) - 3-step process: Upload Excel → Map Fields → Process
- **Students** (`/students`) - Searchable/filterable student table with pre/post scores
- **Classrooms** (`/classrooms`) - Grid of classroom cards
- **Class Comparison** (`/classrooms/:classId`) - Saudi ministry format report with charts
- **Export** (`/export`) - PDF/ZIP export with class selection and folder structure options
- **Settings** (`/settings`) - Report template customization (school info, colors, toggles)

### Backend (artifacts/api-server)
Routes under `/api`:
- `POST /upload` - Multipart file upload (multer)
- `GET/DELETE /batches`, `GET /batches/:id`, `PUT /batches/:id/mapping`, `POST /batches/:id/process`
- `GET /students`, `GET /students/:id`
- `GET /classrooms`, `GET /classrooms/:id/stats`, `GET /classrooms/:id/comparison`
- `GET /comparison/all`
- `GET /dashboard/stats`, `GET /dashboard/recent-batches`, `GET /dashboard/warnings`
- `GET/PUT /report-template`
- `GET /responses`

### Database Tables
- `import_batches` - Uploaded file metadata, parsed columns, raw data, mapping
- `classrooms` - Class groups linked to batches
- `students` - Student records with class and batch associations
- `responses` - Individual test responses (pre/post) with scores
- `report_templates` - Report customization settings (school name, colors, patterns)

### Shared Libraries
- `lib/api-spec` - OpenAPI specification
- `lib/api-client-react` - Generated React Query hooks (Orval)
- `lib/api-zod` - Generated Zod validation schemas (Orval)
- `lib/db` - Drizzle schema and database connection

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Design System

- **Colors**: Deep teal (#0d4f4f) primary, gold (#c8a951) secondary
- **Direction**: RTL throughout
- **Font**: Cairo (Arabic Google Font)
- **Theme**: Professional school administration aesthetic
- **Status badges**: Green (تحسن/improved), Red (تراجع/declined), Gray (مستقر/stable)

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

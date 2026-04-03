# Workspace

## Overview

Arabic RTL Educational Analysis System (نظام تحليل نتائج الطلاب) - A comprehensive school platform for analyzing pre/post test results from Microsoft Forms Excel exports. Built for Saudi Arabian schools with full Arabic RTL support. Supports Microsoft Entra ID (Azure AD) authentication for direct data import from OneDrive/SharePoint.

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
- **Auth**: @azure/msal-node (Microsoft Entra ID / Azure AD)
- **Session**: express-session (server-side sessions)

## Architecture

### Frontend (artifacts/arabic-website)
- **Login** (`/login`) - Microsoft Entra ID login, Azure AD config status display
- **Dashboard** (`/`) - Stats overview, recent imports, warnings, quick actions
- **Data Sources** (`/sources`) - 7 access paths: OneDrive, SharePoint, Group Forms, Collaborator, Excel Upload, Power Automate, Link Validation
- **Import Wizard** (`/import`) - 3-step process: Upload Excel → Map Fields → Process
- **Students** (`/students`) - Searchable/filterable student table with pre/post scores
- **Classrooms** (`/classrooms`) - Grid of classroom cards
- **Class Comparison** (`/classrooms/:classId`) - Saudi ministry format report with charts, individual student reports
- **Export** (`/export`) - PDF/ZIP export with class selection and folder structure options
- **Onboarding Wizard** (`/onboarding`) - Tenant admin setup checks for Microsoft 365 integration
- **Permission Diagnostics** (`/diagnostics`) - Comprehensive permission and connectivity diagnostics
- **Audit Logs** (`/audit-logs`) - System activity log viewer
- **Settings** (`/settings`) - Report template customization (school info, colors, toggles)

### Auth Context
- `AuthProvider` wraps the app, provides `useAuthContext()` hook
- `useAuth` hook manages login/logout/status via `/api/auth/*` endpoints
- Login page shown at `/login` (full-screen, outside Layout)
- Sidebar shows user info when authenticated, login button when not

### Backend (artifacts/api-server)
Routes under `/api`:

**Auth routes** (direct fetch, not in OpenAPI):
- `GET /auth/status` - Check Azure AD configuration
- `GET /auth/login` - Get Microsoft login URL
- `GET /auth/callback` - OAuth callback handler
- `POST /auth/logout` - Logout
- `GET /auth/me` - Current user info
- `GET /auth/tenant-info` - Tenant diagnostics (OneDrive, SharePoint, Graph checks)

**Microsoft Graph routes** (direct fetch, not in OpenAPI):
- `GET /graph/files` - List OneDrive files
- `GET /graph/sharepoint-sites` - List SharePoint sites
- `GET /graph/site-files/:siteId` - List site files
- `POST /graph/import-workbook` - Import Excel workbook from OneDrive/SharePoint
- `GET /graph/groups` - List Microsoft 365 groups
- `GET /connected-sources` - List connected data sources
- `GET /audit-logs` - List audit log entries

**Core API routes** (OpenAPI/codegen):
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
- `microsoft_identities` - Microsoft Entra ID user records (tokens, tenant info)
- `connected_sources` - OneDrive/SharePoint connected file sources
- `audit_logs` - System activity audit trail

### PDF Reports
- **Class Report** (`PdfReport.tsx`) - Full classroom comparison with Saudi ministry format header/footer, charts, student table, recommendations
- **Student Report** (`StudentPdfReport.tsx`) - Individual student report with circular score gauges, class comparison chart, performance levels, recommendations, teacher/parent notes sections
- Both reports share common `ReportHeader` and `ReportFooter` components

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

## Environment Variables

- `DATABASE_URL` - PostgreSQL connection string (auto-provided)
- `SESSION_SECRET` - Express session secret
- `AZURE_CLIENT_ID` - Microsoft Entra ID application client ID (required for auth)
- `AZURE_CLIENT_SECRET` - Microsoft Entra ID application client secret (required for auth)
- `AZURE_TENANT_ID` - Azure AD tenant ID (optional, defaults to "common")

## Design System

- **Colors**: Deep teal (#0d4f4f) primary, gold (#c8a951) secondary
- **Direction**: RTL throughout
- **Font**: Cairo (Arabic Google Font)
- **Theme**: Professional school administration aesthetic
- **Status badges**: Green (تحسن/improved), Red (تراجع/declined), Gray (مستقر/stable)
- **Performance levels**: متفوق (90%+), متقدم (75%+), متمكن (60%+), مقبول (50%+), يحتاج دعم (<50%)

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

# Waslo v2 (`waslomenu`) — Project Context

**Waslo v2** is a multi-tenant **Table Hospitality Hub & E-Menu** Progressive Web App (PWA) for restaurants. Customers scan a table QR code to open a restaurant's branded hub (digital menu, loyalty stamps, Wi-Fi credentials, Google review link, feedback, and table games), while restaurant owners and a super-admin manage menus, stock, QR styling, and tenant settings.

## Tech Stack
- **Frontend**: React 18, TypeScript, Vite 5 (`tsc -b && vite build`)
- **Styling & UI**: Tailwind CSS 3, Radix UI (`dialog`, `switch`, `tabs`), `vaul` (drawers), `lucide-react`, `sonner` (toasts)
- **State & Persistence**: Zustand 5 with `persist` middleware (local-first) + optional cloud sync
- **Database**: Neon PostgreSQL via `@neondatabase/serverless` (`src/lib/neonDb.ts`, schema in `sql/schema.sql`)
- **Media Storage**: S3-compatible object storage via `@aws-sdk/client-s3` (`src/lib/objectStorage.ts`) with client-side WebP compression (`src/utils/imageCompressor.ts`) and data-URL fallback
- **QR**: `qr-code-styling` & `qrcode.react` (generation), `jsqr` (scanning)
- **Deployment**: Vercel (`vercel.json` SPA rewrites + service worker/asset cache headers), PWA (`public/manifest.webmanifest`, `public/sw.js`)

## Routing (`src/App.tsx`)
Client-side routing via `window.location.pathname`:
- `/` (default): **Owner Portal** — `OwnerLoginView` -> `OwnerOnboardingView` (if `onboardingCompleted === false`) -> `OwnerApp`
- `/hub` or `/menu/<slug>?table=<num>`: **Customer Table Hub** — `CustomerHubView` (resolves tenant by `slug`, defaults table to `04`)
- `/farook`: **Super Admin Portal** — `SuperAdminApp` (tenant CRUD, status toggle, impersonation)

## Key Directories & Files
- `src/types/waslo.ts`: Core domain types (`RestaurantTenant`, `HubConfig`, `MenuItem`, `MenuCategory`, `LoyaltyProfile`, `FeedbackEntry`, `AuditLogEntry`, `SelectedOrderItem`)
- `src/store/useWasloStore.ts`: Central Zustand store managing tenants, auth, menu/stock CRUD, loyalty, feedback, audit logs, and async Neon sync
- `src/data/seedData.ts`: Initial seed restaurant data (`SEED_RESTAURANTS`)
- `src/lib/neonDb.ts`: Neon SQL client (`VITE_NEON_DATABASE_URL`) for hydrating and syncing `restaurants`, `menu_items`, `loyalty_profiles`, and `feedback_entries`
- `src/lib/objectStorage.ts`: WebP compression (<80KB) and S3 upload (`VITE_S3_ENDPOINT`, `VITE_S3_ACCESS_KEY_ID`, `VITE_S3_SECRET_ACCESS_KEY`, `VITE_S3_REGION`, `VITE_S3_BUCKET`)
- `src/components/customer/`: `CustomerHubView`, `CustomerMenuSheet`, `TableGamesSheet`
- `src/components/owner/`: `OwnerApp`, `OwnerLoginView`, `OwnerOnboardingView`, `MenuManager`, `StockToggleGrid`, `HubSettings`, `LoyaltyAndFeedback`, `QrScannerModal`
- `src/components/admin/`: `SuperAdminApp`
- `sql/schema.sql`: PostgreSQL tables (`restaurants`, `menu_items`, `loyalty_profiles`, `feedback_entries`, `activity_logs`)

## Commands & Environment
- `npm run dev` — Start Vite dev server
- `npm run build` — Type-check (`tsc -b`) and build (`vite build`)
- `npm run preview` — Preview production build
- Environment variables: see `.env.example` for Neon variables; `src/lib/objectStorage.ts` also reads `VITE_S3_*` variables for cloud image uploads.

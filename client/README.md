# ShopOS

ShopOS is an offline-first business workspace for small shops. The current dashboard
includes point-of-sale billing, inventory, customer credit (udhaar), supplier purchases,
stock and expiry alerts, and sales reports, with English and Telugu content and local
IndexedDB storage.

## Stack

- React 19, TypeScript (strict mode), and Vite
- React Router
- Dexie for local data
- Express and PostgreSQL for account-scoped business data and offline sync
- Tailwind CSS and shared ShopOS design tokens
- i18next and react-i18next for English and Telugu
- Vitest, Testing Library, and jsdom

The typed plugin registry and feature routes are in place. The existing ShopOS MVP is
being migrated incrementally; its business screens remain JavaScript during this phase.
Zustand and TanStack Query are planned for the upcoming state/data-layer migration and
are not yet wired into the current MVP.
Business data stays available locally while offline. After signing in, products,
customers, bills, sale items, suppliers, purchases, stock adjustments, and the credit
ledger sync with the PostgreSQL database; the dashboard checks for server changes every
five seconds. The inventory includes a 279-item starter catalog, CSV import/export,
category price updates, and editable Telugu names. New catalog products start with zero
stock; enter verified on-hand counts before relying on reorder alerts or stock value.
Loose-item prices are scaled by their catalog unit size, while packaged products use
whole-unit quantities. Starter GST rates and expiry/reorder thresholds are estimates;
verify applicable rates and business-specific thresholds before relying on them.
Use **Add multiple products** in Inventory to enter ten products at once (or add more
rows), then save them as one batch. The batch validates the rows together and queues
each new product for PostgreSQL sync. The light/dark theme button beside the Dukaan
logo remembers the choice on this device.

Checkout saves a bill locally first, then attempts PostgreSQL sync and reports whether
the bill synced or remains queued for the next connection. The dashboard's database
status and sync control can be used to check connection and retry pending changes.
Every bill requires the buyer's name, 10-digit phone number, and email; these details
are stored on that bill, not added to the customer list. Billing shows all active
inventory items, but items without stock or with invalid expiry status cannot be sold.
Returns currently cancel a whole bill; partial returns and refund-method tracking are
not supported. Billing can export and restore a saved bill as JSON; restoration
matches products by SKU or unique name and intentionally excludes customer records.

## Run locally

Configure `server/.env` from `server/.env.example` with a PostgreSQL `DATABASE_URL`
and a session secret of at least 32 characters. Start the API and dashboard in separate
terminals:

```bash
npm --prefix server install
npm --prefix server run dev
```

```bash
npm --prefix client install
npm --prefix client run dev
```

Open the local address reported by Vite, usually `http://localhost:5173`.
The server creates the required PostgreSQL tables at startup.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

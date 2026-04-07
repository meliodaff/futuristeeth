# Design Document: Doctor Reports Data Wiring

## Overview

The `/doctor/report` page currently has a working shell — tabs, date range controls, and display components — but most of the financial and inventory data is either hardcoded or empty. This feature wires real Supabase data into those sections.

The core change is architectural: instead of `ReportsClient.tsx` querying Supabase directly from the browser (which exposes credentials and bypasses server-side auth), we introduce two dedicated API routes that run queries server-side and return clean JSON. `ReportsClient` then fetches from those routes.

We also extend the date range picker to support custom `from/to` dates, and add CSV and PDF export buttons to every tab.

---

## Architecture

Here's the data flow before and after this change:

**Before:**
```
Browser (ReportsClient.tsx)
  └─ supabase client (direct DB queries)
       └─ bills, payments, inventory tables
```

**After:**
```
Browser (ReportsClient.tsx)
  └─ fetch("/api/reports/financial?from=...&to=...")
       └─ API Route (server-side, authenticated)
            └─ createServerSupabaseClient()
                 └─ bills, payments, patients tables

  └─ fetch("/api/reports/inventory?from=...&to=...")
       └─ API Route (server-side, authenticated)
            └─ createServerSupabaseClient()
                 └─ inventory_transactions, inventory_items, inventory_stock
```

The scheduling, patients, and administrative (procedure production) sections already work from the `appointments` table and stay in `ReportsClient` — they don't need to move server-side because they're already using the existing pattern correctly.

```mermaid
sequenceDiagram
    participant C as ReportsClient
    participant F as /api/reports/financial
    participant I as /api/reports/inventory
    participant DB as Supabase

    C->>F: GET ?from=&to=&doctor_id=
    F->>DB: query bills, payments, patients
    F-->>C: { deposits, collections, arAging, prodVsColl }

    C->>I: GET ?from=&to=
    I->>DB: query inventory_transactions, items, stock
    I-->>C: { inventory }
```

---

## Components and Interfaces

### New API Routes

**`GET /api/reports/financial`**

Query params: `from` (YYYY-MM-DD), `to` (YYYY-MM-DD), `doctor_id` (optional, for future scoping)

Returns:
```ts
{
  deposits:    DepositRecord[]
  collections: CollectionRecord[]
  arAging:     ARAgingRecord[]
  prodVsColl:  ProductionVsCollection[]
}
```

**`GET /api/reports/inventory`**

Query params: `from` (YYYY-MM-DD), `to` (YYYY-MM-DD)

Returns:
```ts
{
  inventory: InventoryItem[]
}
```

Both routes use `createServerSupabaseClient()` (same pattern as `app/api/home/dashboard/route.ts`) and return HTTP 401 for unauthenticated requests, HTTP 400 for missing/invalid date params.

### Modified: `DateRangeFilter` (Controls.tsx)

Adds a "Custom" button to the existing preset row. When selected, two `<input type="date">` fields appear. The component calls `onChange` only when both dates are valid and `from <= to`. If `to < from`, it shows an inline error and does not call `onChange`.

### Modified: `ReportsClient.tsx`

- Replaces direct `supabase` client calls for financial/inventory data with `fetch()` calls to the new API routes
- Adds `useEffect` dependency on the extended `DateRange` type (now includes `{ from, to }` objects)
- Adds "Export CSV" and "Export PDF" buttons to the header area
- Tracks active tab data for export (so the buttons know what to serialize)

### Modified: `types.ts`

```ts
// Before
export type DateRange = 'week' | 'month' | 'quarter' | 'year';

// After
export type DateRange = 'week' | 'month' | 'quarter' | 'year' | { from: string; to: string };
```

---

## Data Models

### Query Logic per Report Section

**Deposit Reconciliation**

Two separate queries, merged by date:
- `bills` where `issued_at` between `from` and `to` → group by date, sum `total_amount` as `expected`
- `payments` where `paid_at` between `from` and `to` → group by date, sum `amount` as `collected`
- `discrepancy = collected - expected` per date

Since Supabase JS doesn't support `GROUP BY` natively, we fetch the raw rows and aggregate in the route handler (same approach used in `dashboard/route.ts`).

**Collections Report**

- `payments` where `paid_at` between `from` and `to`
- Group by display period: day label for `week`, month label for `month`/`quarter`/`year`
- Sum `amount` per group

**AR Aging Report**

- `bills` where `payment_status` in `['unpaid', 'partial']` (no date filter — aging is always current)
- Join `patients` to get `first_name + last_name`
- Age = `today - issued_at` in days (fall back to `due_date` if `issued_at` is null)
- Bucket assignment: 0–30, 31–60, 61–90, 90+

**Production vs. Collection**

- `bills` where `issued_at` between `from` and `to` → group by month, sum `total_amount` as `production`
- `payments` where `paid_at` between `from` and `to` → group by month, sum `amount` as `collection`
- `writeOff = max(production - collection, 0)` per month

**Inventory Usage**

- `inventory_transactions` where `transaction_type = 'usage'` and `created_at` between `from` and `to`
- Group by `item_id`, sum `ABS(quantity_change)` as `used`
- Join `inventory_items` for `name` and `unit`
- Join `inventory_stock` for `quantity_on_hand` as `remaining`

### `getRange` helper update

```ts
function getRange(range: DateRange): { from: string; to: string } {
  if (typeof range === 'object') return range; // custom { from, to } passthrough
  // ... existing preset logic
}
```

### CSV Serialization

Client-side only. Each tab's data array is mapped to rows, escaped per RFC 4180 (fields containing commas or quotes are wrapped in double-quotes, internal quotes doubled). A `<a>` element with a `data:text/csv` href is programmatically clicked to trigger download.

Filename format: `{tab}-report-{from}-{to}.csv`

### PDF Export

Uses `window.print()`. A CSS class `print-mode` is toggled on the report container before printing and removed after. Print CSS (in a `<style media="print">` block or Tailwind `print:` variants) hides the tab nav, date filter, and export buttons, and removes background colors for clean output.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Date range filter round-trip

*For any* custom `{ from, to }` date pair where `from <= to`, passing it through `getRange` should return the same `{ from, to }` object unchanged.

**Validates: Requirements 8.6**

### Property 2: Deposit discrepancy invariant

*For any* set of bills and payments within a date range, the computed `discrepancy` for each date must equal `collected - expected` exactly — never approximated or clamped.

**Validates: Requirements 1.3**

### Property 3: AR aging bucket assignment

*For any* bill with a computable age in days, the assigned bucket must be exactly one of `0-30`, `31-60`, `61-90`, or `90+`, and the assignment must be consistent with the age value (e.g., age 31 → `31-60`, never `0-30`).

**Validates: Requirements 2.2**

### Property 4: Production write-off non-negativity

*For any* month where `collection >= production`, the `writeOff` value must be `0` — never negative.

**Validates: Requirements 4.3**

### Property 5: CSV round-trip fidelity

*For any* report data array, serializing to CSV and parsing the result back should produce records with the same field values as the original (modulo string coercion of numbers).

**Validates: Requirements 9.2**

### Property 6: Custom date validation rejects invalid ranges

*For any* pair of dates where `to < from`, the `DateRangeFilter` component must not call `onChange` and must display the validation error message.

**Validates: Requirements 8.4**

---

## Error Handling

| Scenario | Behavior |
|---|---|
| Unauthenticated request to `/api/reports/*` | Return HTTP 401 `{ error: "Unauthorized" }` |
| Missing or invalid `from`/`to` params | Return HTTP 400 with descriptive message |
| Supabase query error inside route | Return HTTP 500, log error server-side |
| `fetch()` fails in `ReportsClient` | Set `error` state, show inline error banner (existing pattern) |
| Empty result set for any section | Display section-specific empty-state message (already handled by display components) |
| `expenses` or `audit_logs` table queried | Never queried — `setExpenses([])` and `setAuditLog([])` remain as-is |
| `to < from` in custom date picker | Show inline validation message, block `onChange` call |
| Export with no data | Disable Export CSV and Export PDF buttons |

---

## Testing Strategy

This feature involves data transformation logic (aggregation, bucketing, grouping) that is well-suited to property-based testing, plus UI behavior that is better covered by example-based tests.

**Property-based tests** (using a library like `fast-check` for TypeScript):
- Each correctness property above maps to one property test
- Minimum 100 iterations per test
- Tag format: `Feature: doctor-reports-data-wiring, Property N: <property text>`
- Focus on the pure transformation functions (aggregation, bucketing, CSV serialization) which can be extracted and tested independently of the API layer

**Unit / example-based tests:**
- API route: authenticated request returns correct shape
- API route: unauthenticated request returns 401
- API route: missing `from` param returns 400
- `DateRangeFilter`: selecting "Custom" shows date inputs
- `DateRangeFilter`: selecting a preset after custom hides date inputs
- Export CSV: button disabled when data array is empty
- Export PDF: `window.print()` is called when button clicked

**Integration tests** (1–2 examples each, not PBT):
- End-to-end: `ReportsClient` fetches from `/api/reports/financial` and renders deposit rows
- End-to-end: `ReportsClient` fetches from `/api/reports/inventory` and renders inventory rows

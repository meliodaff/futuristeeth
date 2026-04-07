---
name: report-dashboard
description: "Use when planning or implementing report dashboards for Futuristeeth, including doctor and receptionist analytics, schema-backed KPIs, dashboard cards, charts, tables, and identifying missing schema fields for reporting."
argument-hint: "Create a role-based dashboard plan or implementation for doctor and receptionist reporting"
user-invocable: true
disable-model-invocation: false
---

# Report Dashboard Skill

Use this skill when building or refining a reporting dashboard for the dental management system.

## What This Skill Does

- Maps dashboard metrics to the current database schema.
- Separates doctor-facing analytics from receptionist-facing operations.
- Flags metrics that are safe to derive now versus metrics that need new schema fields or dedicated query support.
- Helps translate report requirements into page structure, query helpers, cards, tables, and charts.

## When to Use

Use this skill for:

- Doctor report dashboards
- Receptionist report dashboards
- Clinical, scheduling, financial, billing, inventory, and audit reporting
- Dashboard requirements review before implementation
- Identifying schema gaps for reporting features

## Workflow

1. Start with the schema source of truth and the current implementation patterns.
2. Split metrics by role:
   - Doctor: clinical activity, scheduling, patient retention, financial production, procedure mix, and audit visibility.
   - Receptionist: daily operations, appointment flow, confirmations, billing collections, overdue balances, new patients, and inventory alerts.
3. Tag each metric as one of the following:
   - schema-backed now
   - requires query aggregation only
   - requires schema change
4. Prefer `display_id` for all user-facing lists and cards.
5. Reuse existing page and query patterns before inventing new dashboard structures.
6. Replace placeholder math with real aggregates from the database.
7. Call out any metric that cannot be trusted without additional fields or tables.

## Schema-Backed Dashboard Areas

### Doctor Dashboard

- Appointments by status: pending, confirmed, in_progress, completed, cancelled, no_show, re_scheduled
- Procedure volume by treatment type
- New patients and patient retention / recall
- Outstanding balances and collection performance
- Prescription status counts
- Notes pending completion or review
- Audit and activity summaries where needed
- Inventory usage and stock risk for clinical planning

### Receptionist Dashboard

- Today’s appointments and upcoming queue
- Pending, confirmed, completed, cancelled, and no-show counts
- New patient registrations
- Open bills, overdue bills, and payment collection status
- Payment method breakdown
- Patient search and visit overview
- Inventory low-stock and expiry alerts
- Notifications and reminders that need attention

## Metrics That May Need Schema or Query Support

- Check-in and check-out timestamps
- Patient wait time and service duration
- Appointment confirmation source or confirmation history
- Staff productivity metrics
- Cash drawer or deposit reconciliation records
- Follow-up completion tracking for treatment outcomes
- Explicit appointment lifecycle history beyond the current status field

## Implementation Guidance

- Use the existing report composition style already present in the app.
- Prefer server-side data loading where possible.
- Keep query functions focused and typed.
- Group dashboard content into cards, tables, and small summary charts.
- Use the current role routes and layout conventions instead of creating a parallel navigation pattern.

## Recommended References

- `SCHEMA.md`
- `app/doctor/report/queries/ReportsClient.tsx`
- `app/doctor/report/queries/FinancialReports.tsx`
- `app/doctor/report/queries/SchedulingReports.tsx`
- `app/doctor/report/queries/AdministrativeReports.tsx`
- `app/receptionist/report/page.tsx`
- `app/receptionist/home/_components/DashboardPageServer.tsx`
- `app/receptionist/home/queries/getAppointments.ts`
- `app/receptionist/home/queries/getBillingRecords.ts`
- `app/receptionist/home/queries/getPatients.ts`

## Output Expectations

When using this skill, return:

1. A role-based dashboard outline.
2. A list of schema-backed metrics.
3. A list of missing schema or query additions.
4. A short implementation recommendation for the next code change.

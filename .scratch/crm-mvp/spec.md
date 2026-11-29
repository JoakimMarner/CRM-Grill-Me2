# Spec: CRM MVP

Status: ready-for-agent

## Problem Statement

A sales team needs a simple, credible B2B sales CRM to demo: somewhere to keep the **Companies** they sell to, the **Contacts** at those Companies, and the **Opportunities** in progress, moved through a **Pipeline** of **Stages** that fits how they sell, with a forecast of what is likely to close and when. Several customer organisations must be able to use the same CRM without ever seeing each other's data. Nothing exists yet: this is built from scratch, for demo purposes, without a real database or real logins.

## Solution

A web-based, multi-tenant CRM where each customer organisation is a **Workspace** with its own Users, records and configuration. Users pick themselves from a demo login dropdown and land in their Workspace. They can manage Companies, Contacts and Opportunities, link Contacts to Opportunities with a **Contact Role**, write permanent **Notes**, and move Opportunities across a drag-and-drop board of Stages. Every Stage change is kept in a **Stage History**. **Admins** configure the Pipeline (Open Stages, their order and **Win Probability**, Closed Stage labels), the Contact Role list, and the Workspace's name and currency. A forecast report shows, per month, what has been **Won**, the **Weighted Forecast**, the **Open Pipeline** and the **Win Rate**, filterable by **Owner**.

All terms are defined in `GLOSSARY.md`. Architecture decisions are in `docs/adr/0001-effect-httpapi-server-only.md` and `docs/adr/0002-json-file-storage-behind-repository.md`.

## User Stories

### Signing in and Workspaces

1. As a demo presenter, I want to pick a User from a login dropdown, so that I can show the CRM without setting up accounts.
2. As a User, I want to land in my own Workspace after signing in, so that I only see my organisation's data.
3. As a User, I want the app to show which Workspace and User I am signed in as, so that I don't confuse demo personas.
4. As a demo presenter, I want to sign out and sign in as a User of another Workspace, so that I can show that Workspaces are fully isolated.
5. As a User, I want records from other Workspaces to be unreachable even by guessing their ids, so that tenant data cannot leak.
6. As an Admin, I want to rename my Workspace, so that it matches my organisation.
7. As an Admin, I want to choose my Workspace's currency from a list of ISO 4217 codes, so that Amounts display correctly.
8. As an Admin, I want a warning before changing the currency, explaining that Amounts are relabelled and not converted, so that I don't misread the change.
9. As a User, I want all Amounts shown in my Workspace's currency, so that figures are consistent.

### Companies

10. As a User, I want to create a Company with a name and optionally a website, industry, phone, city and country, so that I can track a business we sell to.
11. As a User, I want a Company to require a name, so that no unnamed Companies clutter the list.
12. As a User, I want to see a list of all Companies in my Workspace, so that I can find one quickly.
13. As a User, I want to search Companies by name, so that I can locate one in a long list.
14. As a User, I want to sort the Company list, so that I can scan it in a useful order.
15. As a User, I want to open a Company and see its details, Contacts, Opportunities and Notes, so that I have the full picture in one place.
16. As a User, I want to edit any Company in my Workspace, so that details stay up to date whoever created it.
17. As a User, I want to delete a Company I created, so that I can clean up mistakes.
18. As an Admin, I want to delete any Company, so that I can clean up the Workspace.
19. As a User, I want to be refused when I try to delete a Company I didn't create, so that colleagues' work is protected.
20. As a User, I want deleting a Company that still has Contacts or Opportunities to be blocked with a message giving their counts, so that I don't silently lose related records.

### Contacts

21. As a User, I want to create a Contact with a first name, last name, email, phone and job title at exactly one Company, so that I know who I'm dealing with.
22. As a User, I want a Contact to require a last name and a Company, so that every Contact is identifiable and anchored.
23. As a User, I want to see and search a list of all Contacts in my Workspace, so that I can find people.
24. As a User, I want to see a Contact's Company, Opportunities (with their Contact Role in each) and Notes, so that I understand their involvement.
25. As a User, I want to edit any Contact, including moving them to another Company, so that records follow people when they change jobs.
26. As a User, I want to delete a Contact I created, so that I can remove mistakes.
27. As an Admin, I want to delete any Contact, so that I can clean up the Workspace.
28. As a User, I want deleting a Contact to remove them from any Opportunities they were linked to, so that no broken links remain.

### Opportunities

29. As a User, I want to create an Opportunity for exactly one Company with a name, Amount, Expected Close Date and Stage, so that I can track a deal.
30. As a User, I want the Owner of a new Opportunity to default to me, so that I don't have to set it every time.
31. As a User, I want to reassign an Opportunity's Owner to any User in my Workspace, so that deals can be handed over.
32. As a User, I want to edit any Opportunity's fields, so that the team can keep deals current.
32a. As a User, I want to change an Opportunity's Company but never clear it, so that a deal logged against the wrong Company can be fixed while every Opportunity keeps a Company.
32b. As a User, I want to be warned which linked Contacts will be unlinked when I change an Opportunity's Company, so that I don't lose links by surprise.
33. As a User, I want to create an Opportunity directly in Won, Lost or Cancelled, so that I can backfill deals that already closed.
34. As a User, I want to set the Closed Date of a closed Opportunity, so that backfilled deals land in the right forecast month.
35. As a User, I want the Closed Date set automatically when an Opportunity enters a Closed Stage, so that I don't have to remember it.
36. As a User, I want the Closed Date cleared when I move an Opportunity back to an Open Stage, so that reopened deals count as open.
37. As a User, I want to delete an Opportunity I created, so that I can remove mistakes.
38. As an Admin, I want to delete any Opportunity, so that I can clean up the Workspace.
39. As a User, I want deleting an Opportunity to also remove its Notes, Stage History and Contact links, so that nothing is left orphaned.
40. As a User, I want to see Opportunities as a sortable list, so that I can scan them by Amount, Expected Close Date, Owner or Stage.
41. As a User, I want to search Opportunities by name and filter by Owner and Stage, so that I can focus on what matters.
42. As a User, I want to see which open Opportunities are Overdue, so that I can chase slipping deals.

### Contacts on Opportunities

43. As a User, I want to link any of the Opportunity's Company's Contacts to the Opportunity, so that I know who is involved.
44. As a User, I want a newly linked Contact to get the Stakeholder Contact Role, so that linking is one step.
45. As a User, I want to give each linked Contact exactly one Contact Role, so that I know the part they play in this deal.
46. As a User, I want a Contact's Contact Role to be able to differ between Opportunities, so that someone can be Champion on one deal and End User on another.
47. As a User, I want to unlink a Contact from an Opportunity, so that the list of people stays accurate.
48. As a User, I want links that carry an Inactive Contact Role to show it marked "(inactive)", so that history stays truthful.
49. As a User, I want Inactive Contact Roles to be absent from the role picker, so that retired roles aren't used for new links.

### Board

50. As a User, I want a board with one column per Stage, Open Stages first in order and then the Closed Stages, so that I can see the Pipeline at a glance.
51. As a User, I want each column to show its number of Opportunities and total Amount, so that I can see where value sits.
52. As a User, I want to drag an Opportunity to another column to change its Stage, so that updating deals is quick.
53. As a User, I want a failed drag to snap back with an error, so that the board never shows a Stage the server rejected.

### Stage History

54. As a User, I want every Stage change recorded with from-Stage, to-Stage, time and the User who made it, so that I can see how a deal progressed.
55. As a User, I want the first Stage History entry written when the Opportunity is created, so that the history is complete.
56. As a User, I want Stage History to show Stage names as they were at the time, so that renames and removed Stages don't rewrite the past.
57. As a User, I want Stage History in a History tab on the Opportunity, newest first, so that it's easy to find.
58. As a User, I want Stage History to be impossible to edit or delete, so that it can be trusted.
59. As a User, I want Stage changes caused by an Admin removing a Stage to appear in history as made by that Admin, so that bulk moves are explained.

### Notes

60. As a User, I want to add a Note to a Company, Contact or Opportunity, so that I can record what was said.
61. As a User, I want each Note to show its author and created date, so that I know who wrote it and when.
62. As a User, I want Notes listed newest first, so that the latest context is on top.
63. As a User, I want Notes to be impossible to edit or delete, so that the record of what was said is permanent.
64. As a User, I want a record's Notes to be removed only when the record itself is deleted, so that "permanent" is well defined.

### Pipeline configuration (Admin)

65. As an Admin, I want a new Workspace to start with the Open Stages Qualify 10%, Discover 20%, Demo / Present 40%, Propose 60% and Negotiate 90%, plus Won, Lost and Cancelled, so that it is usable immediately.
66. As an Admin, I want to add an Open Stage with a name and Win Probability, so that the Pipeline fits how we sell.
67. As an Admin, I want to rename an Open Stage and change its Win Probability (0 to 100%), so that the Pipeline stays accurate.
68. As an Admin, I want to reorder Open Stages, so that they follow our sales process.
69. As an Admin, I want Closed Stages always to stay after the Open Stages, so that the Pipeline reads left to right.
70. As an Admin, I want to rename Won, Lost and Cancelled, so that labels match our vocabulary.
71. As an Admin, I want Won fixed at 100% and Lost and Cancelled fixed at 0%, so that closed deals never distort the forecast.
72. As an Admin, I want to be prevented from removing a Closed Stage, so that every Workspace can close deals.
73. As an Admin, I want removing an Open Stage that holds Opportunities to require choosing a target Stage (Open or Closed) to move them to, so that no Opportunity is left without a Stage.
74. As an Admin, I want to be prevented from removing the last Open Stage, so that the Pipeline always has somewhere for open deals.
75. As a User who isn't an Admin, I want configuration screens to be hidden from me, and the API to refuse configuration changes from me, so that the setup stays controlled.

### Contact Role configuration (Admin)

76. As an Admin, I want a new Workspace to start with the Contact Roles Stakeholder, Champion, Decision Maker, Economic Buyer, End User, Influencer and Technical Buyer, so that linking is useful immediately.
77. As an Admin, I want to add and rename Contact Roles, so that they fit how we sell.
78. As an Admin, I want Contact Role names to be unique within the Workspace, active or not, so that roles are never ambiguous.
79. As an Admin, I want to deactivate a Contact Role instead of deleting it, so that existing links and reports keep it.
80. As an Admin, I want to reactivate an Inactive Contact Role, so that I can undo a retirement.
81. As an Admin, I want Stakeholder to be impossible to deactivate, so that new links always have an active default.

### Forecast

82. As a User, I want a forecast report with one row per calendar month from the current month to five months ahead, so that I can see what is expected to close soon.
83. As a User, I want an Overdue row for open Opportunities whose Expected Close Date has passed, so that slipped deals aren't hidden.
84. As a User, I want a Won column summing Amounts of Won Opportunities by Closed Date month, so that I can see what actually closed.
85. As a User, I want a Weighted Forecast column summing Amount × Win Probability of Opportunities in Open Stages by Expected Close Date month, so that I see a realistic expectation.
86. As a User, I want an Open Pipeline column summing Amounts of Opportunities in Open Stages, so that I see the unweighted upside.
87. As a User, I want a Win Rate per month, computed as Won ÷ all Opportunities with a Closed Date in that month, so that I can see how well we close.
88. As a User, I want Win Rate shown as "–" where nothing closed, and for Overdue and future months, so that empty periods aren't shown as 0%.
89. As a User, I want to filter the forecast by Owner, so that each seller can see their own numbers.
90. As a User, I want the forecast to be read-only, so that it is a report, not a planning tool.

### Demo operation

91. As a demo presenter, I want to start the whole app with one command, so that setting up a demo is trivial.
92. As a demo presenter, I want to reset all data to the seed with one command, so that every demo starts clean.
93. As a demo presenter, I want two seeded Workspaces in different currencies, each with an Admin, two Users, about 10 Companies, 25 Contacts and 30 Opportunities spread across all Stages and the next six months, including Overdue deals, Contact Roles, Notes and Stage History, so that every feature has something to show.
94. As a demo presenter, I want my changes to survive an API restart, so that a demo isn't lost if the server restarts.

## Implementation Decisions

### Architecture

- pnpm-workspaces monorepo with four packages: the web app, the API, a shared domain package, and the e2e suite.
- **Shared domain package**: Effect Schemas for every entity and API payload. The API uses them at runtime; the web app imports only types from them (type-only imports are erased), plus small Effect-free runtime helpers from their own entry points (access rules, the Overdue rule, the currency list), so no Effect code reaches the web bundle (ADR 0001).
- **API**: Node + TypeScript using Effect 4.x HttpApi on the Effect Node platform adapter, Effect Schema for validation (no Zod), per ADR 0001. `effect`, `@effect/platform-node` and `@effect/vitest` are pinned to one exact version (4.1.7), not a range.
- **Web**: React + Vite + TypeScript, TanStack Query for server state, Tailwind + shadcn/ui, dnd-kit for the board. API calls go through `openapi-fetch` with types generated by `openapi-typescript` from the API's generated OpenAPI spec. Effect is not used in the web app.
- **Storage**: per ADR 0002, all data lives in memory and persists to a single JSON file, rewritten via temp file + rename on each change. A change reaches memory only once the file holds it; a failed write is a typed error and changes nothing. All access goes through a typed repository interface with two implementations: in-memory (tests) and JSON-file (running app). The interface is the swap point for Supabase later.

### Modules

- **Repository** (deep module, small interface): per-entity operations, every one scoped by `workspaceId`. Callers can never read or write outside the given Workspace. Implementations: in-memory, JSON-file.
- **Domain services** (Effect services): Companies, Contacts, Opportunities (including Contact links and Stage changes), Notes, Pipeline (Stages), Contact Roles, Workspace settings. They enforce every rule below and return typed domain errors.
- **Access rules**: one place that decides "may this User do this", covering Workspace membership, Admin-only configuration, and Creator-or-Admin deletes.
- **Forecast calculator**: a pure function from (Opportunities, Stages, today, optional Owner filter) to forecast rows. No I/O, no Effect services, so it can be tested exhaustively.
- **HTTP API**: HttpApi definition and handlers mapping requests to services and domain errors to status codes; also serves the OpenAPI spec.
- **Seed**: hand-written seed data and a reset command that writes it to the data file.
- **Web app**: login dropdown, Workspace header, Company/Contact/Opportunity list and detail pages, Opportunity board, Notes timeline, History tab, forecast report, Admin settings (Stages, Contact Roles, Workspace).

### Data model

Every record carries `workspaceId` (never `tenantId`), an id, and created/updated timestamps. Notes and Stage History entries are immutable, so they carry only their creation time (`createdAt`, `changedAt`).

- **Workspace**: name, currency (ISO 4217 code). The currency list is limited to ISO 4217 codes with 2 decimal places, because changing the currency relabels the stored minor units without converting them.
- **User**: name, `workspaceId`, isAdmin flag. Seeded only.
- **Company**: name (required), website, industry (free text), phone, city, country, Creator.
- **Contact**: first name, last name (required), email, phone, job title, Company (required, exactly one), Creator.
- **Opportunity**: name, Amount (integer minor units), Expected Close Date (calendar date), Stage, Closed Date (calendar date, present only in a Closed Stage), Owner, Company, Creator.
- **Opportunity–Contact link**: Opportunity, Contact, Contact Role. At most one link per Contact per Opportunity; the API addresses a link by that pair.
- **Stage**: name, position, Win Probability (0–100), kind (open or one of won / lost / cancelled). Each Workspace has exactly one Stage of each closed kind.
- **Contact Role**: name, active flag, default flag (Stakeholder).
- **Note**: text, author, created date, parent (exactly one of Company, Contact, Opportunity).
- **Stage History entry**: Opportunity, from-Stage name (absent for the first entry), to-Stage name, Stage ids where they still exist, timestamp, User. Names are copied when the entry is written.

### Rules

- **Workspace isolation**: every request acts as one User; all reads and writes are scoped to that User's Workspace. Records in other Workspaces respond as not found, never as forbidden, so their existence isn't revealed.
- **Deletes**: allowed for the record's Creator or any Admin; otherwise forbidden. Hard deletes.
  - Company: blocked (conflict) while it has any Contacts or Opportunities; the error carries both counts.
  - Contact: also removes its Opportunity links; deletes its Notes.
  - Opportunity: deletes its links, Notes and Stage History.
- **Edits**: any User may edit any Company, Contact or Opportunity in their Workspace, including Owner and Stage.
- **Opportunity Company** is required and editable: it can be changed to another Company in the Workspace but never cleared. Changing it removes links to Contacts who don't belong to the new Company.
- **Opportunity Contacts** must belong to the Opportunity's Company. New links default to Stakeholder. Only active Contact Roles can be newly assigned; a link may keep an Inactive one until changed, and re-sending it is a no-op.
- **Stage changes**: entering a Closed Stage sets the Closed Date to today unless one is supplied; moving to an Open Stage clears it, and a Closed Date sent with an Open Stage is rejected (400). Every change writes a Stage History entry. Creation writes the first entry ("— → Stage").
- **Pipeline configuration (Admin only)**: create, rename, set Win Probability, reorder and remove Open Stages; rename Closed Stages. Closed Stage probabilities are fixed (Won 100, Lost 0, Cancelled 0) and they always sort after all Open Stages. Removing an Open Stage requires a target Stage; its Opportunities move there, each getting a Stage History entry attributed to the Admin. The last Open Stage cannot be removed.
- **Contact Role configuration (Admin only)**: create, rename, deactivate, reactivate. Names unique per Workspace (active or not). Stakeholder cannot be deactivated.
- **Workspace configuration (Admin only)**: name, currency. Changing currency relabels; Amounts are unchanged.
- **Notes**: create and list only. No update or delete endpoints exist.
- **Win Probability** always comes from the Opportunity's Stage; it cannot be overridden per Opportunity.

### Forecast

- Rows: Overdue, then the current calendar month and the next five.
- Per row: Won (sum of Amount for Won Opportunities with Closed Date in that month), Weighted Forecast (sum of Amount × Win Probability for Opportunities in Open Stages with Expected Close Date in that month), Open Pipeline (same set, unweighted), Win Rate (Won count ÷ count of Opportunities with a Closed Date in that month, or none if zero).
- The Overdue row holds open Opportunities with an Expected Close Date before today; those Opportunities are excluded from the monthly rows. It has Weighted Forecast and Open Pipeline only, and no Won or Win Rate. Future months show no Win Rate.
- Optional Owner filter applies to all columns; an unknown Owner, or one in another Workspace, is a 404.
- "Today" comes from the Effect Clock, so tests can fix it.
- All dates are calendar dates without time zones.

### API contract

- The acting User is identified by a request header carrying the User's id (demo login; replaced by Supabase Auth later). A public endpoint lists all seeded Users with their Workspace for the login dropdown, and a "me" endpoint returns the current User and Workspace.
- Resources: Workspace settings; Companies; Contacts; Opportunities; an Opportunity's Contact links; Notes per parent record; an Opportunity's Stage History; Stages (including reorder and remove-with-target); Contact Roles (including deactivate and reactivate); forecast (optional Owner filter).
- Error mapping: invalid payload → 400; unknown or acting User missing → 401; not allowed (non-Admin configuring, non-Creator deleting) → 403; not found or in another Workspace → 404; rule conflicts (Company has dependants, removing last Open Stage or a Closed Stage, duplicate Contact Role name, deactivating Stakeholder, linking a Contact from another Company, assigning an Inactive Contact Role) → 409 with a typed reason.
- The OpenAPI spec is served by the API and is the source for the web client's generated types.

### Running

- One command starts the API and web app for local development; one command resets the data file to the seed (`pnpm reset`, also available as `pnpm seed`). Local only; no hosting.

## Testing Decisions

### What makes a good test

Tests check external behaviour through a public seam, never internals: status codes and response bodies, stored and reloaded data, what a person sees in the browser, or the output of a pure function. Internal services, Layers and helpers can be refactored without changing tests. Each test sets up its own data and cannot affect another.

### Seams

1. **HTTP API, in-process (main seam)**. Tests build the API on the in-memory repository with seeded Users, and call it as a `Request → Response` web handler, without opening a port, acting as chosen Users. This covers every rule: Workspace isolation (including 404 for other Workspaces' ids), Admin-only configuration, Creator-or-Admin deletes, the Company delete block with counts, Contact deletion removing links, Opportunity deletion cascading, Contact links restricted to the Opportunity's Company, changing an Opportunity's Company (unlinking the old Company's Contacts; clearing it rejected), Contact Role defaults, deactivation and reactivation, Stakeholder protection, Stage changes and Closed Date handling, Stage History entries (creation, changes, Admin Stage removal, name snapshots), Stage configuration rules, Notes being create-only, currency relabelling, and the forecast endpoint wiring (including the Owner filter). Uses Vitest with `@effect/vitest`, and a fixed test clock.
2. **Repository contract**. One shared suite runs against both repository implementations: CRUD per entity and `workspaceId` scoping. For the JSON-file implementation it also covers persisting to disk, reloading after a restart, and the atomic temp-file-then-rename write. The same suite is meant to run against a Supabase implementation later.
3. **Forecast calculator (pure)**. Table-driven tests for the date and maths edge cases: month boundaries, Overdue versus current month, Weighted Forecast rounding in minor units, reopened deals (no Closed Date), backfilled Closed Dates, Lost and Cancelled counting towards Win Rate, months with no closed deals, Owner filter.
4. **Browser e2e (Playwright)**, committed and run against the real stack. Each run gets a fresh temporary copy of the seed data file. Flows:
   1. Sign in, see only your own Workspace's data; switch to another Workspace's User and confirm nothing leaks.
   2. Create a Company, add a Contact, create an Opportunity and link the Contact with a Contact Role.
   3. Drag an Opportunity to Won on the board; check its History tab and the forecast's Won column.
   4. As an Admin, add, reorder and remove an Open Stage, reassigning its Opportunities.
   5. As an ordinary User, fail to delete someone else's record, and see no configuration screens.
   6. Add a Note and confirm there is no edit or delete option.
   7. Make a change, restart the API, and confirm the change is still there.

No service-level, real-port API, web reducer or React component tests are planned.

### Prior art

None. The repo is greenfield; these suites set the patterns for future work.

## Out of Scope

- Real authentication, password handling, sessions, and User management screens (Users are seeded only).
- Supabase, Postgres, Row Level Security (planned later via the repository interface).
- Multiple Pipelines per Workspace.
- Custom fields on any record.
- Multi-currency and FX conversion.
- Per-Opportunity Win Probability overrides.
- Quotas, targets and forecast editing.
- Activities, tasks, emails, calendar integration.
- History of changes other than Stage changes (no general audit log).
- Editing or deleting Notes; soft delete and archiving of records.
- Server-side search and pagination.
- Contact job history across Companies.
- Hosting or deploying the demo; running more than one API process.
- Import and export.

## Further Notes

- **Decisions confirmed after the grilling session:**
  - Changing an Opportunity's Company removes its links to Contacts of the previous Company (the Company change itself is decided: editable, never cleared).
  - When a Contact moves to another Company, their links to Opportunities of the old Company are removed.
  - Stage names are unique within a Workspace.
  - Removing an Open Stage with no Opportunities needs no target Stage.
- Effect's HTTP modules are tagged `@stability unstable`; upgrade the pinned version deliberately and re-run all suites.
- The JSON-file store supports a single API process only (ADR 0002).

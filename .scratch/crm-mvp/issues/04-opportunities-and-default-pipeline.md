# 04: Opportunities and the default Pipeline

**What to build:** Every Workspace has its default Pipeline, and Users can create, list, filter and edit Opportunities with an Amount, Expected Close Date, Stage, Owner and Company. Overdue Opportunities are visible. A Company can't be deleted while it has Opportunities. Stage *changes* and Stage History come in 05; here an Opportunity's Stage is chosen at creation from the Open Stages.

**Blocked by:** 02 (Companies)

**Status:** resolved

- [x] Every Workspace (seed and any new one) has Open Stages Qualify 10%, Discover 20%, Demo / Present 40%, Propose 60%, Negotiate 90%, followed by Won 100%, Lost 0%, Cancelled 0%; a read endpoint lists them in order
- [x] Opportunity has name, Amount (integer minor units), Expected Close Date (calendar date), Stage, Owner, Company, Creator
- [x] Owner defaults to the creating User and can be reassigned to any User in the Workspace; Owner from another Workspace rejected
- [x] Company is required and can be changed to another Company in the Workspace but never cleared
- [x] Any User can edit any Opportunity; delete allowed for the Creator or an Admin
- [x] Deleting a Company with Opportunities → 409 with both Contact and Opportunity counts
- [x] Opportunity list page sortable by Amount, Expected Close Date, Owner and Stage; name search; filters by Owner and Stage; Overdue Opportunities marked
- [x] Opportunity detail page and create/edit forms; Amounts shown in the Workspace's currency
- [x] Company detail page lists its Opportunities
- [x] Seed adds Opportunities across Open Stages, Owners and Expected Close Dates, including some Overdue
- [x] API tests cover CRUD, Owner and Company rules, delete permissions, cross-Workspace 404, default Stages, and the updated Company delete block

## Comments

Creating an Opportunity in a Closed Stage currently returns 409. Ticket 05 must allow it, so backfilled closed deals work (story 33).

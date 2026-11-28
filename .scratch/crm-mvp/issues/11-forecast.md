# 11: Forecast

**What to build:** A read-only forecast report: an Overdue row and one row per calendar month from the current month to five months ahead, with Won, Weighted Forecast, Open Pipeline and Win Rate columns, filterable by Owner.

**Blocked by:** 05 (Stage changes and Stage History)

**Status:** ready-for-agent

- [ ] Pure forecast calculator taking Opportunities, Stages, today and an optional Owner, returning the rows; no I/O
- [ ] Won: sum of Amount for Won Opportunities with Closed Date in the month
- [ ] Weighted Forecast: sum of Amount × Win Probability for Opportunities in Open Stages with Expected Close Date in the month; rounding to minor units is defined and tested
- [ ] Open Pipeline: unweighted sum of the same set
- [ ] Win Rate: Won count ÷ count of Opportunities with a Closed Date in the month (Won, Lost and Cancelled); none when zero, and none for Overdue and future months
- [ ] Overdue row: open Opportunities with Expected Close Date before today, excluded from monthly rows; Weighted Forecast and Open Pipeline only
- [ ] Optional Owner filter applies to every column
- [ ] Table-driven tests for the calculator: month boundaries, Overdue vs current month, rounding, reopened deals, backfilled Closed Dates, Lost and Cancelled in Win Rate, empty months, Owner filter
- [ ] Forecast endpoint uses the Effect Clock for "today"; API tests (fixed clock) check wiring and Workspace scoping
- [ ] Forecast page with the table, Amounts in the Workspace's currency, "–" for missing Win Rate, and an Owner filter
- [ ] e2e flow 3 (forecast half): after dragging an Opportunity to Won, the forecast's Won column for the current month includes its Amount

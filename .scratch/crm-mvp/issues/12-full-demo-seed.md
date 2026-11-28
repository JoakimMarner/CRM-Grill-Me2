# 12: Full demo seed

**What to build:** Both seeded Workspaces are filled to demo size, so that every screen, from the board to the forecast, has believable data from the moment the presenter signs in.

**Blocked by:** 05 (Stage changes and Stage History), 07 (Contacts on Opportunities), 08 (Notes)

**Status:** ready-for-agent

- [ ] Each Workspace has one Admin, two Users, about 10 Companies, about 25 Contacts and about 30 Opportunities
- [ ] Opportunities are spread across every Stage, every Owner, and Expected Close Dates over the next six months, with some Overdue
- [ ] Closed Opportunities have Closed Dates in recent months, so Won and Win Rate show non-empty values
- [ ] Opportunities have linked Contacts with a variety of Contact Roles
- [ ] Records have Notes from different authors
- [ ] Every Opportunity has Stage History consistent with its current Stage and Closed Date
- [ ] Seed data is hand-written, validates against the domain Schemas, and the reset command restores it
- [ ] Dates are written relative to the day the seed is applied, so the demo stays current
- [ ] A test loads the seed through the repository contract and confirms it decodes and is internally consistent (links within Company, history ending at the current Stage)

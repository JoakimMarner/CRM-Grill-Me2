# 08: Notes

**What to build:** Users write permanent Notes on Companies, Contacts and Opportunities. Each record shows its Notes timeline, newest first, with author and date. Notes can never be edited or deleted on their own; they go only when their record is deleted.

**Blocked by:** 03 (Contacts), 04 (Opportunities and the default Pipeline)

**Status:** ready-for-agent

- [ ] Note has text, author (acting User), created date, and exactly one parent: a Company, Contact or Opportunity in the same Workspace
- [ ] Create and list endpoints per parent; no update or delete endpoints exist
- [ ] Deleting a Contact or Opportunity deletes its Notes (a Company can only be deleted once it has no Contacts or Opportunities; its own Notes are deleted with it)
- [ ] Company, Contact and Opportunity pages show a Notes timeline, newest first, with author and date, and a form to add a Note; no edit or delete controls
- [ ] Seed adds Notes to some records
- [ ] API tests cover create/list per parent type, cross-Workspace 404, absence of update/delete, and cascade on record delete
- [ ] e2e flow 6: add a Note and confirm it shows author and date and has no edit or delete option

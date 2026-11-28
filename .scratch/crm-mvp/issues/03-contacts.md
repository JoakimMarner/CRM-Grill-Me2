# 03: Contacts

**What to build:** Users can manage the Contacts who work at each Company, see a Company's Contacts on its page, and move a Contact to another Company. A Company that still has Contacts can't be deleted.

**Blocked by:** 02 (Companies)

**Status:** ready-for-agent

- [ ] Contact has first name, last name (required), email, phone, job title, Company (required, exactly one, same Workspace), Creator
- [ ] Create, list, get, update and delete endpoints; missing last name or Company, or a Company from another Workspace → 400/404 as per the spec's error mapping
- [ ] Any User can edit any Contact, including changing its Company
- [ ] Delete allowed for the Creator or an Admin; anyone else → 403
- [ ] Deleting a Company with Contacts → 409 with the Contact count (Opportunity count is added in 04)
- [ ] Contact list page with name search; Contact detail page showing its Company; create and edit forms
- [ ] Company detail page lists its Contacts
- [ ] UI shows the blocked Company delete message with the count
- [ ] Seed adds Contacts to the seeded Companies
- [ ] API tests cover CRUD, moving Company, delete permissions, cross-Workspace 404, and the Company delete block

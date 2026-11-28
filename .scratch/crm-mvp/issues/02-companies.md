# 02: Companies

**What to build:** Users can create, list, search, sort, open and edit the Companies their Workspace sells to, and delete the ones they created; Admins can delete any. Companies of other Workspaces are unreachable. This ticket introduces the Creator and the Creator-or-Admin delete rule that later record types reuse.

**Blocked by:** 01 (Walking skeleton: sign in to a Workspace)

**Status:** resolved

- [ ] Company has name (required), website, industry (free text), phone, city, country, Creator, timestamps, `workspaceId`
- [ ] Create, list, get, update and delete endpoints; invalid payload (e.g. missing name) → 400
- [ ] Any User in the Workspace can edit any Company
- [ ] Delete allowed for the Creator or an Admin; anyone else → 403
- [ ] A Company id from another Workspace → 404 on every endpoint
- [ ] Company list page with client-side name search and sorting; Company detail page; create and edit forms
- [ ] Delete action is only offered to the Creator or an Admin
- [ ] Seed adds a few Companies per Workspace, with Creators spread across Users
- [ ] API tests cover CRUD, validation, delete permissions and cross-Workspace 404
- [ ] e2e flow 1: sign in, see only your Workspace's Companies; sign in as a User of the other Workspace and see none of them
- [ ] e2e flow 5 (delete half): an ordinary User is not offered delete on someone else's Company
- [ ] e2e flow 7: create a Company, restart the API, the Company is still there

## Comments

Company delete block (409 when Contacts/Opportunities exist) deferred to ticket 03/04.

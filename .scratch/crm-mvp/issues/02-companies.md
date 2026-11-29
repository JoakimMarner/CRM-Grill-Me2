# 02: Companies

**What to build:** Users can create, list, search, sort, open and edit the Companies their Workspace sells to, and delete the ones they created; Admins can delete any. Companies of other Workspaces are unreachable. This ticket introduces the Creator and the Creator-or-Admin delete rule that later record types reuse.

**Blocked by:** 01 (Walking skeleton: sign in to a Workspace)

**Status:** resolved

- [x] Company has name (required), website, industry (free text), phone, city, country, Creator, timestamps, `workspaceId`
- [x] Create, list, get, update and delete endpoints; invalid payload (e.g. missing name) → 400
- [x] Any User in the Workspace can edit any Company
- [x] Delete allowed for the Creator or an Admin; anyone else → 403
- [x] A Company id from another Workspace → 404 on every endpoint
- [x] Company list page with client-side name search and sorting; Company detail page; create and edit forms
- [x] Delete action is only offered to the Creator or an Admin
- [x] Seed adds a few Companies per Workspace, with Creators spread across Users
- [x] API tests cover CRUD, validation, delete permissions and cross-Workspace 404
- [x] e2e flow 1: sign in, see only your Workspace's Companies; sign in as a User of the other Workspace and see none of them
- [x] e2e flow 5 (delete half): an ordinary User is not offered delete on someone else's Company
- [x] e2e flow 7: create a Company, restart the API, the Company is still there

## Comments

Company delete block (409 when Contacts/Opportunities exist) deferred to ticket 03/04.

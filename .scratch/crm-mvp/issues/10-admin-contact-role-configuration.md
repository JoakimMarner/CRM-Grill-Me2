# 10: Admin: Contact Role configuration

**What to build:** Admins manage the Workspace's Contact Role list in the settings area: add, rename, deactivate and reactivate roles. Inactive Contact Roles vanish from the role picker but stay on existing links, shown as "(inactive)".

**Blocked by:** 07 (Contacts on Opportunities), 09 (Admin: Pipeline and Workspace settings)

**Status:** ready-for-agent

- [ ] Admins can add and rename Contact Roles; names unique within the Workspace across active and inactive roles → 409 on duplicates
- [ ] Admins can deactivate and reactivate Contact Roles; Stakeholder can't be deactivated → 409
- [ ] Non-Admins → 403 on all Contact Role configuration endpoints
- [ ] Assigning an Inactive Contact Role to a link → 409; existing links keep it until changed
- [ ] Role picker on Opportunities lists only active roles; links with an Inactive Contact Role show it with "(inactive)"
- [ ] Contact Role section in the Admin settings area
- [ ] API tests cover add, rename, uniqueness, deactivate, reactivate, Stakeholder protection, and assignment rules for Inactive Contact Roles

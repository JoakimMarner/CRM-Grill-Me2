# 07: Contacts on Opportunities

**What to build:** Users link the Opportunity's Company's Contacts to an Opportunity, each with one Contact Role (Stakeholder by default), and see a Contact's Opportunities and roles on the Contact's page. Links are cleaned up automatically when they would break. Contact Role *configuration* comes in 10; here the default list is fixed.

**Blocked by:** 03 (Contacts), 04 (Opportunities and the default Pipeline)

**Status:** resolved

- [x] Every Workspace has the Contact Roles Stakeholder (default), Champion, Decision Maker, Economic Buyer, End User, Influencer, Technical Buyer; a read endpoint lists them
- [x] Link endpoints: add a Contact to an Opportunity (default Stakeholder), change its Contact Role, unlink; at most one link per Contact per Opportunity
- [x] Linking a Contact who doesn't belong to the Opportunity's Company → 409
- [x] A Contact's role can differ between Opportunities
- [x] Deleting a Contact removes its links
- [x] Moving a Contact to another Company removes its links to the old Company's Opportunities
- [x] Changing an Opportunity's Company removes links to Contacts not at the new Company; the UI warns which Contacts will be unlinked before saving
- [x] Opportunity page shows linked Contacts with their roles and lets the User link, change role and unlink; Contact page lists its Opportunities with the role in each
- [x] Seed adds links with a variety of roles
- [x] API tests cover default role, wrong-Company rejection, per-Opportunity roles, and all three automatic unlink cases
- [x] e2e flow 2: create a Company, add a Contact, create an Opportunity and link the Contact with a Contact Role

## Comments

Inactive Contact Role → 409 on assignment is deferred to ticket 10.

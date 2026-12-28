# 09: Admin: Pipeline and Workspace settings

**What to build:** Admins get a settings area where they configure the Pipeline (add, rename, reorder and remove Open Stages, set Win Probability, rename Closed Stages) and the Workspace (name and currency). Ordinary Users don't see the settings area and the API refuses their configuration changes.

**Blocked by:** 05 (Stage changes and Stage History)

**Status:** resolved

- [x] All configuration endpoints → 403 for non-Admins; settings navigation hidden for non-Admins
- [x] Admins can add an Open Stage with a name and Win Probability (0–100), rename it, change its Win Probability, and reorder Open Stages
- [x] Stage names are unique within a Workspace → 409 on duplicates
- [x] Closed Stages can be renamed; their Win Probability can't be changed, they can't be removed, and they always sort after all Open Stages
- [x] Removing an Open Stage that holds Opportunities requires a target Stage (Open or Closed); its Opportunities move there, each getting a Stage History entry attributed to the Admin, with Closed Date set if the target is Closed
- [x] Removing an empty Open Stage needs no target; removing the last Open Stage → 409
- [x] Stage History entries written before a rename or removal keep the old names
- [x] Admins can rename the Workspace and change its currency from a fixed list of ISO 4217 codes; the UI warns that Amounts are relabelled, not converted, and Amounts stay unchanged
- [x] API tests cover every rule above, including 403 for ordinary Users
- [x] e2e flow 4: as an Admin, add, reorder and remove an Open Stage, reassigning its Opportunities
- [x] e2e flow 5 (configuration half): an ordinary User sees no settings area

## Comments

The currency list is restricted to 2-decimal currencies, because changing currency relabels minor units. Stage History entries for a removed Stage keep the old stageId and snapshot names.

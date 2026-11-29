# 06: Opportunity board

**What to build:** A board view of the Pipeline: one column per Stage, Open Stages in order then Won, Lost and Cancelled, each showing its Opportunity count and total Amount. Users drag an Opportunity card to another column to change its Stage.

**Blocked by:** 05 (Stage changes and Stage History)

**Status:** resolved

- [x] Board page with one column per Stage in Pipeline order, Closed Stages last
- [x] Each column header shows Opportunity count and total Amount in the Workspace's currency
- [x] Cards show name, Company, Amount, Owner and Expected Close Date, with Overdue marked
- [x] Dragging a card (dnd-kit) to another column changes the Stage through the API; counts, totals and the History tab reflect it
- [x] If the API rejects the move, the card snaps back and an error is shown
- [x] Board respects the same Owner filter as the list
- [x] e2e flow 3 (board half): drag an Opportunity to Won and see the new entry in its History tab (the forecast check is added in 11)

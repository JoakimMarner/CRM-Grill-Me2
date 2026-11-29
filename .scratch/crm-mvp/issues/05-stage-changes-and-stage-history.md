# 05: Stage changes and Stage History

**What to build:** Users move Opportunities between Stages, including closing them as Won, Lost or Cancelled and reopening them. Closed Dates are handled automatically but can be edited, and every Opportunity has a permanent Stage History shown in a History tab.

**Blocked by:** 04 (Opportunities and the default Pipeline)

**Status:** resolved

- [x] An Opportunity's Stage can be changed to any Stage, Open or Closed, by any User
- [x] An Opportunity can be created directly in a Closed Stage
- [x] Entering a Closed Stage sets Closed Date to today unless one is supplied; Closed Date is editable while closed; moving to an Open Stage clears it
- [x] Creating an Opportunity writes the first Stage History entry ("— → Stage"); every Stage change writes an entry with from-Stage, to-Stage, timestamp and acting User
- [x] Stage names are copied into each entry when written
- [x] Stage History has a read endpoint and no update or delete endpoints; it is deleted with its Opportunity
- [x] Opportunity page lets the User change Stage and edit Closed Date; a History tab lists entries newest first
- [x] Seed Opportunities include closed ones and plausible Stage History
- [x] API tests (fixed clock) cover Closed Date set/clear/edit, creation in a Closed Stage, history entries on create and change, and history removal on Opportunity delete

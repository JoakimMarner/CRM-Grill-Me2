# 05: Stage changes and Stage History

**What to build:** Users move Opportunities between Stages, including closing them as Won, Lost or Cancelled and reopening them. Closed Dates are handled automatically but can be edited, and every Opportunity has a permanent Stage History shown in a History tab.

**Blocked by:** 04 (Opportunities and the default Pipeline)

**Status:** ready-for-agent

- [ ] An Opportunity's Stage can be changed to any Stage, Open or Closed, by any User
- [ ] An Opportunity can be created directly in a Closed Stage
- [ ] Entering a Closed Stage sets Closed Date to today unless one is supplied; Closed Date is editable while closed; moving to an Open Stage clears it
- [ ] Creating an Opportunity writes the first Stage History entry ("— → Stage"); every Stage change writes an entry with from-Stage, to-Stage, timestamp and acting User
- [ ] Stage names are copied into each entry when written
- [ ] Stage History has a read endpoint and no update or delete endpoints; it is deleted with its Opportunity
- [ ] Opportunity page lets the User change Stage and edit Closed Date; a History tab lists entries newest first
- [ ] Seed Opportunities include closed ones and plausible Stage History
- [ ] API tests (fixed clock) cover Closed Date set/clear/edit, creation in a Closed Stage, history entries on create and change, and history removal on Opportunity delete

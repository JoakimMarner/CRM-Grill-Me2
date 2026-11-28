# Sales CRM

A multi-tenant B2B sales CRM for tracking the businesses a sales team sells to, the people at those businesses, and the deals in progress.

## Tenancy

**Workspace**:
The tenant: one customer organisation using the CRM, which owns and isolates all of its **Companies**, **Contacts**, **Opportunities** and **Pipeline**. Has a single currency.
_Avoid_: Tenant, Organization, Account

**User**:
A person who signs in to the CRM; belongs to exactly one **Workspace**.
_Avoid_: Member, Seat, Rep

**Admin**:
A **User** who may also change their **Workspace**'s configuration: its **Stages**, **Contact Roles**, name and currency.
_Avoid_: Role, User type, Permission level, Superuser

## Sales

**Company**:
A business the **Workspace** sells to.
_Avoid_: Account, Organization, Customer, Client

**Contact**:
A person who works at exactly one **Company**.
_Avoid_: Person, Lead

**Opportunity**:
A potential deal with exactly one **Company**, owned by one **User**, sitting in one **Stage**, and optionally involving some of that Company's **Contacts**.
_Avoid_: Deal, Lead

**Owner**:
The **User** responsible for an **Opportunity**; defaults to its **Creator** and can be reassigned.
_Avoid_: Assignee, Rep, Salesperson

**Creator**:
The **User** who created a **Company**, **Contact** or **Opportunity**; the only non-**Admin** allowed to delete it.
_Avoid_: Author (reserved for **Notes**), Created by

**Amount**:
The expected value of an **Opportunity**, in its **Workspace**'s currency.
_Avoid_: Value, Deal size

**Expected Close Date**:
The date an **Opportunity** is expected to reach a **Closed Stage**.
_Avoid_: Close date, Due date

## Pipeline

**Pipeline**:
The single ordered sequence of **Stages** that every **Opportunity** in a **Workspace** moves through.
_Avoid_: Funnel

**Stage**:
One step in a **Workspace**'s **Pipeline**, with a name, a position and a **Win Probability**. Either an **Open Stage** or a **Closed Stage**.
_Avoid_: Funnel stage, Status, Phase, Outcome

**Open Stage**:
A **Stage** for an **Opportunity** still being worked; Workspaces can add, rename, reorder and remove them.
_Avoid_: Active stage

**Closed Stage**:
One of the three permanent **Stages** (**Won**, **Lost**, **Cancelled**) that end an **Opportunity**; they can be renamed but never removed.
_Avoid_: Outcome, Final stage

**Won**:
The **Closed Stage** for an **Opportunity** the buyer decided to buy from us.

**Lost**:
The **Closed Stage** for an **Opportunity** where the buyer decided against us, choosing a competitor or doing nothing.

**Cancelled**:
The **Closed Stage** for an **Opportunity** withdrawn before any decision, because the buyer's project died or we disqualified it.
_Avoid_: Abandoned, Disqualified

**Closed Date**:
The date an **Opportunity** entered a **Closed Stage**; it has none while in an **Open Stage**.

**Win Probability**:
The likelihood, from 0 to 100%, that an **Opportunity** in a given **Stage** will be won.
_Avoid_: Probability, Confidence, Weight

## Forecasting

**Weighted Forecast**:
The sum of **Amount** × **Win Probability** over **Opportunities** in **Open Stages**.
_Avoid_: Weighted pipeline, Forecast value

**Open Pipeline**:
The unweighted sum of **Amount** over **Opportunities** in **Open Stages**.
_Avoid_: Pipeline value, Total pipeline

**Overdue**:
Describes an **Opportunity** in an **Open Stage** whose **Expected Close Date** has passed.
_Avoid_: Late, Slipped

**Win Rate**:
**Won** Opportunities divided by all Opportunities in a **Closed Stage** (Won, Lost and Cancelled).
_Avoid_: Close rate, Conversion rate

## Relationships

**Contact Role**:
The part a **Contact** plays in one particular **Opportunity**, chosen from a **Workspace**-wide list; **Stakeholder** is the default.
_Avoid_: Role, Persona, Buying role

**Stakeholder**:
The default **Contact Role**, given to a **Contact** when first linked to an **Opportunity**.

**Inactive Contact Role**:
A **Contact Role** an **Admin** has retired: it can no longer be chosen, but stays on the links that already carry it.
_Avoid_: Deleted role, Archived role

## History

**Note**:
A permanent, unchangeable piece of text written by a **User** on exactly one **Company**, **Contact** or **Opportunity**.
_Avoid_: Comment, Activity, Memo

**Stage History**:
The permanent record of every **Stage** an **Opportunity** has moved through, with when and by which **User**.
_Avoid_: Audit log, Activity log, Timeline

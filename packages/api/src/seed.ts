// Hand-written demo seed. `pnpm reset` writes it to the data file.
import {
  type Company,
  CompanyId,
  type CompanyInput,
  type Contact,
  ContactId,
  type ContactInput,
  type Opportunity,
  type OpportunityContact,
  OpportunityId,
  type OpportunityInput,
  type StageHistoryEntry,
  StageHistoryEntryId,
  UserId,
  WorkspaceId,
  type Note,
  NoteId,
  type NoteParentType
} from "@crm/domain"
import { defaultPipeline, defaultStageId } from "./defaultPipeline.ts"
import { defaultContactRoleId, defaultContactRoles } from "./defaultContactRoles.ts"
import type { Dataset } from "./repository/Dataset.ts"

const nordlicht = WorkspaceId.make("ws-nordlicht")
const harbour = WorkspaceId.make("ws-harbour")

const anna = UserId.make("u-anna")
const lukas = UserId.make("u-lukas")
const mia = UserId.make("u-mia")
const oliver = UserId.make("u-oliver")
const grace = UserId.make("u-grace")
const tom = UserId.make("u-tom")

const SEEDED_AT = "2026-01-12T09:00:00.000Z"

const company = (workspaceId: WorkspaceId, id: string, createdBy: UserId, fields: CompanyInput): Company => ({
  id: CompanyId.make(id),
  workspaceId,
  ...fields,
  createdBy,
  createdAt: SEEDED_AT,
  updatedAt: SEEDED_AT
})

const contact = (
  workspaceId: WorkspaceId,
  id: string,
  createdBy: UserId,
  companyId: string,
  fields: Omit<ContactInput, "companyId">
): Contact => ({
  id: ContactId.make(id),
  workspaceId,
  ...fields,
  companyId: CompanyId.make(companyId),
  createdBy,
  createdAt: SEEDED_AT,
  updatedAt: SEEDED_AT
})

/** `stage` is the default Stage key, e.g. "propose"; the Creator is the Owner. */
const opportunity = (
  workspaceId: WorkspaceId,
  id: string,
  stage: string,
  fields: Omit<OpportunityInput, "companyId"> & { readonly companyId: string; readonly closedDate?: string }
): Opportunity => ({
  id: OpportunityId.make(id),
  workspaceId,
  ...fields,
  companyId: CompanyId.make(fields.companyId),
  stageId: defaultStageId(workspaceId, stage),
  createdBy: fields.ownerId,
  createdAt: SEEDED_AT,
  updatedAt: SEEDED_AT
})

const link = (
  workspaceId: WorkspaceId,
  opportunityId: string,
  contactId: string,
  roleKey: string
): OpportunityContact => ({
  workspaceId,
  opportunityId: OpportunityId.make(opportunityId),
  contactId: ContactId.make(contactId),
  contactRoleId: defaultContactRoleId(workspaceId, roleKey)
})

const note = (
  workspaceId: WorkspaceId,
  id: string,
  authorId: UserId,
  parentType: NoteParentType,
  parentId: string,
  createdAt: string,
  text: string
): Note => ({ id: NoteId.make(id), workspaceId, text, authorId, parentType, parentId, createdAt })

// Expected Close Dates: Feb 2026 is Overdue from mid-Feb 2026 on; 2027 dates stay ahead for a while.
// Stage History is derived from these records below.
const records: Omit<Dataset, "stageHistory"> = {
  workspaces: [
    { id: nordlicht, name: "Nordlicht GmbH", currency: "EUR" },
    { id: harbour, name: "Harbour & Pine Ltd", currency: "GBP" }
  ],
  users: [
    { id: anna, name: "Anna Berg", workspaceId: nordlicht, isAdmin: true },
    { id: lukas, name: "Lukas Weber", workspaceId: nordlicht, isAdmin: false },
    { id: mia, name: "Mia Schmidt", workspaceId: nordlicht, isAdmin: false },
    { id: oliver, name: "Oliver Hughes", workspaceId: harbour, isAdmin: true },
    { id: grace, name: "Grace Patel", workspaceId: harbour, isAdmin: false },
    { id: tom, name: "Tom Reid", workspaceId: harbour, isAdmin: false }
  ],
  companies: [
    // Nordlicht GmbH
    company(nordlicht, "co-nl-alpenblick", lukas, {
      name: "Alpenblick Hotels",
      website: "https://alpenblick.example",
      industry: "Hospitality",
      phone: "+49 8821 4400",
      city: "Garmisch-Partenkirchen",
      country: "Germany"
    }),
    company(nordlicht, "co-nl-rheinwerk", anna, {
      name: "Rheinwerk Maschinenbau",
      website: "https://rheinwerk.example",
      industry: "Manufacturing",
      city: "Duisburg",
      country: "Germany"
    }),
    company(nordlicht, "co-nl-donau-logistik", mia, {
      name: "Donau Logistik",
      industry: "Logistics",
      phone: "+43 1 712 3300",
      city: "Vienna",
      country: "Austria"
    }),
    company(nordlicht, "co-nl-bergkristall", lukas, {
      name: "Bergkristall Pharma",
      website: "https://bergkristall.example",
      industry: "Pharmaceuticals",
      city: "Basel",
      country: "Switzerland"
    }),
    company(nordlicht, "co-nl-elbtal", mia, {
      name: "Elbtal Energie",
      industry: "Energy",
      city: "Dresden",
      country: "Germany"
    }),
    company(nordlicht, "co-nl-hansa-medien", anna, {
      name: "Hansa Medien",
      website: "https://hansa-medien.example",
      industry: "Media",
      city: "Hamburg",
      country: "Germany"
    }),
    company(nordlicht, "co-nl-isar-software", lukas, {
      name: "Isar Software",
      website: "https://isar-software.example",
      industry: "Software",
      phone: "+49 89 2019 870",
      city: "Munich",
      country: "Germany"
    }),
    company(nordlicht, "co-nl-moselgold", mia, { name: "Moselgold Weinkellerei", industry: "Food & Beverage" }),
    company(nordlicht, "co-nl-nordsee-bau", anna, {
      name: "Nordsee Bau",
      industry: "Construction",
      city: "Bremen",
      country: "Germany"
    }),
    company(nordlicht, "co-nl-schwarzwald-optik", lukas, {
      name: "Schwarzwald Optik",
      industry: "Retail",
      city: "Freiburg",
      country: "Germany"
    }),

    // Harbour & Pine Ltd
    company(harbour, "co-hp-bristol-boatworks", grace, {
      name: "Bristol Boatworks",
      website: "https://bristolboatworks.example",
      industry: "Marine",
      phone: "+44 117 496 0123",
      city: "Bristol",
      country: "United Kingdom"
    }),
    company(harbour, "co-hp-caledonian", oliver, {
      name: "Caledonian Distillers",
      website: "https://caledonian.example",
      industry: "Food & Beverage",
      city: "Inverness",
      country: "United Kingdom"
    }),
    company(harbour, "co-hp-dover-freight", tom, {
      name: "Dover Freight",
      industry: "Logistics",
      phone: "+44 1304 960 456",
      city: "Dover",
      country: "United Kingdom"
    }),
    company(harbour, "co-hp-emerald-health", grace, {
      name: "Emerald Health",
      website: "https://emeraldhealth.example",
      industry: "Healthcare",
      city: "Dublin",
      country: "Ireland"
    }),
    company(harbour, "co-hp-fenland-farms", tom, {
      name: "Fenland Farms",
      industry: "Agriculture",
      city: "Ely",
      country: "United Kingdom"
    }),
    company(harbour, "co-hp-greenwich-analytics", oliver, {
      name: "Greenwich Analytics",
      website: "https://greenwich-analytics.example",
      industry: "Software",
      city: "London",
      country: "United Kingdom"
    }),
    company(harbour, "co-hp-highland-outdoor", grace, {
      name: "Highland Outdoor",
      industry: "Retail",
      city: "Aviemore",
      country: "United Kingdom"
    }),
    company(harbour, "co-hp-mersey-energy", tom, {
      name: "Mersey Energy",
      website: "https://merseyenergy.example",
      industry: "Energy",
      city: "Liverpool",
      country: "United Kingdom"
    }),
    company(harbour, "co-hp-pennine-print", oliver, { name: "Pennine Print", industry: "Media" }),
    company(harbour, "co-hp-solent-yachts", grace, {
      name: "Solent Yachts",
      industry: "Marine",
      city: "Southampton",
      country: "United Kingdom"
    })
  ],
  contacts: [
    // Nordlicht GmbH
    contact(nordlicht, "ct-nl-katrin-huber", lukas, "co-nl-alpenblick", {
      firstName: "Katrin",
      lastName: "Huber",
      email: "k.huber@alpenblick.example",
      phone: "+49 8821 4401",
      jobTitle: "General Manager"
    }),
    contact(nordlicht, "ct-nl-florian-maier", lukas, "co-nl-alpenblick", {
      firstName: "Florian",
      lastName: "Maier",
      email: "f.maier@alpenblick.example",
      jobTitle: "IT Lead"
    }),
    contact(nordlicht, "ct-nl-jonas-krueger", anna, "co-nl-rheinwerk", {
      firstName: "Jonas",
      lastName: "Krüger",
      email: "jonas.krueger@rheinwerk.example",
      jobTitle: "Head of Procurement"
    }),
    contact(nordlicht, "ct-nl-sabine-wolf", anna, "co-nl-rheinwerk", {
      firstName: "Sabine",
      lastName: "Wolf",
      email: "sabine.wolf@rheinwerk.example",
      phone: "+49 203 5550 12",
      jobTitle: "CFO"
    }),
    contact(nordlicht, "ct-nl-lena-gruber", mia, "co-nl-donau-logistik", {
      firstName: "Lena",
      lastName: "Gruber",
      email: "lena.gruber@donau.example",
      jobTitle: "Operations Director"
    }),
    contact(nordlicht, "ct-nl-marco-steiner", lukas, "co-nl-bergkristall", {
      firstName: "Marco",
      lastName: "Steiner",
      email: "m.steiner@bergkristall.example",
      jobTitle: "Head of Quality"
    }),
    contact(nordlicht, "ct-nl-petra-lange", mia, "co-nl-elbtal", {
      firstName: "Petra",
      lastName: "Lange",
      jobTitle: "Energy Trading Manager"
    }),
    contact(nordlicht, "ct-nl-tobias-fischer", anna, "co-nl-hansa-medien", {
      firstName: "Tobias",
      lastName: "Fischer",
      email: "t.fischer@hansa-medien.example",
      jobTitle: "Managing Editor"
    }),
    contact(nordlicht, "ct-nl-julia-hofmann", lukas, "co-nl-isar-software", {
      firstName: "Julia",
      lastName: "Hofmann",
      email: "julia@isar-software.example",
      phone: "+49 89 2019 871",
      jobTitle: "CTO"
    }),
    contact(nordlicht, "ct-nl-stefan-becker", lukas, "co-nl-isar-software", {
      firstName: "Stefan",
      lastName: "Becker",
      email: "stefan@isar-software.example",
      jobTitle: "VP Sales"
    }),
    contact(nordlicht, "ct-nl-weber", mia, "co-nl-moselgold", { lastName: "Weber", jobTitle: "Owner" }),
    contact(nordlicht, "ct-nl-nina-schulz", anna, "co-nl-nordsee-bau", {
      firstName: "Nina",
      lastName: "Schulz",
      email: "n.schulz@nordsee-bau.example",
      jobTitle: "Project Manager"
    }),

    // Harbour & Pine Ltd
    contact(harbour, "ct-hp-james-carter", grace, "co-hp-bristol-boatworks", {
      firstName: "James",
      lastName: "Carter",
      email: "james@bristolboatworks.example",
      phone: "+44 117 496 0124",
      jobTitle: "Managing Director"
    }),
    contact(harbour, "ct-hp-sophie-turner", grace, "co-hp-bristol-boatworks", {
      firstName: "Sophie",
      lastName: "Turner",
      email: "sophie@bristolboatworks.example",
      jobTitle: "Finance Director"
    }),
    contact(harbour, "ct-hp-callum-fraser", oliver, "co-hp-caledonian", {
      firstName: "Callum",
      lastName: "Fraser",
      email: "callum.fraser@caledonian.example",
      jobTitle: "Head Distiller"
    }),
    contact(harbour, "ct-hp-emma-walsh", tom, "co-hp-dover-freight", {
      firstName: "Emma",
      lastName: "Walsh",
      email: "emma.walsh@doverfreight.example",
      phone: "+44 1304 960 457",
      jobTitle: "Logistics Manager"
    }),
    contact(harbour, "ct-hp-daniel-price", tom, "co-hp-dover-freight", {
      firstName: "Daniel",
      lastName: "Price",
      jobTitle: "Fleet Coordinator"
    }),
    contact(harbour, "ct-hp-aoife-byrne", grace, "co-hp-emerald-health", {
      firstName: "Aoife",
      lastName: "Byrne",
      email: "aoife.byrne@emeraldhealth.example",
      jobTitle: "Chief Medical Officer"
    }),
    contact(harbour, "ct-hp-george-hall", tom, "co-hp-fenland-farms", {
      firstName: "George",
      lastName: "Hall",
      jobTitle: "Farm Manager"
    }),
    contact(harbour, "ct-hp-priya-shah", oliver, "co-hp-greenwich-analytics", {
      firstName: "Priya",
      lastName: "Shah",
      email: "priya@greenwich-analytics.example",
      jobTitle: "Head of Data"
    }),
    contact(harbour, "ct-hp-ben-morgan", oliver, "co-hp-greenwich-analytics", {
      firstName: "Ben",
      lastName: "Morgan",
      email: "ben@greenwich-analytics.example",
      jobTitle: "CEO"
    }),
    contact(harbour, "ct-hp-isla-mackenzie", grace, "co-hp-highland-outdoor", {
      firstName: "Isla",
      lastName: "Mackenzie",
      jobTitle: "Store Manager"
    }),
    contact(harbour, "ct-hp-ryan-hughes", tom, "co-hp-mersey-energy", {
      firstName: "Ryan",
      lastName: "Hughes",
      email: "ryan.hughes@merseyenergy.example",
      phone: "+44 151 496 0789",
      jobTitle: "Procurement Lead"
    }),
    contact(harbour, "ct-hp-olivia-reed", grace, "co-hp-solent-yachts", {
      firstName: "Olivia",
      lastName: "Reed",
      email: "olivia@solentyachts.example",
      jobTitle: "Sales Director"
    })
  ],
  stages: [...defaultPipeline(nordlicht), ...defaultPipeline(harbour)],
  opportunities: [
    // Nordlicht GmbH (EUR)
    opportunity(nordlicht, "op-nl-rheinwerk-line", "qualify", {
      name: "Rheinwerk assembly line sensors",
      amount: 4_800_000,
      expectedCloseDate: "2027-03-31",
      ownerId: anna,
      companyId: "co-nl-rheinwerk"
    }),
    opportunity(nordlicht, "op-nl-donau-fleet", "discover", {
      name: "Donau fleet tracking",
      amount: 2_250_000,
      expectedCloseDate: "2026-02-27",
      ownerId: mia,
      companyId: "co-nl-donau-logistik"
    }),
    opportunity(nordlicht, "op-nl-bergkristall-lab", "demo", {
      name: "Bergkristall lab rollout",
      amount: 7_500_000,
      expectedCloseDate: "2027-01-29",
      ownerId: lukas,
      companyId: "co-nl-bergkristall"
    }),
    opportunity(nordlicht, "op-nl-elbtal-grid", "propose", {
      name: "Elbtal grid monitoring",
      amount: 12_000_000,
      expectedCloseDate: "2027-02-26",
      ownerId: mia,
      companyId: "co-nl-elbtal"
    }),
    opportunity(nordlicht, "op-nl-isar-licences", "negotiate", {
      name: "Isar Software licences",
      amount: 960_000,
      expectedCloseDate: "2026-02-13",
      ownerId: lukas,
      companyId: "co-nl-isar-software"
    }),
    opportunity(nordlicht, "op-nl-hansa-portal", "propose", {
      name: "Hansa Medien partner portal",
      amount: 3_150_000,
      expectedCloseDate: "2027-04-30",
      ownerId: anna,
      companyId: "co-nl-hansa-medien"
    }),
    // Closed (see HISTORY_PATHS for how they got there)
    opportunity(nordlicht, "op-nl-donau-warehouse", "won", {
      name: "Donau warehouse scanners",
      amount: 3_600_000,
      expectedCloseDate: "2026-02-13",
      closedDate: "2026-02-11",
      ownerId: mia,
      companyId: "co-nl-donau-logistik"
    }),
    opportunity(nordlicht, "op-nl-nordsee-site", "lost", {
      name: "Nordsee Bau site monitoring",
      amount: 1_900_000,
      expectedCloseDate: "2026-02-27",
      closedDate: "2026-01-30",
      ownerId: anna,
      companyId: "co-nl-nordsee-bau"
    }),
    opportunity(nordlicht, "op-nl-moselgold-shop", "cancelled", {
      name: "Moselgold online shop",
      amount: 450_000,
      expectedCloseDate: "2026-03-31",
      closedDate: "2026-01-24",
      ownerId: mia,
      companyId: "co-nl-moselgold"
    }),
    opportunity(nordlicht, "op-nl-isar-support", "won", {
      name: "Isar Software support contract",
      amount: 1_200_000,
      expectedCloseDate: "2025-12-19",
      closedDate: "2025-12-18",
      ownerId: lukas,
      companyId: "co-nl-isar-software"
    }),

    // Harbour & Pine Ltd (GBP)
    // Closed (see HISTORY_PATHS for how they got there)
    opportunity(harbour, "op-hp-fenland-sensors", "won", {
      name: "Fenland soil sensors",
      amount: 2_750_000,
      expectedCloseDate: "2026-02-13",
      closedDate: "2026-02-11",
      ownerId: tom,
      companyId: "co-hp-fenland-farms"
    }),
    opportunity(harbour, "op-hp-highland-pos", "lost", {
      name: "Highland Outdoor tills",
      amount: 1_100_000,
      expectedCloseDate: "2026-02-27",
      closedDate: "2026-01-30",
      ownerId: grace,
      companyId: "co-hp-highland-outdoor"
    }),
    opportunity(harbour, "op-hp-greenwich-pilot", "cancelled", {
      name: "Greenwich forecasting pilot",
      amount: 600_000,
      expectedCloseDate: "2026-03-31",
      closedDate: "2026-01-24",
      ownerId: oliver,
      companyId: "co-hp-greenwich-analytics"
    }),
    opportunity(harbour, "op-hp-caledonian-labels", "won", {
      name: "Caledonian label printing",
      amount: 980_000,
      expectedCloseDate: "2025-12-19",
      closedDate: "2025-12-18",
      ownerId: oliver,
      companyId: "co-hp-caledonian"
    }),
    // Open
    opportunity(harbour, "op-hp-caledonian-casks", "qualify", {
      name: "Caledonian cask tracking",
      amount: 1_800_000,
      expectedCloseDate: "2027-02-26",
      ownerId: oliver,
      companyId: "co-hp-caledonian"
    }),
    opportunity(harbour, "op-hp-dover-depot", "discover", {
      name: "Dover depot scheduling",
      amount: 2_400_000,
      expectedCloseDate: "2026-02-20",
      ownerId: tom,
      companyId: "co-hp-dover-freight"
    }),
    opportunity(harbour, "op-hp-emerald-clinics", "demo", {
      name: "Emerald clinics booking",
      amount: 5_600_000,
      expectedCloseDate: "2027-01-29",
      ownerId: grace,
      companyId: "co-hp-emerald-health"
    }),
    opportunity(harbour, "op-hp-greenwich-dash", "propose", {
      name: "Greenwich dashboards",
      amount: 890_000,
      expectedCloseDate: "2027-03-31",
      ownerId: oliver,
      companyId: "co-hp-greenwich-analytics"
    }),
    opportunity(harbour, "op-hp-mersey-meters", "negotiate", {
      name: "Mersey smart meters",
      amount: 15_000_000,
      expectedCloseDate: "2026-02-06",
      ownerId: tom,
      companyId: "co-hp-mersey-energy"
    }),
    opportunity(harbour, "op-hp-solent-charter", "negotiate", {
      name: "Solent charter platform",
      amount: 3_200_000,
      expectedCloseDate: "2027-05-28",
      ownerId: grace,
      companyId: "co-hp-solent-yachts"
    })
  ],
  contactRoles: [...defaultContactRoles(nordlicht), ...defaultContactRoles(harbour)],
  // Each Contact works at the Opportunity's Company.
  opportunityContacts: [
    // Nordlicht GmbH
    link(nordlicht, "op-nl-rheinwerk-line", "ct-nl-jonas-krueger", "decision-maker"),
    link(nordlicht, "op-nl-rheinwerk-line", "ct-nl-sabine-wolf", "technical-buyer"),
    link(nordlicht, "op-nl-donau-fleet", "ct-nl-lena-gruber", "champion"),
    link(nordlicht, "op-nl-elbtal-grid", "ct-nl-petra-lange", "economic-buyer"),
    link(nordlicht, "op-nl-isar-licences", "ct-nl-julia-hofmann", "champion"),
    link(nordlicht, "op-nl-isar-licences", "ct-nl-stefan-becker", "end-user"),
    link(nordlicht, "op-nl-hansa-portal", "ct-nl-tobias-fischer", "stakeholder"),
    // Harbour & Pine Ltd
    link(harbour, "op-hp-caledonian-casks", "ct-hp-callum-fraser", "stakeholder"),
    link(harbour, "op-hp-dover-depot", "ct-hp-daniel-price", "influencer"),
    link(harbour, "op-hp-emerald-clinics", "ct-hp-aoife-byrne", "decision-maker"),
    link(harbour, "op-hp-greenwich-dash", "ct-hp-priya-shah", "economic-buyer"),
    link(harbour, "op-hp-greenwich-dash", "ct-hp-ben-morgan", "technical-buyer"),
    link(harbour, "op-hp-mersey-meters", "ct-hp-ryan-hughes", "champion"),
    link(harbour, "op-hp-solent-charter", "ct-hp-olivia-reed", "end-user")
  ],
  notes: [
    note(nordlicht, "nt-nl-alpenblick-1", lukas, "company", "co-nl-alpenblick", "2026-01-20T10:15:00.000Z",
      "Met the operations director at the Innsbruck trade fair. Five hotels, all on paper bookings."),
    note(nordlicht, "nt-nl-alpenblick-2", anna, "company", "co-nl-alpenblick", "2026-02-11T14:30:00.000Z",
      "Budget for next year is approved; they want a proposal before the summer season."),
    note(nordlicht, "nt-nl-katrin-1", lukas, "contact", "ct-nl-katrin-huber", "2026-01-22T09:00:00.000Z",
      "Prefers calls in the morning. Decides together with the finance team."),
    note(nordlicht, "nt-nl-elbtal-1", mia, "opportunity", "op-nl-elbtal-grid", "2026-02-03T16:45:00.000Z",
      "Pilot on two substations went well. Legal is reviewing the data processing agreement."),
    note(nordlicht, "nt-nl-elbtal-2", mia, "opportunity", "op-nl-elbtal-grid", "2026-03-02T11:20:00.000Z",
      "Asked for a revised quote with three-year pricing."),
    note(harbour, "nt-hp-dover-1", tom, "company", "co-hp-dover-freight", "2026-01-19T13:00:00.000Z",
      "Moving to a new depot in Q2; scheduling is their biggest headache."),
    note(harbour, "nt-hp-emma-1", tom, "contact", "ct-hp-emma-walsh", "2026-01-26T15:10:00.000Z",
      "Emma owns the depot budget. Sends weekly updates on Fridays."),
    note(harbour, "nt-hp-james-1", grace, "contact", "ct-hp-james-carter", "2026-02-05T10:00:00.000Z",
      "Interested in the yard management add-on; follow up after the boat show."),
    note(harbour, "nt-hp-mersey-1", tom, "opportunity", "op-hp-mersey-meters", "2026-02-02T09:30:00.000Z",
      "Procurement wants two more references before signing."),
    note(harbour, "nt-hp-mersey-2", oliver, "opportunity", "op-hp-mersey-meters", "2026-02-24T17:05:00.000Z",
      "Close date slipped: their board meets again in March."),
    note(harbour, "nt-hp-solent-1", grace, "opportunity", "op-hp-solent-charter", "2026-03-04T12:40:00.000Z",
      "Demo for the charter desk booked for next week.")
  ]
}

// ---- Stage History ----

const OPEN_KEYS = ["qualify", "discover", "demo", "propose", "negotiate"]
const HISTORY_STEP_MS = 6 * 24 * 60 * 60 * 1000

/**
 * The Stage keys each seeded Opportunity moved through. Open ones not listed
 * walked up the Pipeline from Qualify; the backfilled Won deals were created
 * directly in Won. Closed Dates above match the last step's date.
 */
const HISTORY_PATHS: Record<string, ReadonlyArray<string>> = {
  "op-nl-donau-warehouse": [...OPEN_KEYS, "won"],
  "op-nl-nordsee-site": ["qualify", "discover", "demo", "lost"],
  "op-nl-moselgold-shop": ["qualify", "discover", "cancelled"],
  "op-nl-isar-support": ["won"],
  "op-hp-fenland-sensors": [...OPEN_KEYS, "won"],
  "op-hp-highland-pos": ["qualify", "discover", "demo", "lost"],
  "op-hp-greenwich-pilot": ["qualify", "discover", "cancelled"],
  "op-hp-caledonian-labels": ["won"]
}

/** One entry per step, from creation on, six days apart, by the Owner. */
const stageHistoryOf = (o: Opportunity): ReadonlyArray<StageHistoryEntry> => {
  const pipeline = defaultPipeline(o.workspaceId)
  const currentKey = o.stageId.slice(`st-${o.workspaceId}-`.length)
  const path = HISTORY_PATHS[o.id] ?? OPEN_KEYS.slice(0, OPEN_KEYS.indexOf(currentKey) + 1)
  const stageOf = (key: string) => pipeline.find((s) => s.id === defaultStageId(o.workspaceId, key))!
  return path.map((key, i) => {
    const to = stageOf(key)
    const from = i === 0 ? undefined : stageOf(path[i - 1]!)
    return {
      id: StageHistoryEntryId.make(`sh-${o.id}-${i + 1}`),
      workspaceId: o.workspaceId,
      opportunityId: o.id,
      ...(from === undefined ? {} : { fromStageId: from.id, fromStageName: from.name }),
      toStageId: to.id,
      toStageName: to.name,
      changedAt: new Date(Date.parse(SEEDED_AT) + i * HISTORY_STEP_MS).toISOString(),
      changedBy: o.ownerId
    }
  })
}

export const seed: Dataset = { ...records, stageHistory: records.opportunities.flatMap(stageHistoryOf) }

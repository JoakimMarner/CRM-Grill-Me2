// Hand-written demo seed. `pnpm reset` writes it to the data file.
// Every date is written as a number of days relative to the (UTC) day the seed
// is applied, so the demo always has Overdue Opportunities, recent wins and a Pipeline
// over the next six months.
import {
  type Company,
  CompanyId,
  type CompanyInput,
  type Contact,
  ContactId,
  type ContactInput,
  type Note,
  NoteId,
  type NoteParentType,
  type Opportunity,
  type OpportunityContact,
  OpportunityContactId,
  OpportunityId,
  type OpportunityInput,
  type StageHistoryEntry,
  StageHistoryEntryId,
  UserId,
  WorkspaceId
} from "@crm/domain"
import { defaultContactRoleId, defaultContactRoles } from "./defaultContactRoles.ts"
import { defaultPipeline, defaultStageId } from "./defaultPipeline.ts"
import type { Dataset } from "./repository/Dataset.ts"
import { stageHistoryEntry } from "./repository/stageHistory.ts"

const nordlicht = WorkspaceId.make("ws-nordlicht")
const harbour = WorkspaceId.make("ws-harbour")

const anna = UserId.make("u-anna")
const lukas = UserId.make("u-lukas")
const mia = UserId.make("u-mia")
const oliver = UserId.make("u-oliver")
const grace = UserId.make("u-grace")
const tom = UserId.make("u-tom")

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

/** Companies and Contacts were all entered this many days before the seed is applied. */
const SEEDED_DAYS_AGO = 180
/** Open Opportunities moved at most this often on their way to their current Stage. */
const MAX_STEP_MS = 14 * DAY_MS

const OPEN_KEYS = ["qualify", "discover", "demo", "propose", "negotiate"]

/**
 * The Stage keys each closed seeded Opportunity moved through. Open ones walk
 * up the Pipeline from Qualify to their current Stage. A one-step path is a
 * backfilled Opportunity: created directly in its Closed Stage, after its Closed Date.
 */
const HISTORY_PATHS: Record<string, ReadonlyArray<string>> = {
  // Nordlicht GmbH
  "op-nl-donau-warehouse": [...OPEN_KEYS, "won"],
  "op-nl-nordsee-site": ["qualify", "discover", "demo", "lost"],
  "op-nl-moselgold-shop": ["qualify", "discover", "cancelled"],
  "op-nl-isar-support": ["won"],
  "op-nl-hansa-newsletter": [...OPEN_KEYS, "won"],
  "op-nl-bergkristall-audit": ["qualify", "discover", "propose", "won"],
  "op-nl-rheinwerk-energy": [...OPEN_KEYS, "won"],
  "op-nl-elbtal-forecast": ["qualify", "discover", "demo", "propose", "lost"],
  "op-nl-moselgold-labels": ["qualify", "discover", "lost"],
  "op-nl-isar-training": ["qualify", "cancelled"],
  // Harbour & Pine Ltd
  "op-hp-fenland-sensors": [...OPEN_KEYS, "won"],
  "op-hp-highland-pos": ["qualify", "discover", "demo", "lost"],
  "op-hp-greenwich-pilot": ["qualify", "discover", "cancelled"],
  "op-hp-caledonian-labels": ["won"],
  "op-hp-solent-portal": [...OPEN_KEYS, "won"],
  "op-hp-greenwich-training": ["qualify", "discover", "propose", "won"],
  "op-hp-emerald-rostering": [...OPEN_KEYS, "won"],
  "op-hp-mersey-audit": ["qualify", "discover", "demo", "propose", "lost"],
  "op-hp-highland-rfid": ["qualify", "discover", "lost"],
  "op-hp-fenland-weather": ["qualify", "cancelled"]
}

/** The seed as it is on the UTC day of `now`. */
export const makeSeed = (now: Date): Dataset => {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  /** The calendar date `offset` days from today (negative = in the past). */
  const day = (offset: number) => new Date(midnight + offset * DAY_MS).toISOString().slice(0, 10)
  /** An instant on that date, at `time` (HH:mm, UTC). */
  const at = (offset: number, time: string) => `${day(offset)}T${time}:00.000Z`
  const seededAt = at(-SEEDED_DAYS_AGO, "09:00")

  const company = (workspaceId: WorkspaceId, id: string, createdBy: UserId, fields: CompanyInput): Company => ({
    id: CompanyId.make(id),
    workspaceId,
    ...fields,
    createdBy,
    createdAt: seededAt,
    updatedAt: seededAt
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
    createdAt: seededAt,
    updatedAt: seededAt
  })

  /**
   * `stage` is the default Stage key, e.g. "propose"; the Creator is the Owner.
   * `opened`, `expectedClose` and `closed` are days from today.
   */
  const opportunity = (
    workspaceId: WorkspaceId,
    id: string,
    stage: string,
    { closed, companyId, expectedClose, opened, ...fields }: Omit<OpportunityInput, "companyId" | "expectedCloseDate"> & {
      readonly companyId: string
      readonly opened: number
      readonly expectedClose: number
      readonly closed?: number
    }
  ): Opportunity => ({
    id: OpportunityId.make(id),
    workspaceId,
    ...fields,
    expectedCloseDate: day(expectedClose),
    ...(closed === undefined ? {} : { closedDate: day(closed) }),
    companyId: CompanyId.make(companyId),
    stageId: defaultStageId(workspaceId, stage),
    createdBy: fields.ownerId,
    createdAt: at(opened, "09:00"),
    updatedAt: at(opened, "09:00")
  })

  /** A link's timestamps are filled in below, from its Opportunity. */
  const link = (
    workspaceId: WorkspaceId,
    opportunityId: string,
    contactId: string,
    contactRoleKey: string
  ): Omit<OpportunityContact, "createdAt" | "updatedAt"> => ({
    id: OpportunityContactId.make(`oc-${opportunityId.slice("op-".length)}-${contactId.slice("ct-".length)}`),
    workspaceId,
    opportunityId: OpportunityId.make(opportunityId),
    contactId: ContactId.make(contactId),
    contactRoleId: defaultContactRoleId(workspaceId, contactRoleKey)
  })

  /** `daysAgo` and `time` give the Note's creation instant. */
  const note = (
    workspaceId: WorkspaceId,
    id: string,
    authorId: UserId,
    parentType: NoteParentType,
    parentId: string,
    daysAgo: number,
    time: string,
    text: string
  ): Note => ({ id: NoteId.make(id), workspaceId, text, authorId, parentType, parentId, createdAt: at(-daysAgo, time) })

  // Stage History and the links' timestamps are derived from these records below.
  const records: Omit<Dataset, "stageHistory" | "opportunityContacts"> & {
    readonly opportunityContacts: ReadonlyArray<ReturnType<typeof link>>
  } = {
    workspaces: [
      { id: nordlicht, name: "Nordlicht GmbH", currency: "EUR", createdAt: seededAt, updatedAt: seededAt },
      { id: harbour, name: "Harbour & Pine Ltd", currency: "GBP", createdAt: seededAt, updatedAt: seededAt }
    ],
    users: [
      { id: anna, name: "Anna Berg", workspaceId: nordlicht, isAdmin: true, createdAt: seededAt, updatedAt: seededAt },
      { id: lukas, name: "Lukas Weber", workspaceId: nordlicht, isAdmin: false, createdAt: seededAt, updatedAt: seededAt },
      { id: mia, name: "Mia Schmidt", workspaceId: nordlicht, isAdmin: false, createdAt: seededAt, updatedAt: seededAt },
      { id: oliver, name: "Oliver Hughes", workspaceId: harbour, isAdmin: true, createdAt: seededAt, updatedAt: seededAt },
      { id: grace, name: "Grace Patel", workspaceId: harbour, isAdmin: false, createdAt: seededAt, updatedAt: seededAt },
      { id: tom, name: "Tom Reid", workspaceId: harbour, isAdmin: false, createdAt: seededAt, updatedAt: seededAt }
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
      contact(nordlicht, "ct-nl-ralf-schmitt", mia, "co-nl-rheinwerk", {
        firstName: "Ralf",
        lastName: "Schmitt",
        email: "ralf.schmitt@rheinwerk.example",
        jobTitle: "Maintenance Lead"
      }),
      contact(nordlicht, "ct-nl-lena-gruber", mia, "co-nl-donau-logistik", {
        firstName: "Lena",
        lastName: "Gruber",
        email: "lena.gruber@donau.example",
        jobTitle: "Operations Director"
      }),
      contact(nordlicht, "ct-nl-michael-bauer", anna, "co-nl-donau-logistik", {
        firstName: "Michael",
        lastName: "Bauer",
        email: "michael.bauer@donau.example",
        jobTitle: "Customs Lead"
      }),
      contact(nordlicht, "ct-nl-anja-koch", lukas, "co-nl-donau-logistik", {
        firstName: "Anja",
        lastName: "Koch",
        phone: "+43 1 712 3317",
        jobTitle: "Yard Manager"
      }),
      contact(nordlicht, "ct-nl-marco-steiner", lukas, "co-nl-bergkristall", {
        firstName: "Marco",
        lastName: "Steiner",
        email: "m.steiner@bergkristall.example",
        jobTitle: "Head of Quality"
      }),
      contact(nordlicht, "ct-nl-eva-brandt", anna, "co-nl-bergkristall", {
        firstName: "Eva",
        lastName: "Brandt",
        email: "e.brandt@bergkristall.example",
        jobTitle: "QA Manager"
      }),
      contact(nordlicht, "ct-nl-lars-vogel", lukas, "co-nl-bergkristall", {
        firstName: "Lars",
        lastName: "Vogel",
        email: "l.vogel@bergkristall.example",
        jobTitle: "IT Director"
      }),
      contact(nordlicht, "ct-nl-petra-lange", mia, "co-nl-elbtal", {
        firstName: "Petra",
        lastName: "Lange",
        jobTitle: "Energy Trading Manager"
      }),
      contact(nordlicht, "ct-nl-felix-neumann", lukas, "co-nl-elbtal", {
        firstName: "Felix",
        lastName: "Neumann",
        email: "felix.neumann@elbtal.example",
        jobTitle: "Head of Metering"
      }),
      contact(nordlicht, "ct-nl-sophie-richter", mia, "co-nl-elbtal", {
        firstName: "Sophie",
        lastName: "Richter",
        email: "sophie.richter@elbtal.example",
        phone: "+49 351 4400 210",
        jobTitle: "CFO"
      }),
      contact(nordlicht, "ct-nl-tobias-fischer", anna, "co-nl-hansa-medien", {
        firstName: "Tobias",
        lastName: "Fischer",
        email: "t.fischer@hansa-medien.example",
        jobTitle: "Managing Editor"
      }),
      contact(nordlicht, "ct-nl-laura-koenig", anna, "co-nl-hansa-medien", {
        firstName: "Laura",
        lastName: "König",
        email: "l.koenig@hansa-medien.example",
        jobTitle: "Head of Marketing"
      }),
      contact(nordlicht, "ct-nl-ben-schaefer", lukas, "co-nl-hansa-medien", {
        firstName: "Ben",
        lastName: "Schäfer",
        jobTitle: "IT Manager"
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
      contact(nordlicht, "ct-nl-tim-zimmermann", mia, "co-nl-isar-software", {
        firstName: "Tim",
        lastName: "Zimmermann",
        email: "tim@isar-software.example",
        jobTitle: "Head of Operations"
      }),
      contact(nordlicht, "ct-nl-weber", mia, "co-nl-moselgold", { lastName: "Weber", jobTitle: "Owner" }),
      contact(nordlicht, "ct-nl-martin-klein", mia, "co-nl-moselgold", {
        firstName: "Martin",
        lastName: "Klein",
        email: "martin@moselgold.example",
        jobTitle: "Sales Manager"
      }),
      contact(nordlicht, "ct-nl-nina-schulz", anna, "co-nl-nordsee-bau", {
        firstName: "Nina",
        lastName: "Schulz",
        email: "n.schulz@nordsee-bau.example",
        jobTitle: "Project Manager"
      }),
      contact(nordlicht, "ct-nl-paul-hartmann", mia, "co-nl-nordsee-bau", {
        firstName: "Paul",
        lastName: "Hartmann",
        phone: "+49 421 7788 30",
        jobTitle: "Site Manager"
      }),
      contact(nordlicht, "ct-nl-katja-wagner", lukas, "co-nl-nordsee-bau", {
        firstName: "Katja",
        lastName: "Wagner",
        email: "k.wagner@nordsee-bau.example",
        jobTitle: "Safety Officer"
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
      contact(harbour, "ct-hp-morag-campbell", oliver, "co-hp-caledonian", {
        firstName: "Morag",
        lastName: "Campbell",
        email: "morag.campbell@caledonian.example",
        jobTitle: "Finance Director"
      }),
      contact(harbour, "ct-hp-euan-ross", tom, "co-hp-caledonian", {
        firstName: "Euan",
        lastName: "Ross",
        jobTitle: "Visitor Centre Manager"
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
      contact(harbour, "ct-hp-hannah-cole", oliver, "co-hp-dover-freight", {
        firstName: "Hannah",
        lastName: "Cole",
        email: "hannah.cole@doverfreight.example",
        jobTitle: "Customs Manager"
      }),
      contact(harbour, "ct-hp-aoife-byrne", grace, "co-hp-emerald-health", {
        firstName: "Aoife",
        lastName: "Byrne",
        email: "aoife.byrne@emeraldhealth.example",
        jobTitle: "Chief Medical Officer"
      }),
      contact(harbour, "ct-hp-ciaran-doyle", oliver, "co-hp-emerald-health", {
        firstName: "Ciarán",
        lastName: "Doyle",
        email: "ciaran.doyle@emeraldhealth.example",
        jobTitle: "IT Director"
      }),
      contact(harbour, "ct-hp-niamh-kelly", grace, "co-hp-emerald-health", {
        firstName: "Niamh",
        lastName: "Kelly",
        phone: "+353 1 555 0142",
        jobTitle: "Head of Nursing"
      }),
      contact(harbour, "ct-hp-george-hall", tom, "co-hp-fenland-farms", {
        firstName: "George",
        lastName: "Hall",
        jobTitle: "Farm Manager"
      }),
      contact(harbour, "ct-hp-lucy-barnes", tom, "co-hp-fenland-farms", {
        firstName: "Lucy",
        lastName: "Barnes",
        email: "lucy@fenlandfarms.example",
        jobTitle: "Agronomist"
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
      contact(harbour, "ct-hp-amara-okafor", tom, "co-hp-greenwich-analytics", {
        firstName: "Amara",
        lastName: "Okafor",
        email: "amara@greenwich-analytics.example",
        jobTitle: "Data Engineer"
      }),
      contact(harbour, "ct-hp-isla-mackenzie", grace, "co-hp-highland-outdoor", {
        firstName: "Isla",
        lastName: "Mackenzie",
        jobTitle: "Store Manager"
      }),
      contact(harbour, "ct-hp-fraser-grant", grace, "co-hp-highland-outdoor", {
        firstName: "Fraser",
        lastName: "Grant",
        email: "fraser@highlandoutdoor.example",
        jobTitle: "Ecommerce Manager"
      }),
      contact(harbour, "ct-hp-kirsty-munro", tom, "co-hp-highland-outdoor", {
        firstName: "Kirsty",
        lastName: "Munro",
        email: "kirsty@highlandoutdoor.example",
        jobTitle: "Finance Manager"
      }),
      contact(harbour, "ct-hp-ryan-hughes", tom, "co-hp-mersey-energy", {
        firstName: "Ryan",
        lastName: "Hughes",
        email: "ryan.hughes@merseyenergy.example",
        phone: "+44 151 496 0789",
        jobTitle: "Procurement Lead"
      }),
      contact(harbour, "ct-hp-sarah-lewis", grace, "co-hp-mersey-energy", {
        firstName: "Sarah",
        lastName: "Lewis",
        email: "sarah.lewis@merseyenergy.example",
        jobTitle: "Head of Billing"
      }),
      contact(harbour, "ct-hp-mark-evans", tom, "co-hp-mersey-energy", {
        firstName: "Mark",
        lastName: "Evans",
        email: "mark.evans@merseyenergy.example",
        jobTitle: "CFO"
      }),
      contact(harbour, "ct-hp-olivia-reed", grace, "co-hp-solent-yachts", {
        firstName: "Olivia",
        lastName: "Reed",
        email: "olivia@solentyachts.example",
        jobTitle: "Sales Director"
      }),
      contact(harbour, "ct-hp-jack-wilson", oliver, "co-hp-solent-yachts", {
        firstName: "Jack",
        lastName: "Wilson",
        phone: "+44 23 8049 6011",
        jobTitle: "Marina Manager"
      }),
      contact(harbour, "ct-hp-chloe-edwards", grace, "co-hp-solent-yachts", {
        firstName: "Chloe",
        lastName: "Edwards",
        email: "chloe@solentyachts.example",
        jobTitle: "Operations Manager"
      })
    ],
    stages: [...defaultPipeline(nordlicht, seededAt), ...defaultPipeline(harbour, seededAt)],
    // Days from today: `opened` (created), `expectedClose`, and `closed` for closed ones (see HISTORY_PATHS).
    opportunities: [
      // Nordlicht GmbH (EUR)
      // Open
      opportunity(nordlicht, "op-nl-rheinwerk-line", "qualify", {
        name: "Rheinwerk assembly line sensors",
        amount: 4_800_000,
        ownerId: anna,
        companyId: "co-nl-rheinwerk",
        opened: -18,
        expectedClose: 150
      }),
      opportunity(nordlicht, "op-nl-bergkristall-cleanroom", "qualify", {
        name: "Bergkristall cleanroom monitoring",
        amount: 5_200_000,
        ownerId: lukas,
        companyId: "co-nl-bergkristall",
        opened: -10,
        expectedClose: 170
      }),
      opportunity(nordlicht, "op-nl-nordsee-machines", "qualify", {
        name: "Nordsee Bau machine tracking",
        amount: 2_700_000,
        ownerId: mia,
        companyId: "co-nl-nordsee-bau",
        opened: -7,
        expectedClose: 140
      }),
      opportunity(nordlicht, "op-nl-hansa-archive", "qualify", {
        name: "Hansa Medien archive search",
        amount: 1_450_000,
        ownerId: anna,
        companyId: "co-nl-hansa-medien",
        opened: -4,
        expectedClose: 100
      }),
      opportunity(nordlicht, "op-nl-donau-fleet", "discover", {
        name: "Donau fleet tracking",
        amount: 2_250_000,
        ownerId: mia,
        companyId: "co-nl-donau-logistik",
        opened: -75,
        expectedClose: -16
      }),
      opportunity(nordlicht, "op-nl-moselgold-wholesale", "discover", {
        name: "Moselgold wholesale ordering",
        amount: 780_000,
        ownerId: anna,
        companyId: "co-nl-moselgold",
        opened: -30,
        expectedClose: 33
      }),
      opportunity(nordlicht, "op-nl-isar-hosting", "discover", {
        name: "Isar Software managed hosting",
        amount: 2_050_000,
        ownerId: mia,
        companyId: "co-nl-isar-software",
        opened: -38,
        expectedClose: 84
      }),
      opportunity(nordlicht, "op-nl-elbtal-meters", "discover", {
        name: "Elbtal smart meter rollout",
        amount: 9_800_000,
        ownerId: lukas,
        companyId: "co-nl-elbtal",
        opened: -25,
        expectedClose: 160
      }),
      opportunity(nordlicht, "op-nl-bergkristall-lab", "demo", {
        name: "Bergkristall lab rollout",
        amount: 7_500_000,
        ownerId: lukas,
        companyId: "co-nl-bergkristall",
        opened: -60,
        expectedClose: 120
      }),
      opportunity(nordlicht, "op-nl-rheinwerk-maintenance", "demo", {
        name: "Rheinwerk predictive maintenance",
        amount: 6_300_000,
        ownerId: mia,
        companyId: "co-nl-rheinwerk",
        opened: -66,
        expectedClose: 92
      }),
      opportunity(nordlicht, "op-nl-donau-customs", "demo", {
        name: "Donau customs clearance",
        amount: 1_850_000,
        ownerId: anna,
        companyId: "co-nl-donau-logistik",
        opened: -50,
        expectedClose: 24
      }),
      opportunity(nordlicht, "op-nl-hansa-ads", "demo", {
        name: "Hansa Medien ad booking",
        amount: 2_400_000,
        ownerId: lukas,
        companyId: "co-nl-hansa-medien",
        opened: -85,
        expectedClose: -8
      }),
      opportunity(nordlicht, "op-nl-elbtal-grid", "propose", {
        name: "Elbtal grid monitoring",
        amount: 12_000_000,
        ownerId: mia,
        companyId: "co-nl-elbtal",
        opened: -90,
        expectedClose: 75
      }),
      opportunity(nordlicht, "op-nl-hansa-portal", "propose", {
        name: "Hansa Medien partner portal",
        amount: 3_150_000,
        ownerId: anna,
        companyId: "co-nl-hansa-medien",
        opened: -80,
        expectedClose: 58
      }),
      opportunity(nordlicht, "op-nl-nordsee-safety", "propose", {
        name: "Nordsee Bau safety training",
        amount: 640_000,
        ownerId: lukas,
        companyId: "co-nl-nordsee-bau",
        opened: -72,
        expectedClose: 9
      }),
      opportunity(nordlicht, "op-nl-bergkristall-batch", "propose", {
        name: "Bergkristall batch records",
        amount: 8_900_000,
        ownerId: anna,
        companyId: "co-nl-bergkristall",
        opened: -95,
        expectedClose: 130
      }),
      opportunity(nordlicht, "op-nl-isar-licences", "negotiate", {
        name: "Isar Software licences",
        amount: 960_000,
        ownerId: lukas,
        companyId: "co-nl-isar-software",
        opened: -110,
        expectedClose: -30
      }),
      opportunity(nordlicht, "op-nl-rheinwerk-spares", "negotiate", {
        name: "Rheinwerk spare parts portal",
        amount: 3_300_000,
        ownerId: mia,
        companyId: "co-nl-rheinwerk",
        opened: -100,
        expectedClose: 2
      }),
      opportunity(nordlicht, "op-nl-elbtal-trading", "negotiate", {
        name: "Elbtal trading desk",
        amount: 4_450_000,
        ownerId: anna,
        companyId: "co-nl-elbtal",
        opened: -115,
        expectedClose: 50
      }),
      opportunity(nordlicht, "op-nl-donau-yard", "negotiate", {
        name: "Donau yard management",
        amount: 2_900_000,
        ownerId: lukas,
        companyId: "co-nl-donau-logistik",
        opened: -105,
        expectedClose: 67
      }),
      // Closed
      opportunity(nordlicht, "op-nl-donau-warehouse", "won", {
        name: "Donau warehouse scanners",
        amount: 3_600_000,
        ownerId: mia,
        companyId: "co-nl-donau-logistik",
        opened: -95,
        expectedClose: -30,
        closed: -32
      }),
      opportunity(nordlicht, "op-nl-isar-support", "won", {
        name: "Isar Software support contract",
        amount: 1_200_000,
        ownerId: lukas,
        companyId: "co-nl-isar-software",
        opened: -62,
        expectedClose: -86,
        closed: -87
      }),
      opportunity(nordlicht, "op-nl-hansa-newsletter", "won", {
        name: "Hansa Medien newsletter platform",
        amount: 980_000,
        ownerId: anna,
        companyId: "co-nl-hansa-medien",
        opened: -100,
        expectedClose: 3,
        closed: 0 // Won today, so the forecast's current month is never empty
      }),
      opportunity(nordlicht, "op-nl-bergkristall-audit", "won", {
        name: "Bergkristall audit trail",
        amount: 2_150_000,
        ownerId: mia,
        companyId: "co-nl-bergkristall",
        opened: -130,
        expectedClose: -60,
        closed: -63
      }),
      opportunity(nordlicht, "op-nl-rheinwerk-energy", "won", {
        name: "Rheinwerk energy dashboard",
        amount: 1_750_000,
        ownerId: lukas,
        companyId: "co-nl-rheinwerk",
        opened: -175,
        expectedClose: -115,
        closed: -118
      }),
      opportunity(nordlicht, "op-nl-nordsee-site", "lost", {
        name: "Nordsee Bau site monitoring",
        amount: 1_900_000,
        ownerId: anna,
        companyId: "co-nl-nordsee-bau",
        opened: -100,
        expectedClose: -16,
        closed: -44
      }),
      opportunity(nordlicht, "op-nl-elbtal-forecast", "lost", {
        name: "Elbtal load forecasting",
        amount: 5_500_000,
        ownerId: lukas,
        companyId: "co-nl-elbtal",
        opened: -110,
        expectedClose: -20,
        closed: -24
      }),
      opportunity(nordlicht, "op-nl-moselgold-labels", "lost", {
        name: "Moselgold label printing",
        amount: 380_000,
        ownerId: anna,
        companyId: "co-nl-moselgold",
        opened: -178,
        expectedClose: -140,
        closed: -150
      }),
      opportunity(nordlicht, "op-nl-moselgold-shop", "cancelled", {
        name: "Moselgold online shop",
        amount: 450_000,
        ownerId: mia,
        companyId: "co-nl-moselgold",
        opened: -110,
        expectedClose: 16,
        closed: -50
      }),
      opportunity(nordlicht, "op-nl-isar-training", "cancelled", {
        name: "Isar Software sales training",
        amount: 420_000,
        ownerId: mia,
        companyId: "co-nl-isar-software",
        opened: -160,
        expectedClose: -70,
        closed: -78
      }),

      // Harbour & Pine Ltd (GBP)
      // Open
      opportunity(harbour, "op-hp-caledonian-casks", "qualify", {
        name: "Caledonian cask tracking",
        amount: 1_800_000,
        ownerId: oliver,
        companyId: "co-hp-caledonian",
        opened: -20,
        expectedClose: 170
      }),
      opportunity(harbour, "op-hp-emerald-telehealth", "qualify", {
        name: "Emerald telehealth pilot",
        amount: 2_100_000,
        ownerId: grace,
        companyId: "co-hp-emerald-health",
        opened: -12,
        expectedClose: 160
      }),
      opportunity(harbour, "op-hp-highland-loyalty", "qualify", {
        name: "Highland Outdoor loyalty app",
        amount: 1_350_000,
        ownerId: tom,
        companyId: "co-hp-highland-outdoor",
        opened: -9,
        expectedClose: 130
      }),
      opportunity(harbour, "op-hp-mersey-charging", "qualify", {
        name: "Mersey EV charging network",
        amount: 9_500_000,
        ownerId: oliver,
        companyId: "co-hp-mersey-energy",
        opened: -6,
        expectedClose: 175
      }),
      opportunity(harbour, "op-hp-dover-depot", "discover", {
        name: "Dover depot scheduling",
        amount: 2_400_000,
        ownerId: tom,
        companyId: "co-hp-dover-freight",
        opened: -70,
        expectedClose: -23
      }),
      opportunity(harbour, "op-hp-fenland-irrigation", "discover", {
        name: "Fenland irrigation control",
        amount: 1_950_000,
        ownerId: grace,
        companyId: "co-hp-fenland-farms",
        opened: -35,
        expectedClose: 92
      }),
      opportunity(harbour, "op-hp-solent-moorings", "discover", {
        name: "Solent mooring bookings",
        amount: 1_200_000,
        ownerId: oliver,
        companyId: "co-hp-solent-yachts",
        opened: -28,
        expectedClose: 67
      }),
      opportunity(harbour, "op-hp-caledonian-tickets", "discover", {
        name: "Caledonian visitor centre tickets",
        amount: 650_000,
        ownerId: tom,
        companyId: "co-hp-caledonian",
        opened: -40,
        expectedClose: 24
      }),
      opportunity(harbour, "op-hp-emerald-clinics", "demo", {
        name: "Emerald clinics booking",
        amount: 5_600_000,
        ownerId: grace,
        companyId: "co-hp-emerald-health",
        opened: -60,
        expectedClose: 110
      }),
      opportunity(harbour, "op-hp-dover-customs", "demo", {
        name: "Dover customs paperwork",
        amount: 3_800_000,
        ownerId: oliver,
        companyId: "co-hp-dover-freight",
        opened: -55,
        expectedClose: 84
      }),
      opportunity(harbour, "op-hp-greenwich-ml", "demo", {
        name: "Greenwich ML platform",
        amount: 7_200_000,
        ownerId: tom,
        companyId: "co-hp-greenwich-analytics",
        opened: -65,
        expectedClose: 120
      }),
      opportunity(harbour, "op-hp-highland-webshop", "demo", {
        name: "Highland Outdoor web shop",
        amount: 2_600_000,
        ownerId: grace,
        companyId: "co-hp-highland-outdoor",
        opened: -80,
        expectedClose: -9
      }),
      opportunity(harbour, "op-hp-greenwich-dash", "propose", {
        name: "Greenwich dashboards",
        amount: 890_000,
        ownerId: oliver,
        companyId: "co-hp-greenwich-analytics",
        opened: -75,
        expectedClose: 140
      }),
      opportunity(harbour, "op-hp-mersey-billing", "propose", {
        name: "Mersey billing migration",
        amount: 6_400_000,
        ownerId: grace,
        companyId: "co-hp-mersey-energy",
        opened: -85,
        expectedClose: 50
      }),
      opportunity(harbour, "op-hp-fenland-drones", "propose", {
        name: "Fenland crop drones",
        amount: 4_100_000,
        ownerId: tom,
        companyId: "co-hp-fenland-farms",
        opened: -70,
        expectedClose: 9
      }),
      opportunity(harbour, "op-hp-emerald-records", "propose", {
        name: "Emerald patient records",
        amount: 11_500_000,
        ownerId: oliver,
        companyId: "co-hp-emerald-health",
        opened: -100,
        expectedClose: 101
      }),
      // Largest Harbour Opportunity, and Overdue.
      opportunity(harbour, "op-hp-mersey-meters", "negotiate", {
        name: "Mersey smart meters",
        amount: 15_000_000,
        ownerId: tom,
        companyId: "co-hp-mersey-energy",
        opened: -120,
        expectedClose: -37
      }),
      // Grace's only Negotiate Opportunity.
      opportunity(harbour, "op-hp-solent-charter", "negotiate", {
        name: "Solent charter platform",
        amount: 3_200_000,
        ownerId: grace,
        companyId: "co-hp-solent-yachts",
        opened: -90,
        expectedClose: 45
      }),
      opportunity(harbour, "op-hp-caledonian-export", "negotiate", {
        name: "Caledonian export compliance",
        amount: 2_950_000,
        ownerId: oliver,
        companyId: "co-hp-caledonian",
        opened: -105,
        expectedClose: 2
      }),
      opportunity(harbour, "op-hp-dover-telematics", "negotiate", {
        name: "Dover fleet telematics",
        amount: 5_250_000,
        ownerId: tom,
        companyId: "co-hp-dover-freight",
        opened: -95,
        expectedClose: 33
      }),
      // Closed
      opportunity(harbour, "op-hp-fenland-sensors", "won", {
        name: "Fenland soil sensors",
        amount: 2_750_000,
        ownerId: tom,
        companyId: "co-hp-fenland-farms",
        opened: -95,
        expectedClose: -30,
        closed: -32
      }),
      opportunity(harbour, "op-hp-caledonian-labels", "won", {
        name: "Caledonian label printing",
        amount: 980_000,
        ownerId: oliver,
        companyId: "co-hp-caledonian",
        opened: -62,
        expectedClose: -86,
        closed: -87
      }),
      opportunity(harbour, "op-hp-solent-portal", "won", {
        name: "Solent dealer portal",
        amount: 2_300_000,
        ownerId: grace,
        companyId: "co-hp-solent-yachts",
        opened: -100,
        expectedClose: 3,
        closed: 0 // Won today, so the forecast's current month is never empty
      }),
      opportunity(harbour, "op-hp-greenwich-training", "won", {
        name: "Greenwich analyst training",
        amount: 450_000,
        ownerId: grace,
        companyId: "co-hp-greenwich-analytics",
        opened: -130,
        expectedClose: -60,
        closed: -63
      }),
      opportunity(harbour, "op-hp-emerald-rostering", "won", {
        name: "Emerald staff rostering",
        amount: 3_400_000,
        ownerId: tom,
        companyId: "co-hp-emerald-health",
        opened: -175,
        expectedClose: -115,
        closed: -118
      }),
      opportunity(harbour, "op-hp-highland-pos", "lost", {
        name: "Highland Outdoor tills",
        amount: 1_100_000,
        ownerId: grace,
        companyId: "co-hp-highland-outdoor",
        opened: -100,
        expectedClose: -16,
        closed: -44
      }),
      opportunity(harbour, "op-hp-mersey-audit", "lost", {
        name: "Mersey energy audit tool",
        amount: 1_700_000,
        ownerId: oliver,
        companyId: "co-hp-mersey-energy",
        opened: -110,
        expectedClose: -20,
        closed: -24
      }),
      opportunity(harbour, "op-hp-highland-rfid", "lost", {
        name: "Highland Outdoor stock tags",
        amount: 880_000,
        ownerId: tom,
        companyId: "co-hp-highland-outdoor",
        opened: -178,
        expectedClose: -140,
        closed: -150
      }),
      opportunity(harbour, "op-hp-greenwich-pilot", "cancelled", {
        name: "Greenwich forecasting pilot",
        amount: 600_000,
        ownerId: oliver,
        companyId: "co-hp-greenwich-analytics",
        opened: -110,
        expectedClose: 16,
        closed: -50
      }),
      opportunity(harbour, "op-hp-fenland-weather", "cancelled", {
        name: "Fenland weather stations",
        amount: 520_000,
        ownerId: oliver,
        companyId: "co-hp-fenland-farms",
        opened: -160,
        expectedClose: -70,
        closed: -78
      })
    ],
    contactRoles: [...defaultContactRoles(nordlicht, seededAt), ...defaultContactRoles(harbour, seededAt)],
    // Each Contact works at the Opportunity's Company. No links touch Bristol Boatworks or Emma Walsh.
    opportunityContacts: [
      // Nordlicht GmbH
      link(nordlicht, "op-nl-rheinwerk-line", "ct-nl-jonas-krueger", "decision-maker"),
      link(nordlicht, "op-nl-rheinwerk-line", "ct-nl-sabine-wolf", "technical-buyer"),
      link(nordlicht, "op-nl-donau-fleet", "ct-nl-lena-gruber", "champion"),
      link(nordlicht, "op-nl-elbtal-grid", "ct-nl-petra-lange", "economic-buyer"),
      link(nordlicht, "op-nl-isar-licences", "ct-nl-julia-hofmann", "champion"),
      link(nordlicht, "op-nl-isar-licences", "ct-nl-stefan-becker", "end-user"),
      link(nordlicht, "op-nl-hansa-portal", "ct-nl-tobias-fischer", "stakeholder"),
      link(nordlicht, "op-nl-bergkristall-cleanroom", "ct-nl-eva-brandt", "stakeholder"),
      link(nordlicht, "op-nl-nordsee-machines", "ct-nl-paul-hartmann", "champion"),
      link(nordlicht, "op-nl-moselgold-wholesale", "ct-nl-martin-klein", "decision-maker"),
      link(nordlicht, "op-nl-isar-hosting", "ct-nl-tim-zimmermann", "technical-buyer"),
      link(nordlicht, "op-nl-elbtal-meters", "ct-nl-felix-neumann", "champion"),
      link(nordlicht, "op-nl-elbtal-meters", "ct-nl-sophie-richter", "economic-buyer"),
      link(nordlicht, "op-nl-bergkristall-lab", "ct-nl-marco-steiner", "champion"),
      link(nordlicht, "op-nl-bergkristall-lab", "ct-nl-lars-vogel", "technical-buyer"),
      link(nordlicht, "op-nl-rheinwerk-maintenance", "ct-nl-ralf-schmitt", "champion"),
      link(nordlicht, "op-nl-rheinwerk-maintenance", "ct-nl-sabine-wolf", "economic-buyer"),
      link(nordlicht, "op-nl-donau-customs", "ct-nl-michael-bauer", "decision-maker"),
      link(nordlicht, "op-nl-hansa-ads", "ct-nl-laura-koenig", "champion"),
      link(nordlicht, "op-nl-hansa-ads", "ct-nl-ben-schaefer", "technical-buyer"),
      link(nordlicht, "op-nl-nordsee-safety", "ct-nl-katja-wagner", "decision-maker"),
      link(nordlicht, "op-nl-nordsee-safety", "ct-nl-nina-schulz", "influencer"),
      link(nordlicht, "op-nl-bergkristall-batch", "ct-nl-marco-steiner", "decision-maker"),
      link(nordlicht, "op-nl-bergkristall-batch", "ct-nl-eva-brandt", "end-user"),
      link(nordlicht, "op-nl-rheinwerk-spares", "ct-nl-jonas-krueger", "economic-buyer"),
      link(nordlicht, "op-nl-rheinwerk-spares", "ct-nl-ralf-schmitt", "end-user"),
      link(nordlicht, "op-nl-elbtal-trading", "ct-nl-petra-lange", "champion"),
      link(nordlicht, "op-nl-donau-yard", "ct-nl-anja-koch", "champion"),
      link(nordlicht, "op-nl-donau-yard", "ct-nl-lena-gruber", "influencer"),
      link(nordlicht, "op-nl-donau-warehouse", "ct-nl-lena-gruber", "decision-maker"),
      link(nordlicht, "op-nl-donau-warehouse", "ct-nl-anja-koch", "end-user"),
      link(nordlicht, "op-nl-isar-support", "ct-nl-julia-hofmann", "end-user"),
      link(nordlicht, "op-nl-hansa-newsletter", "ct-nl-laura-koenig", "decision-maker"),
      link(nordlicht, "op-nl-bergkristall-audit", "ct-nl-eva-brandt", "champion"),
      link(nordlicht, "op-nl-rheinwerk-energy", "ct-nl-sabine-wolf", "decision-maker"),
      link(nordlicht, "op-nl-nordsee-site", "ct-nl-nina-schulz", "stakeholder"),
      link(nordlicht, "op-nl-elbtal-forecast", "ct-nl-sophie-richter", "decision-maker"),
      link(nordlicht, "op-nl-elbtal-forecast", "ct-nl-felix-neumann", "technical-buyer"),
      link(nordlicht, "op-nl-moselgold-labels", "ct-nl-martin-klein", "stakeholder"),
      link(nordlicht, "op-nl-moselgold-shop", "ct-nl-weber", "economic-buyer"),
      link(nordlicht, "op-nl-isar-training", "ct-nl-stefan-becker", "champion"),
      // Harbour & Pine Ltd
      link(harbour, "op-hp-caledonian-casks", "ct-hp-callum-fraser", "stakeholder"),
      link(harbour, "op-hp-emerald-telehealth", "ct-hp-niamh-kelly", "champion"),
      link(harbour, "op-hp-highland-loyalty", "ct-hp-fraser-grant", "stakeholder"),
      link(harbour, "op-hp-dover-depot", "ct-hp-daniel-price", "influencer"),
      link(harbour, "op-hp-fenland-irrigation", "ct-hp-lucy-barnes", "technical-buyer"),
      link(harbour, "op-hp-solent-moorings", "ct-hp-jack-wilson", "influencer"),
      link(harbour, "op-hp-caledonian-tickets", "ct-hp-euan-ross", "decision-maker"),
      link(harbour, "op-hp-emerald-clinics", "ct-hp-aoife-byrne", "decision-maker"),
      link(harbour, "op-hp-dover-customs", "ct-hp-hannah-cole", "champion"),
      link(harbour, "op-hp-greenwich-ml", "ct-hp-amara-okafor", "technical-buyer"),
      link(harbour, "op-hp-greenwich-ml", "ct-hp-ben-morgan", "economic-buyer"),
      link(harbour, "op-hp-highland-webshop", "ct-hp-fraser-grant", "champion"),
      link(harbour, "op-hp-highland-webshop", "ct-hp-kirsty-munro", "economic-buyer"),
      link(harbour, "op-hp-greenwich-dash", "ct-hp-priya-shah", "economic-buyer"),
      link(harbour, "op-hp-greenwich-dash", "ct-hp-ben-morgan", "technical-buyer"),
      link(harbour, "op-hp-mersey-billing", "ct-hp-sarah-lewis", "decision-maker"),
      link(harbour, "op-hp-mersey-billing", "ct-hp-ryan-hughes", "influencer"),
      link(harbour, "op-hp-fenland-drones", "ct-hp-george-hall", "champion"),
      link(harbour, "op-hp-emerald-records", "ct-hp-ciaran-doyle", "technical-buyer"),
      link(harbour, "op-hp-emerald-records", "ct-hp-aoife-byrne", "economic-buyer"),
      link(harbour, "op-hp-mersey-meters", "ct-hp-ryan-hughes", "champion"),
      link(harbour, "op-hp-mersey-meters", "ct-hp-mark-evans", "economic-buyer"),
      link(harbour, "op-hp-solent-charter", "ct-hp-olivia-reed", "end-user"),
      link(harbour, "op-hp-caledonian-export", "ct-hp-morag-campbell", "economic-buyer"),
      link(harbour, "op-hp-caledonian-export", "ct-hp-callum-fraser", "champion"),
      link(harbour, "op-hp-dover-telematics", "ct-hp-daniel-price", "end-user"),
      link(harbour, "op-hp-dover-telematics", "ct-hp-hannah-cole", "stakeholder"),
      link(harbour, "op-hp-fenland-sensors", "ct-hp-george-hall", "decision-maker"),
      link(harbour, "op-hp-fenland-sensors", "ct-hp-lucy-barnes", "end-user"),
      link(harbour, "op-hp-caledonian-labels", "ct-hp-callum-fraser", "end-user"),
      link(harbour, "op-hp-solent-portal", "ct-hp-chloe-edwards", "end-user"),
      link(harbour, "op-hp-solent-portal", "ct-hp-olivia-reed", "decision-maker"),
      link(harbour, "op-hp-greenwich-training", "ct-hp-amara-okafor", "end-user"),
      link(harbour, "op-hp-emerald-rostering", "ct-hp-niamh-kelly", "decision-maker"),
      link(harbour, "op-hp-highland-pos", "ct-hp-isla-mackenzie", "stakeholder"),
      link(harbour, "op-hp-mersey-audit", "ct-hp-sarah-lewis", "stakeholder"),
      link(harbour, "op-hp-highland-rfid", "ct-hp-isla-mackenzie", "influencer"),
      link(harbour, "op-hp-greenwich-pilot", "ct-hp-priya-shah", "champion")
    ],
    // `daysAgo`, `time`. Tests count the Notes on Dover Freight, Emma Walsh, James Carter, Mersey smart
    // meters, Solent charter platform, Alpenblick Hotels, Katrin Huber and Elbtal grid monitoring.
    notes: [
      // Nordlicht GmbH
      note(nordlicht, "nt-nl-alpenblick-1", lukas, "company", "co-nl-alpenblick", 54, "10:15",
        "Met the operations director at the Innsbruck trade fair. Five hotels, all on paper bookings."),
      note(nordlicht, "nt-nl-alpenblick-2", anna, "company", "co-nl-alpenblick", 32, "14:30",
        "Budget for next year is approved; they want a proposal before the summer season."),
      note(nordlicht, "nt-nl-katrin-1", lukas, "contact", "ct-nl-katrin-huber", 52, "09:00",
        "Prefers calls in the morning. Decides together with the finance team."),
      note(nordlicht, "nt-nl-elbtal-1", mia, "opportunity", "op-nl-elbtal-grid", 40, "16:45",
        "Pilot on two substations went well. Legal is reviewing the data processing agreement."),
      note(nordlicht, "nt-nl-elbtal-2", mia, "opportunity", "op-nl-elbtal-grid", 13, "11:20",
        "Asked for a revised quote with three-year pricing."),
      note(nordlicht, "nt-nl-rheinwerk-1", anna, "company", "co-nl-rheinwerk", 160, "08:40",
        "Three plants in the Ruhr area. Every purchase over 50k goes through central procurement."),
      note(nordlicht, "nt-nl-donau-1", mia, "company", "co-nl-donau-logistik", 140, "13:10",
        "Opening a second hub in Linz next year; scanners and fleet tracking are both on their list."),
      note(nordlicht, "nt-nl-isar-1", lukas, "company", "co-nl-isar-software", 125, "15:00",
        "Happy support customer since last year. Good reference for other software houses."),
      note(nordlicht, "nt-nl-bergkristall-1", lukas, "company", "co-nl-bergkristall", 90, "10:30",
        "Everything needs GMP validation, so plan for long evaluation cycles."),
      note(nordlicht, "nt-nl-jonas-1", anna, "contact", "ct-nl-jonas-krueger", 110, "11:45",
        "Wants all quotes in German and with delivery terms spelled out."),
      note(nordlicht, "nt-nl-lena-1", mia, "contact", "ct-nl-lena-gruber", 70, "09:20",
        "Champion for the fleet project; she presents to the board herself."),
      note(nordlicht, "nt-nl-julia-1", lukas, "contact", "ct-nl-julia-hofmann", 65, "17:00",
        "Technical sign-off sits with Julia. Send API docs before any meeting."),
      note(nordlicht, "nt-nl-felix-1", mia, "contact", "ct-nl-felix-neumann", 20, "14:15",
        "Runs the metering team of 40. Interested in a site visit to our Leipzig customer."),
      note(nordlicht, "nt-nl-warehouse-1", mia, "opportunity", "op-nl-donau-warehouse", 50, "10:00",
        "Scanner trial in the Vienna warehouse beat their throughput target."),
      note(nordlicht, "nt-nl-warehouse-2", anna, "opportunity", "op-nl-donau-warehouse", 31, "16:30",
        "Signed. Roll-out starts with the Vienna warehouse, then Linz."),
      note(nordlicht, "nt-nl-licences-1", lukas, "opportunity", "op-nl-isar-licences", 45, "12:00",
        "Julia confirmed the seat count; procurement still has to approve."),
      note(nordlicht, "nt-nl-licences-2", anna, "opportunity", "op-nl-isar-licences", 29, "09:45",
        "Past its close date. Lukas to call Stefan this week about the hold-up."),
      note(nordlicht, "nt-nl-nordsee-1", anna, "opportunity", "op-nl-nordsee-site", 43, "15:20",
        "Lost to a local competitor on price. Revisit when their contract renews."),
      note(nordlicht, "nt-nl-batch-1", anna, "opportunity", "op-nl-bergkristall-batch", 60, "11:10",
        "Proposal sent. Validation package priced separately."),
      note(nordlicht, "nt-nl-batch-2", lukas, "opportunity", "op-nl-bergkristall-batch", 15, "13:35",
        "Marco wants a reference call with another pharma customer."),
      note(nordlicht, "nt-nl-spares-1", mia, "opportunity", "op-nl-rheinwerk-spares", 9, "10:05",
        "Final pricing agreed; waiting on the signed order form."),
      note(nordlicht, "nt-nl-ads-1", lukas, "opportunity", "op-nl-hansa-ads", 7, "16:00",
        "Slipped again: their ad sales team is reorganising."),
      note(nordlicht, "nt-nl-trading-1", anna, "opportunity", "op-nl-elbtal-trading", 4, "09:30",
        "Petra needs the security questionnaire back by Friday."),
      note(nordlicht, "nt-nl-yard-1", lukas, "opportunity", "op-nl-donau-yard", 2, "14:50",
        "Anja is pushing internally; legal review of the contract is under way."),
      note(nordlicht, "nt-nl-newsletter-1", anna, "opportunity", "op-nl-hansa-newsletter", 10, "11:00",
        "Laura has the order form; she expects to sign within two weeks."),
      // Harbour & Pine Ltd
      note(harbour, "nt-hp-dover-1", tom, "company", "co-hp-dover-freight", 55, "13:00",
        "Moving to a new depot in Q2; scheduling is their biggest headache."),
      note(harbour, "nt-hp-emma-1", tom, "contact", "ct-hp-emma-walsh", 48, "15:10",
        "Emma owns the depot budget. Sends weekly updates on Fridays."),
      note(harbour, "nt-hp-james-1", grace, "contact", "ct-hp-james-carter", 38, "10:00",
        "Interested in the yard management add-on; follow up after the boat show."),
      note(harbour, "nt-hp-mersey-1", tom, "opportunity", "op-hp-mersey-meters", 41, "09:30",
        "Procurement wants two more references before signing."),
      note(harbour, "nt-hp-mersey-2", oliver, "opportunity", "op-hp-mersey-meters", 19, "17:05",
        "Close date slipped: their board meets again next month."),
      note(harbour, "nt-hp-solent-1", grace, "opportunity", "op-hp-solent-charter", 11, "12:40",
        "Demo for the charter desk booked for next week."),
      note(harbour, "nt-hp-caledonian-1", oliver, "company", "co-hp-caledonian", 150, "11:30",
        "Family-owned since 1887. The board meets quarterly, so big decisions take time."),
      note(harbour, "nt-hp-mersey-energy-1", tom, "company", "co-hp-mersey-energy", 130, "10:20",
        "Regional supplier with 400k customers. Billing and metering are separate budgets."),
      note(harbour, "nt-hp-emerald-1", grace, "company", "co-hp-emerald-health", 120, "14:00",
        "Twelve clinics in Dublin and Cork. Any patient data must stay in the EU."),
      note(harbour, "nt-hp-greenwich-1", oliver, "company", "co-hp-greenwich-analytics", 95, "16:10",
        "Fast-growing startup; they buy quickly but want monthly billing."),
      note(harbour, "nt-hp-callum-1", oliver, "contact", "ct-hp-callum-fraser", 100, "09:50",
        "Knows everyone on the board. Best approached at the distillery, not by email."),
      note(harbour, "nt-hp-ryan-1", tom, "contact", "ct-hp-ryan-hughes", 60, "13:25",
        "Ryan runs the tender process; he needs everything through the supplier portal."),
      note(harbour, "nt-hp-aoife-1", grace, "contact", "ct-hp-aoife-byrne", 58, "11:15",
        "Clinical sponsor for both booking and records. Very busy; keep calls to 20 minutes."),
      note(harbour, "nt-hp-hannah-1", tom, "contact", "ct-hp-hannah-cole", 45, "15:40",
        "Joined from a competitor of Dover Freight; knows the customs paperwork pain well."),
      note(harbour, "nt-hp-olivia-1", grace, "contact", "ct-hp-olivia-reed", 30, "10:30",
        "Happy with the dealer portal so far and keen to show it at the boat show."),
      note(harbour, "nt-hp-fenland-1", tom, "opportunity", "op-hp-fenland-sensors", 60, "09:10",
        "Field trial on 40 hectares; George wants results before harvest planning."),
      note(harbour, "nt-hp-fenland-2", oliver, "opportunity", "op-hp-fenland-sensors", 33, "17:20",
        "Approved the discount. Tom to send the final contract."),
      note(harbour, "nt-hp-highland-1", grace, "opportunity", "op-hp-highland-pos", 46, "12:30",
        "They went with the till supplier their franchise partners already use."),
      note(harbour, "nt-hp-telematics-1", tom, "opportunity", "op-hp-dover-telematics", 21, "14:05",
        "Daniel ran the trial on six lorries; fuel savings look real."),
      note(harbour, "nt-hp-telematics-2", oliver, "opportunity", "op-hp-dover-telematics", 5, "10:45",
        "Agreed a three-year term in principle. Waiting for their finance sign-off."),
      note(harbour, "nt-hp-records-1", oliver, "opportunity", "op-hp-emerald-records", 64, "11:00",
        "Ciarán needs a data protection impact assessment before going further."),
      note(harbour, "nt-hp-records-2", grace, "opportunity", "op-hp-emerald-records", 14, "15:55",
        "Proposal presented to the clinical board; questions on the migration timeline."),
      note(harbour, "nt-hp-billing-1", grace, "opportunity", "op-hp-mersey-billing", 27, "09:35",
        "Sarah wants the migration split into two phases."),
      note(harbour, "nt-hp-webshop-1", grace, "opportunity", "op-hp-highland-webshop", 12, "16:20",
        "Past the close date: Fraser is waiting on a new budget for the autumn range."),
      note(harbour, "nt-hp-ml-1", tom, "opportunity", "op-hp-greenwich-ml", 3, "13:00",
        "Amara built a proof of concept on our trial account over the weekend."),
      note(harbour, "nt-hp-export-1", oliver, "opportunity", "op-hp-caledonian-export", 2, "10:10",
        "Morag has the contract with their lawyers; expecting signature this week.")
    ]
  }

  // ---- Stage History ----

  const lastOpenMove = midnight - 2 * DAY_MS + 16 * HOUR_MS
  const latest = now.getTime() - 60 * 1000
  const toHour = (ms: number) => Math.round(ms / HOUR_MS) * HOUR_MS

  /**
   * One entry per step of the Opportunity's path, by the Owner, from its
   * creation on. Closed ones reach their Closed Stage on the Closed Date;
   * open ones move every two weeks at most, the last move two days ago at the latest.
   */
  const stageHistoryOf = (o: Opportunity): ReadonlyArray<StageHistoryEntry> => {
    const pipeline = defaultPipeline(o.workspaceId, seededAt)
    const currentKey = o.stageId.slice(`st-${o.workspaceId}-`.length)
    const closedPath = HISTORY_PATHS[o.id]
    if (o.closedDate !== undefined && closedPath === undefined) throw new Error(`No HISTORY_PATHS entry for ${o.id}`)
    const path = closedPath ?? OPEN_KEYS.slice(0, OPEN_KEYS.indexOf(currentKey) + 1)
    const stageOf = (key: string) => pipeline.find((s) => s.id === defaultStageId(o.workspaceId, key))!
    const created = Date.parse(o.createdAt)
    const steps = path.length - 1
    const changedAt = (i: number) => {
      if (i === 0) return created
      if (o.closedDate === undefined) return created + i * toHour(Math.min(MAX_STEP_MS, (lastOpenMove - created) / steps))
      // At 16:00 on the Closed Date, or earlier for an Opportunity closed today, so it is never in the future.
      const closedAt = Math.max(Date.parse(o.closedDate), Math.min(Date.parse(`${o.closedDate}T16:00:00.000Z`), latest))
      return i === steps ? closedAt : created + toHour((i * (closedAt - created)) / steps)
    }
    return path.map((key, i) =>
      stageHistoryEntry({
        id: StageHistoryEntryId.make(`sh-${o.id}-${i + 1}`),
        opportunity: o,
        from: i === 0 ? undefined : stageOf(path[i - 1]!),
        to: stageOf(key),
        changedBy: o.ownerId,
        changedAt: new Date(changedAt(i)).toISOString()
      })
    )
  }

  // ---- Links: linked when their Opportunity was created (its Company's Contacts already existed). ----

  const createdAtOf = new Map(records.opportunities.map((o) => [o.id, o.createdAt]))
  const opportunityContacts = records.opportunityContacts.map((l): OpportunityContact => {
    const createdAt = createdAtOf.get(l.opportunityId)!
    const linkedAt = createdAt > seededAt ? createdAt : seededAt
    return { ...l, createdAt: linkedAt, updatedAt: linkedAt }
  })

  return { ...records, opportunityContacts, stageHistory: records.opportunities.flatMap(stageHistoryOf) }
}

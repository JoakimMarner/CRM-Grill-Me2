// Hand-written demo seed. `pnpm reset` writes it to the data file.
import {
  type Company,
  CompanyId,
  type CompanyInput,
  type Opportunity,
  OpportunityId,
  type OpportunityInput,
  UserId,
  WorkspaceId
} from "@crm/domain"
import { defaultPipeline, defaultStageId } from "./defaultPipeline.ts"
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

/** `stage` is the default Stage key, e.g. "propose"; the Creator is the Owner. */
const opportunity = (
  workspaceId: WorkspaceId,
  id: string,
  stage: string,
  fields: Omit<OpportunityInput, "companyId"> & { readonly companyId: string }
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

// Expected Close Dates: Feb 2026 is Overdue from mid-Feb 2026 on; 2027 dates stay ahead for a while.
export const seed: Dataset = {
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

    // Harbour & Pine Ltd (GBP)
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
  ]
}

// Hand-written demo seed. `pnpm reset` writes it to the data file.
import { type Company, CompanyId, type CompanyInput, UserId, WorkspaceId } from "@crm/domain"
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
  ]
}

// Hand-written demo seed. `pnpm reset` writes it to the data file.
import { UserId, WorkspaceId } from "@crm/domain"
import type { Dataset } from "./repository/Dataset.ts"

const nordlicht = WorkspaceId.make("ws-nordlicht")
const harbour = WorkspaceId.make("ws-harbour")

export const seed: Dataset = {
  workspaces: [
    { id: nordlicht, name: "Nordlicht GmbH", currency: "EUR" },
    { id: harbour, name: "Harbour & Pine Ltd", currency: "GBP" }
  ],
  users: [
    { id: UserId.make("u-anna"), name: "Anna Berg", workspaceId: nordlicht, isAdmin: true },
    { id: UserId.make("u-lukas"), name: "Lukas Weber", workspaceId: nordlicht, isAdmin: false },
    { id: UserId.make("u-mia"), name: "Mia Schmidt", workspaceId: nordlicht, isAdmin: false },
    { id: UserId.make("u-oliver"), name: "Oliver Hughes", workspaceId: harbour, isAdmin: true },
    { id: UserId.make("u-grace"), name: "Grace Patel", workspaceId: harbour, isAdmin: false },
    { id: UserId.make("u-tom"), name: "Tom Reid", workspaceId: harbour, isAdmin: false }
  ]
}

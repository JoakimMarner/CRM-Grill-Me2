// The Contact Roles every Workspace starts with; Stakeholder is the default.
import { type ContactRole, ContactRoleId, type WorkspaceId } from "@crm/domain"

const DEFAULT_CONTACT_ROLES: ReadonlyArray<{ readonly key: string; readonly name: string }> = [
  { key: "stakeholder", name: "Stakeholder" },
  { key: "champion", name: "Champion" },
  { key: "decision-maker", name: "Decision Maker" },
  { key: "economic-buyer", name: "Economic Buyer" },
  { key: "end-user", name: "End User" },
  { key: "influencer", name: "Influencer" },
  { key: "technical-buyer", name: "Technical Buyer" }
]

/**
 * The default Contact Roles for a new Workspace, created at `createdAt`; ids
 * are `cr-<workspaceId>-<key>`, e.g. `cr-ws-harbour-champion`.
 */
export const defaultContactRoles = (workspaceId: WorkspaceId, createdAt: string): ReadonlyArray<ContactRole> =>
  DEFAULT_CONTACT_ROLES.map(({ key, name }) => ({
    id: defaultContactRoleId(workspaceId, key),
    workspaceId,
    name,
    active: true,
    isDefault: key === "stakeholder",
    createdAt,
    updatedAt: createdAt
  }))

export const defaultContactRoleId = (workspaceId: WorkspaceId, key: string) =>
  ContactRoleId.make(`cr-${workspaceId}-${key}`)

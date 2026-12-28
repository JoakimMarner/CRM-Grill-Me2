// The Pipeline every Workspace starts with: five Open Stages, then the three
// permanent Closed Stages.
import { type Stage, StageId, type StageKind, type WorkspaceId } from "@crm/domain"

const DEFAULT_STAGES: ReadonlyArray<{ readonly key: string; readonly name: string; readonly winProbability: number; readonly kind: StageKind }> = [
  { key: "qualify", name: "Qualify", winProbability: 10, kind: "open" },
  { key: "discover", name: "Discover", winProbability: 20, kind: "open" },
  { key: "demo", name: "Demo / Present", winProbability: 40, kind: "open" },
  { key: "propose", name: "Propose", winProbability: 60, kind: "open" },
  { key: "negotiate", name: "Negotiate", winProbability: 90, kind: "open" },
  { key: "won", name: "Won", winProbability: 100, kind: "won" },
  { key: "lost", name: "Lost", winProbability: 0, kind: "lost" },
  { key: "cancelled", name: "Cancelled", winProbability: 0, kind: "cancelled" }
]

/**
 * The default Stages for a new Workspace, created at `createdAt`; ids are
 * `st-<workspaceId>-<key>`, e.g. `st-ws-harbour-qualify`.
 */
export const defaultPipeline = (workspaceId: WorkspaceId, createdAt: string): ReadonlyArray<Stage> =>
  DEFAULT_STAGES.map(({ key, name, winProbability, kind }, i) => ({
    id: defaultStageId(workspaceId, key),
    workspaceId,
    name,
    position: i + 1,
    winProbability,
    kind,
    createdAt,
    updatedAt: createdAt
  }))

export const defaultStageId = (workspaceId: WorkspaceId, key: string) => StageId.make(`st-${workspaceId}-${key}`)

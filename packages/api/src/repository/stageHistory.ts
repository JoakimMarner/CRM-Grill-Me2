// Builds Stage History entries: the one place that decides what an entry holds.
// Used by Stage changes, Admin Stage removal and the seed.
import {
  type Opportunity,
  type StageHistoryEntry,
  StageHistoryEntryId,
  type StageId,
  type UserId
} from "@crm/domain"
import { randomUUID } from "node:crypto"

/** A Stage as an entry records it: its id while the Stage exists, and its name at the time. */
export interface StageSnapshot {
  readonly id?: StageId
  readonly name: string
}

/** A new Stage History entry, copying the Stage names as they are now. `from` is absent on creation. */
export const stageHistoryEntry = ({ changedAt, changedBy, from, id, opportunity, to }: {
  readonly opportunity: Pick<Opportunity, "id" | "workspaceId">
  readonly from?: StageSnapshot | undefined
  readonly to: StageSnapshot
  readonly changedBy: UserId
  readonly changedAt: string
  /** Generated (`sh-<uuid>`) unless given, e.g. a readable seed id. */
  readonly id?: StageHistoryEntryId
}): StageHistoryEntry => ({
  id: id ?? StageHistoryEntryId.make(`sh-${randomUUID()}`),
  workspaceId: opportunity.workspaceId,
  opportunityId: opportunity.id,
  ...(from === undefined ? {} : {
    ...(from.id === undefined ? {} : { fromStageId: from.id }),
    fromStageName: from.name
  }),
  ...(to.id === undefined ? {} : { toStageId: to.id }),
  toStageName: to.name,
  changedAt,
  changedBy
})

/** The entry without any reference to `stageId` (a removed Stage); the names stay. */
export const withoutStageId = (entry: StageHistoryEntry, stageId: StageId): StageHistoryEntry => {
  const { fromStageId, toStageId, ...rest } = entry
  return {
    ...rest,
    ...(fromStageId === undefined || fromStageId === stageId ? {} : { fromStageId }),
    ...(toStageId === undefined || toStageId === stageId ? {} : { toStageId })
  }
}

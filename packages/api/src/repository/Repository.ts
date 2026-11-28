// The Repository: the only way to read or write stored data (ADR 0002).
// Every operation on Workspace data takes a `workspaceId` and can never see
// outside that Workspace. The interface is the swap point for Supabase later.
import type { User, UserId, UserWithWorkspace, Workspace, WorkspaceId } from "@crm/domain"
import { Context, Effect, Layer, Option, Ref } from "effect"
import type { Dataset } from "./Dataset.ts"

export class Repository extends Context.Service<Repository, {
  // -- Sign-in directory: the only unscoped reads, needed before a Workspace is known --
  /** Every User with their Workspace, for the login dropdown. */
  readonly listUsersWithWorkspace: Effect.Effect<ReadonlyArray<UserWithWorkspace>>
  /** Looks up the acting User of a request. */
  readonly findUser: (userId: UserId) => Effect.Effect<Option.Option<User>>

  // -- Workspace-scoped --
  readonly getWorkspace: (workspaceId: WorkspaceId) => Effect.Effect<Option.Option<Workspace>>
}>()("crm/Repository") {
  /** In-memory implementation (tests). Starts from a copy of `initial`. */
  static readonly layerMemory = (initial: Dataset) =>
    Layer.effect(
      Repository,
      Effect.map(Ref.make(initial), (ref) => makeRepository({ read: Ref.get(ref), update: (f) => Ref.update(ref, f) }))
    )
}

/**
 * Where a Repository keeps its Dataset. Implementations differ only here:
 * in memory, or in memory plus a JSON file rewritten on every update.
 */
export interface DatasetStore {
  readonly read: Effect.Effect<Dataset>
  readonly update: (f: (data: Dataset) => Dataset) => Effect.Effect<void>
}

/** Builds the Repository's operations over any DatasetStore. */
export const makeRepository = (store: DatasetStore): Repository["Service"] =>
  Repository.of({
    listUsersWithWorkspace: Effect.map(store.read, (data) =>
      data.users.flatMap((user) => {
        const workspace = data.workspaces.find((w) => w.id === user.workspaceId)
        return workspace ? [{ user, workspace }] : []
      })),
    findUser: (userId) => Effect.map(store.read, (data) => Option.fromNullishOr(data.users.find((u) => u.id === userId))),
    getWorkspace: (workspaceId) =>
      Effect.map(store.read, (data) => Option.fromNullishOr(data.workspaces.find((w) => w.id === workspaceId)))
  })

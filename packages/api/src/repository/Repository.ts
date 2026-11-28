// The Repository: the only way to read or write stored data (ADR 0002).
// Every operation on Workspace data takes a `workspaceId` and can never see
// outside that Workspace. The interface is the swap point for Supabase later.
import type { CurrencyCode, User, UserId, UserWithWorkspace, Workspace, WorkspaceId } from "@crm/domain"
import { Context, Effect, Layer, Option, Ref } from "effect"
import type { Dataset } from "./Dataset.ts"

export interface WorkspaceChanges {
  readonly name?: string
  readonly currency?: CurrencyCode
}

export class Repository extends Context.Service<Repository, {
  // -- Sign-in directory: the only unscoped reads, needed before a Workspace is known --
  /** Every User with their Workspace, for the login dropdown. */
  readonly listUsersWithWorkspace: Effect.Effect<ReadonlyArray<UserWithWorkspace>>
  /** Looks up the acting User of a request. */
  readonly findUser: (userId: UserId) => Effect.Effect<Option.Option<User>>

  // -- Workspace-scoped --
  readonly getWorkspace: (workspaceId: WorkspaceId) => Effect.Effect<Option.Option<Workspace>>
  /** Returns the updated Workspace, or none if it doesn't exist. */
  readonly updateWorkspace: (
    workspaceId: WorkspaceId,
    changes: WorkspaceChanges
  ) => Effect.Effect<Option.Option<Workspace>>
  readonly listUsers: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<User>>
}>()("crm/Repository") {
  /** In-memory implementation (tests). */
  static readonly layerMemory = (initial: Dataset) =>
    Layer.effect(
      Repository,
      Effect.map(Ref.make(initial), (ref) => makeRepository({ read: Ref.get(ref), modify: (f) => Ref.modify(ref, f) }))
    )
}

/**
 * Where a Repository keeps its Dataset. Implementations differ only here:
 * in memory, or in memory plus a JSON file rewritten on every change.
 */
export interface DatasetStore {
  readonly read: Effect.Effect<Dataset>
  /** Replaces the Dataset with the second element of `f`'s result and returns the first. */
  readonly modify: <A>(f: (data: Dataset) => readonly [A, Dataset]) => Effect.Effect<A>
}

/** Builds the Repository's operations over any DatasetStore. */
export const makeRepository = (store: DatasetStore): Repository["Service"] => {
  const query = <A>(f: (data: Dataset) => A) => Effect.map(store.read, f)

  return Repository.of({
    listUsersWithWorkspace: query((data) =>
      data.users.flatMap((user) => {
        const workspace = data.workspaces.find((w) => w.id === user.workspaceId)
        return workspace ? [{ user, workspace }] : []
      })
    ),
    findUser: (userId) => query((data) => Option.fromNullishOr(data.users.find((u) => u.id === userId))),

    getWorkspace: (workspaceId) =>
      query((data) => Option.fromNullishOr(data.workspaces.find((w) => w.id === workspaceId))),
    updateWorkspace: (workspaceId, changes) =>
      store.modify((data) => {
        const current = data.workspaces.find((w) => w.id === workspaceId)
        if (current === undefined) return [Option.none(), data]
        const updated: Workspace = { ...current, ...changes }
        return [
          Option.some(updated),
          { ...data, workspaces: data.workspaces.map((w) => (w.id === workspaceId ? updated : w)) }
        ]
      }),
    listUsers: (workspaceId) => query((data) => data.users.filter((u) => u.workspaceId === workspaceId))
  })
}

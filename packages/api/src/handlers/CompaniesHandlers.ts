import { CompanyHasDependants, CompanyId, Forbidden, NotFound } from "@crm/domain"
import { mayDelete } from "@crm/domain/access"
import { Clock, Effect, Option } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { randomUUID } from "node:crypto"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

const nowIso = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms).toISOString())

const notFound = (id: string) => new NotFound({ entity: "Company", id })

export const CompaniesHandlers = HttpApiBuilder.group(
  Api,
  "companies",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    return handlers.handleAll({
      list: () =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          return yield* repo.listCompanies(user.workspaceId)
        }),

      get: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const company = yield* repo.getCompany(user.workspaceId, params.id)
          if (Option.isNone(company)) return yield* notFound(params.id)
          return company.value
        }),

      create: ({ payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const now = yield* nowIso
          const company = {
            ...payload,
            id: CompanyId.make(`co-${randomUUID()}`),
            workspaceId: user.workspaceId,
            createdBy: user.id,
            createdAt: now,
            updatedAt: now
          }
          yield* repo.insertCompany(company)
          return company
        }),

      // Any User in the Workspace may edit any Company.
      update: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const updated = yield* repo.updateCompany(user.workspaceId, params.id, payload, yield* nowIso)
          if (Option.isNone(updated)) return yield* notFound(params.id)
          return updated.value
        }),

      remove: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const company = yield* repo.getCompany(user.workspaceId, params.id)
          if (Option.isNone(company)) return yield* notFound(params.id)
          if (!mayDelete(user, company.value)) {
            return yield* new Forbidden({ message: "Only the Creator or an Admin may delete this Company" })
          }
          // Blocked while anything depends on it; the error carries every count.
          const dependants = yield* repo.countCompanyDependants(user.workspaceId, params.id)
          if (Object.values(dependants).some((count) => count > 0)) {
            return yield* new CompanyHasDependants(dependants)
          }
          yield* repo.deleteCompany(user.workspaceId, params.id)
        })
    })
  })
)

// Typed API client. `schema.d.ts` is generated from the API's OpenAPI spec
// by `pnpm gen:api`; never edit it by hand.
import createClient, { type Middleware } from 'openapi-fetch'
import type { components, paths } from './schema'

export type Schemas = components['schemas']

const ACTING_USER_HEADER = 'x-user-id'
const STORAGE_KEY = 'crm.actingUserId'

let actingUserId: string | null = localStorage.getItem(STORAGE_KEY)

export const getActingUser = () => actingUserId

/** Sets (or clears, on sign-out) the User every request acts as. */
export const setActingUser = (userId: string | null) => {
  actingUserId = userId
  if (userId === null) localStorage.removeItem(STORAGE_KEY)
  else localStorage.setItem(STORAGE_KEY, userId)
}

const actingUser: Middleware = {
  onRequest({ request }) {
    if (actingUserId !== null) request.headers.set(ACTING_USER_HEADER, actingUserId)
    return request
  },
}

/** Same-origin: Vite proxies /api to the API in development. */
export const api = createClient<paths>({ baseUrl: '' })
api.use(actingUser)

/** An API call that failed; `status` is the HTTP status code, `body` the typed error (if any). */
export class ApiError extends Error {
  readonly status: number
  readonly body: unknown
  constructor(status: number, body?: unknown) {
    super((body as { _tag?: string } | undefined)?._tag ?? `HTTP ${status}`)
    this.status = status
    this.body = body
  }
}

/**
 * Unwraps an openapi-fetch result. Branches on `response.ok`, not `error`:
 * a body-less error response (e.g. 400) comes back with `error: undefined`.
 */
export const unwrap = <T>(result: { data?: T; error?: unknown; response: Response }): T => {
  if (!result.response.ok) throw new ApiError(result.response.status, result.error)
  return result.data as T
}

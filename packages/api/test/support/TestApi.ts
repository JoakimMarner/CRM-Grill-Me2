// In-process API harness: the real API on the in-memory Repository, called as
// a Request -> Response web handler (no port), with a fixed clock.
import { Clock, Effect, Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { ACTING_USER_HEADER } from "../../src/Api.ts"
import { ApiLive } from "../../src/ApiLive.ts"
import { Repository } from "../../src/repository/Repository.ts"
import { makeSeed } from "../../src/seed.ts"

/** Default "now" for every test: a fixed instant, so dates are deterministic. */
export const DEFAULT_NOW = "2026-03-15T12:00:00Z"

export interface TestResponse {
  readonly status: number
  readonly body: any
}

export interface RequestOptions {
  /** Id of the seeded User to act as (sent in the acting-User header). */
  readonly as?: string
  readonly body?: unknown
}

export interface TestApi {
  readonly request: (method: string, path: string, options?: RequestOptions) => Effect.Effect<TestResponse>
  readonly get: (path: string, options?: RequestOptions) => Effect.Effect<TestResponse>
}

/**
 * Builds a fresh API on a fresh copy of the seed, applied on the day of `now`, so tests never share state.
 * Scoped: the handler is disposed when the test's Scope closes.
 */
const make = (options: { readonly now?: string } = {}) =>
  Effect.gen(function*() {
    const nowMillis = Date.parse(options.now ?? DEFAULT_NOW)
    const { handler, dispose } = HttpRouter.toWebHandler(
      ApiLive.pipe(
        Layer.provide(Repository.layerMemory(makeSeed(new Date(nowMillis)))),
        Layer.provide(HttpServer.layerServices),
        Layer.provide(Layer.succeed(Clock.Clock, fixedClock(nowMillis)))
      ),
      { disableLogger: true }
    )
    yield* Effect.addFinalizer(() => Effect.promise(() => dispose()))

    const request: TestApi["request"] = (method, path, { as, body } = {}) =>
      Effect.promise(async () => {
        const headers: Record<string, string> = {}
        if (as !== undefined) headers[ACTING_USER_HEADER] = as
        if (body !== undefined) headers["content-type"] = "application/json"
        const res = await handler(
          new Request(`http://test${path}`, {
            method,
            headers,
            ...(body !== undefined ? { body: JSON.stringify(body) } : {})
          })
        )
        const text = await res.text()
        return { status: res.status, body: text ? JSON.parse(text) : undefined }
      })

    const api: TestApi = {
      request,
      get: (path, options) => request("GET", path, options)
    }
    return api
  })

export const TestApi = { make }

// `toWebHandler` builds its own runtime, so @effect/vitest's TestClock does not
// reach handlers; the clock is injected into the app layer instead.
const fixedClock = (ms: number): Clock.Clock => {
  const nanos = BigInt(ms) * 1_000_000n
  return {
    currentTimeMillisUnsafe: () => ms,
    currentTimeMillis: Effect.succeed(ms),
    currentTimeNanosUnsafe: () => nanos,
    currentTimeNanos: Effect.succeed(nanos),
    monotonicTimeNanosUnsafe: () => nanos,
    monotonicTimeNanos: Effect.succeed(nanos),
    sleep: () => Effect.never
  }
}

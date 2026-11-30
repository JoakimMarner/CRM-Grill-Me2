import { type APIRequestContext, expect } from "@playwright/test"
import { API_PORT, CONTROL_PORT } from "./ports.ts"

/** How long a restarted API may take to answer again; Node startup on Windows can be slow. */
export const RESTART_TIMEOUT_MS = 60_000

/**
 * Restarts the API process (keeping its data file) and waits until it answers again.
 * A test that calls it needs a timeout above RESTART_TIMEOUT_MS (`test.setTimeout`).
 */
export const restartApi = async (request: APIRequestContext) => {
  const res = await request.post(`http://127.0.0.1:${CONTROL_PORT}/restart`)
  expect(await res.text()).toBe("restarted")
  await expect
    .poll(async () => (await request.get(`http://127.0.0.1:${API_PORT}/api/users`).catch(() => null))?.status(), {
      timeout: RESTART_TIMEOUT_MS,
      intervals: [250, 500, 1_000]
    })
    .toBe(200)
}

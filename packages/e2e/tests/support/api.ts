import { type APIRequestContext, expect } from "@playwright/test"
import { API_PORT, CONTROL_PORT } from "./ports.ts"

/** Restarts the API process (keeping its data file) and waits until it answers again. */
export const restartApi = async (request: APIRequestContext) => {
  const res = await request.post(`http://127.0.0.1:${CONTROL_PORT}/restart`)
  expect(await res.text()).toBe("restarted")
  await expect
    .poll(async () => (await request.get(`http://127.0.0.1:${API_PORT}/api/users`).catch(() => null))?.status())
    .toBe(200)
}

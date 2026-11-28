// Own ports, so the suite can run while `pnpm dev` is up.
export const API_PORT = "3101"
export const WEB_PORT = "5174"
/** The API supervisor (scripts/api-supervisor.mjs) listens here for `POST /restart`. */
export const CONTROL_PORT = "3199"

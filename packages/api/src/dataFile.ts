import path from "node:path"

/** The JSON data file: `DATA_FILE` if set, else `packages/api/data/data.json`. */
export const dataFilePath = () =>
  path.resolve(process.env.DATA_FILE ?? path.join(import.meta.dirname, "..", "data", "data.json"))

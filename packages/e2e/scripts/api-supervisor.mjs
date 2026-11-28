// Runs the API for the e2e suite: resets DATA_FILE to the seed once, starts
// the API on it, and serves `POST /restart` on CONTROL_PORT so a test can
// restart the API mid-run (the data file is kept, not reset).
import { spawn, spawnSync } from "node:child_process"
import http from "node:http"
import path from "node:path"

const apiDir = path.resolve(import.meta.dirname, "../../api")
const controlPort = Number(process.env.CONTROL_PORT ?? 3199)

const reset = spawnSync(process.execPath, ["src/reset.ts"], { cwd: apiDir, stdio: "inherit" })
if (reset.status !== 0) process.exit(reset.status ?? 1)

let api
const start = () => {
  api = spawn(process.execPath, ["src/main.ts"], { cwd: apiDir, stdio: "inherit" })
}
start()

http
  .createServer((req, res) => {
    if (req.method === "POST" && req.url === "/restart") {
      api.once("exit", () => {
        start()
        res.end("restarted")
      })
      api.kill()
    } else {
      res.statusCode = 404
      res.end()
    }
  })
  .listen(controlPort, "127.0.0.1")

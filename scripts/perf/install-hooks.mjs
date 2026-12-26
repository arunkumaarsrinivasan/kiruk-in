// Points git at .githooks. Runs after `npm install`; does nothing on a build machine.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
if (!process.env.CI && !process.env.VERCEL && existsSync(".git")) {
  try { execFileSync("git", ["config", "core.hooksPath", ".githooks"]); } catch {}
}

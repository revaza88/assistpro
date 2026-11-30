import assert from "node:assert/strict";
import { mkdir, mkdtemp } from "node:fs/promises";
import path from "node:path";
import { contentPilot } from "./content-pilot";
await mkdir(".artifacts/content-workbench", { recursive: true });
const dir = await mkdtemp(path.resolve(".artifacts/content-workbench/run-"));
await contentPilot("init", dir);
await contentPilot("validate", dir);
await contentPilot("approve", dir, "reviewer@example.invalid");
const result = await contentPilot("evaluate", dir);
assert.ok("passed" in result && result.passed);
await assert.rejects(contentPilot("init", dir), /EEXIST/);
await assert.rejects(contentPilot("init", path.resolve("docs/forbidden")));
console.log(
  JSON.stringify({
    ...result,
    evidenceDirectory: dir,
    publicPublication: false,
  }),
);

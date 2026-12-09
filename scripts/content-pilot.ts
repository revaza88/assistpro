import { readFile, writeFile, mkdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  createCandidate,
  approveCandidate,
  evaluateContent,
  validateCandidate,
} from "../server/chat/content-pilot";
import { evaluationCases } from "../server/chat/evaluation-cases";
// Never reads live DB/model credentials. All output is isolated/immutable.
export async function contentPilot(
  command: string,
  directory: string,
  reviewer?: string,
) {
  const root = path.resolve(".artifacts"),
    target = path.resolve(directory);
  if (!target.startsWith(root + path.sep))
    throw Error("Use an .artifacts subdirectory");
  await mkdir(target, { recursive: true });
  const actual = await realpath(target),
    actualRoot = await realpath(root);
  if (!actual.startsWith(actualRoot + path.sep))
    throw Error("Symlink escape rejected");
  const load = async (name: string) => {
    const file = await realpath(path.join(actual, name));
    if (
      !file.startsWith(actual + path.sep) ||
      (await stat(file)).size > 256 * 1024
    )
      throw Error("Unsafe or oversized content file");
    return JSON.parse(await readFile(file, "utf8"));
  };
  const save = async (name: string, value: unknown) =>
    writeFile(path.join(actual, name), JSON.stringify(value, null, 2) + "\n", {
      flag: "wx",
      mode: 0o600,
    });
  if (command === "init") {
    await save("candidate.json", createCandidate());
    return { created: true, publication: false };
  }
  const candidate = validateCandidate(await load("candidate.json"));
  if (command === "validate")
    return {
      valid: true,
      records: candidate.records.length,
      publication: false,
    };
  if (command === "approve") {
    if (!reviewer) throw Error("Synthetic independent reviewer required");
    await save("approval.json", approveCandidate(candidate, reviewer));
    return { syntheticApproval: true, humanApproval: false };
  }
  if (command === "evaluate") {
    const report = await evaluateContent(
      candidate,
      await load("approval.json"),
      evaluationCases,
    );
    await save("evaluation.json", report);
    return {
      passed: report.passed,
      cases: report.calls,
      externalCalls: 0,
      cost: 0,
      humanLanguageReview: "pending",
    };
  }
  throw Error("Use init|validate|approve|evaluate");
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  try {
    const result = await contentPilot(
      process.argv[2],
      process.argv[3] ?? ".artifacts/content-pilot",
      process.argv[4],
    );
    console.log(JSON.stringify(result));
    if ("passed" in result && !result.passed) process.exitCode = 1;
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "Content pilot failed",
    );
    process.exitCode = 1;
  }
}

// Tests the NEW interactive guide using existing fake-account staff workflows.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, mkdtemp } from "node:fs/promises";
import { once } from "node:events";
import path from "node:path";
import { auditRelease } from "./audit-release.mjs";
const require = createRequire(import.meta.url),
  { chromium } = require("playwright");
await mkdir(".artifacts/readiness", { recursive: true });
const dir = await mkdtemp(path.resolve(".artifacts/readiness/run-"));
const child = spawn(
  process.execPath,
  [
    "--import",
    "tsx",
    "scripts/postgres-pilot-qa.mjs",
    "--staff-only",
    "--api-only",
    "--interactive-demo",
    "--demo-seconds=30",
  ],
  { stdio: ["ignore", "pipe", "pipe"] },
);
let output = "",
  errors = "",
  ready;
const exit = once(child, "close");
const readyPromise = new Promise((resolve, reject) => {
  child.stdout.on("data", (b) => {
    output += b;
    for (const line of output.split("\n"))
      if (line.startsWith('{"demoReady":')) {
        try {
          ready = JSON.parse(line);
          resolve(ready);
        } catch {}
      }
  });
  child.stderr.on("data", (b) => (errors += b));
  child.on("close", () => {
    if (!ready) reject(Error("Demo did not start"));
  });
});
let browser,
  passed = false;
try {
  const { origin, accessFile, requestId, guide } = await readyPromise;
  assert.equal(new URL(origin).hostname, "127.0.0.1");
  const access = JSON.parse(await readFile(accessFile, "utf8"));
  const sourceCommit = (await import("node:child_process"))
    .execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" })
    .trim();
  const releaseAudit = await auditRelease(origin, sourceCommit);
  browser = await chromium.launch({
    headless: true,
    ...(process.env.BROWSER_EXECUTABLE
      ? { executablePath: process.env.BROWSER_EXECUTABLE }
      : {}),
  });
  let external = 0;
  async function signIn(role, index = 0) {
    const user = access.accounts.filter((u) => u.role === role)[index],
      context = await browser.newContext({
        viewport: { width: role === "operator" ? 390 : 1440, height: 900 },
        reducedMotion: "reduce",
      });
    await context.route("**/*", async (route) => {
      if (new URL(route.request().url()).origin !== origin) {
        external++;
        await route.abort();
      } else await route.continue();
    });
    const page = await context.newPage();
    await page.goto(origin + "/staff/login");
    await page.getByLabel("სატესტო ელფოსტა", { exact: true }).fill(user.email);
    await page.getByLabel("პაროლი", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "შესვლა", exact: true }).click();
    await page.waitForURL("**/staff/requests");
    await page.goto(guide);
    await page
      .getByRole("heading", { name: "სატესტო სავარჯიშო", exact: true })
      .waitFor();
    return { page, context };
  }
  const supervisor = await signIn("supervisor");
  assert.equal(await supervisor.page.locator(".staff-history li").count(), 5);
  await supervisor.page.screenshot({
    path: path.join(dir, "supervisor-guide-1440.png"),
    fullPage: true,
  });
  await supervisor.page
    .getByRole("link", { name: "განაცხადი #" + requestId, exact: true })
    .click();
  const b = access.accounts.filter((u) => u.role === "operator")[1];
  await supervisor.page
    .getByLabel("პასუხისმგებლის შეცვლა", { exact: true })
    .selectOption(b.id);
  await supervisor.page
    .getByRole("button", { name: "პასუხისმგებლის შენახვა", exact: true })
    .click();
  await supervisor.page
    .getByText(b.displayName, { exact: true })
    .first()
    .waitFor();
  const employee = await signIn("operator", 1);
  assert.equal(await employee.page.locator(".staff-history li").count(), 5);
  await employee.page.screenshot({
    path: path.join(dir, "employee-guide-390.png"),
    fullPage: true,
  });
  for (const width of [768, 320]) {
    await employee.page.setViewportSize({ width, height: 900 });
    if (width === 320)
      await employee.page.addStyleTag({
        content: "html{font-size:200% !important}",
      });
    assert.equal(
      await employee.page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
      "guide reflow " + width,
    );
    await employee.page.screenshot({
      path: path.join(dir, `employee-guide-${width}.png`),
      fullPage: true,
    });
  }
  await employee.page.setViewportSize({ width: 390, height: 900 });
  await employee.page.reload();
  await employee.page
    .getByRole("link", { name: "განაცხადი #" + requestId, exact: true })
    .click();
  for (const name of [
    "მიღებას ვადასტურებ",
    "დამუშავების დაწყება",
    "დასრულება",
  ]) {
    await employee.page.getByRole("button", { name, exact: true }).click();
  }
  await employee.page
    .locator(".staff-status")
    .getByText("დასრულებული", { exact: true })
    .waitFor();
  await employee.page.reload();
  assert.equal(await employee.page.locator(".staff-history li").count(), 5);
  await employee.page.screenshot({
    path: path.join(dir, "employee-completed-390.png"),
    fullPage: true,
  });
  assert.equal(
    await employee.page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
    false,
  );
  await supervisor.page.reload();
  await supervisor.page
    .locator(".staff-status")
    .getByText("დასრულებული", { exact: true })
    .waitFor();
  const human = JSON.parse(
    await readFile(
      path.join(path.dirname(accessFile), "human-review.json"),
      "utf8",
    ),
  );
  assert.equal(human.humanAssessment, "pending");
  assert.equal(human.employee.accepted, null);
  assert.equal(external, 0);
  for (const user of access.accounts)
    assert.ok(
      !output.includes(user.password),
      "password appeared in harness output",
    );
  await writeFile(
    path.join(dir, "result.json"),
    JSON.stringify(
      {
        passed: true,
        sourceCommit,
        releaseAudit,
        browser: await browser.version(),
        mode: "isolated production build",
        requestId,
        historyEvents: 5,
        humanAssessment: "pending",
        physicalDevice: false,
        externalCalls: 0,
        guideWidths: [1440, 390],
      },
      null,
      2,
    ),
  );
  passed = true;
} finally {
  await browser?.close();
  const [code] = await exit;
  await writeFile(path.join(dir, "harness.txt"), output + errors);
  assert.equal(code, 0, "demo fixture failed cleanup");
  console.log(
    JSON.stringify({
      passed,
      evidenceDirectory: dir,
      humanAssessment: "pending",
    }),
  );
}

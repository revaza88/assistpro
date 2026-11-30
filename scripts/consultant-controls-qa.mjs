import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { answerChat } from "../server/chat/service.ts";
const { chromium } = createRequire(import.meta.url)("playwright"),
  origin = process.argv[2];
assert.equal(new URL(origin).hostname, "127.0.0.1");
const dir = path.resolve(".artifacts/platform-controls");
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_EXECUTABLE
    ? { executablePath: process.env.BROWSER_EXECUTABLE }
    : {}),
});
const result = {
  controlledHttpFixtures: true,
  realModel: false,
  intakePosts: 0,
  externalRequests: 0,
  mailActions: 0,
};
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await ctx.route("**/*", async (route) => {
    if (new URL(route.request().url()).origin !== origin) {
      result.externalRequests++;
      await route.abort();
    } else await route.continue();
  });
  const page = await ctx.newPage();
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/api/contacts"))
      result.intakePosts++;
  });
  let release, seen;
  const pending = new Promise((r) => (release = r)),
    started = new Promise((r) => (seen = r));
  let calls = 0;
  await page.route("**/api/chat", async (route) => {
    const input = route.request().postDataJSON();
    if (calls++ === 0) {
      seen();
      await pending;
      try {
        await route.fulfill({ json: await answerChat(input) });
      } catch {}
    } else if (calls === 2)
      await route.fulfill({ status: 503, json: { code: "CHAT_UNAVAILABLE" } });
    else await route.fulfill({ json: await answerChat(input) });
  });
  await page.goto(
    origin + "/contact?sector=retail&services=bookkeeping,tax-advice",
  );
  await page.waitForLoadState("networkidle");
  const before = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes("AssistChat"))
      .map((r) => r.name),
  );
  assert.deepEqual(before, [], "chat chunk must not load before user intent");
  await page.locator("#assist-chat-launcher").click();
  const d = page.getByRole("dialog");
  await d
    .getByLabel("თქვენი კითხვა", { exact: true })
    .fill("მაღაზიის მიმდინარე ბუღალტერიაში დახმარება მჭირდება");
  await d.getByRole("button", { name: "კითხვის დასმა", exact: true }).click();
  await started;
  await d
    .getByRole("button", { name: "პასუხის შეჩერება", exact: true })
    .click();
  release();
  await d.getByText("ჩვენება შეჩერებულია.", { exact: false }).waitFor();
  assert.equal(await d.locator(".assist-chat-service").count(), 0);
  await d.getByRole("button", { name: "ხელახლა ცდა", exact: true }).click();
  await d.getByRole("alert").waitFor();
  await d.getByRole("button", { name: "ხელახლა ცდა", exact: true }).click();
  await d.locator('[data-answer-complete="true"]').waitFor();
  for (const key of ["Tab", "Shift+Tab"])
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press(key);
      assert.ok(
        await page.evaluate(
          () =>
            !document.hasFocus() ||
            document.querySelector("dialog")?.contains(document.activeElement),
        ),
      );
    }
  const calc = d.getByRole("link", { name: "დემო კალკულატორი", exact: true });
  assert.match(await calc.getAttribute("href"), /tax-advice/);
  await calc.click();
  await page.waitForURL(/\/calculator\?/);
  assert.equal(
    new URL(page.url()).searchParams.get("services"),
    "bookkeeping,tax-advice",
  );
  await page.locator("#assist-chat-launcher").click();
  await d
    .getByRole("button", { name: "მონახაზის ნახვა და შესწორება", exact: true })
    .click();
  await d
    .getByLabel("შეასწორეთ მხოლოდ საჭირო დეტალები", { exact: true })
    .fill(
      "გადამოწმებული მონახაზი: მაღაზიის აღრიცხვა და საგადასახადო კონსულტაცია.",
    );
  const mail = d.getByRole("link", {
    name: "გახსენით საფოსტო პროგრამა",
    exact: true,
  });
  assert.ok(
    (await mail.getAttribute("href")).startsWith("mailto:info@assist.ge?"),
  );
  assert.equal(
    await d
      .getByRole("link", { name: "გადატანა სატესტო მოთხოვნაში", exact: true })
      .count(),
    0,
  );
  await page.setViewportSize({ width: 320, height: 844 });
  await page.addStyleTag({ content: "html{font-size:200% !important}" });
  assert.equal(
    await d.evaluate((el) => el.scrollWidth > el.clientWidth + 1),
    false,
  );
  await page.screenshot({ path: path.join(dir, "draft-320-200pct.png") });
  await page.keyboard.press("Escape");
  assert.ok(
    await page.evaluate(
      () => document.activeElement?.id === "assist-chat-launcher",
    ),
  );
  assert.equal(result.externalRequests, 0);
  assert.equal(result.intakePosts, 0);
  result.calls = calls;
  result.passed = true;
  result.checks = [
    "No chat code before user click",
    "Stop pending response;503 retry; valid approved reply",
    "Tab/Shift+Tab containment; Escape/focus return",
    "Two services survive calculator; editable email draft; no mail click or contact POST",
    "320px/200% reflow",
  ];
} finally {
  await browser.close();
  await writeFile(
    path.join(dir, "result.json"),
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result));
}

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const require = createRequire(import.meta.url),
  { chromium } = require("playwright"),
  axe = require("axe-core");
const origin = process.argv[2],
  label = process.argv[3] ?? "after",
  baseline = label === "baseline";
assert.equal(new URL(origin).hostname, "127.0.0.1");
const dir = path.resolve(".artifacts/platform-" + label);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_EXECUTABLE
    ? { executablePath: process.env.BROWSER_EXECUTABLE }
    : {}),
});
const result = {
  label,
  sourceRelease: await (await fetch(origin + "/release.json")).json(),
  browser: await browser.version(),
  physicalDevice: false,
  externalRequests: 0,
  pages: [],
  chat: [],
};
async function rendered(page) {
  await page.waitForFunction(
    () => document.documentElement.dataset.appReady === "true",
    undefined,
    { timeout: 15000 },
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(requestAnimationFrame);
  });
}
async function revealHome(page) {
  // Full-page capture alone does not reveal content-visibility:auto sections.
  // Exercise natural scroll activation and capture actual content, not placeholders.
  for(const selector of ['#services-overview','#process','.site-faq','#final-cta','.site-footer']) {
    await page.locator(selector).scrollIntoViewIfNeeded();
    await page.evaluate(async()=>{await document.fonts.ready; await new Promise(requestAnimationFrame)});
  }
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
}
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
  const javascriptErrors = [];
  page.on("pageerror", (error) => javascriptErrors.push(error.message));
  const scripts = [];
  page.on("response", (r) => {
    if (r.url().endsWith(".js")) scripts.push(r.url().split("/").at(-1));
  });
  const languages = baseline ? ["ka"] : ["ka", "en", "ru"];
  for (const lang of languages)
    for (const width of baseline ? [390, 1440] : [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      if (width === (baseline ? 390 : 320)) {
        await page.goto(origin + (lang === "ka" ? "/" : "/" + lang), {
          waitUntil: "domcontentloaded",
        });
        await rendered(page);
      } else
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise(requestAnimationFrame);
        });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        ),
        false,
      );
      await revealHome(page);
      await page.screenshot({
        path: path.join(dir, `${lang}-home-${width}.png`),
        fullPage: false,
      });
      await page.evaluate(axe.source);
      const a = await page.evaluate(async () =>
        window.axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
          },
        }),
      );
      result.pages.push({
        lang,
        width,
        path: "/",
        violations: a.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.map((n) => n.target),
        })),
      });
    }
  result.scriptsBeforeChat = [...new Set(scripts)];
  if (!baseline)
    assert.ok(
      result.scriptsBeforeChat.every((s) => !s.startsWith("AssistChat-")),
      "full chat must be deferred",
    );
  for (const route of [
    "/services",
    "/services/accounting",
    "/services/tax",
    "/services/audit",
    "/services/legal",
    "/services/business",
    "/services/hr",
    "/faq",
    "/calculator",
    "/contact",
    "/about",
    "/team",
    "/career",
    "/industries",
  ])
    for (const lang of languages)
      for (const width of baseline ? [390] : [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        if (width === (baseline ? 390 : 320)) {
          await page.goto(origin + (lang === "ka" ? "" : "/" + lang) + route, {
            waitUntil: "domcontentloaded",
          });
          await rendered(page);
        } else
          await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise(requestAnimationFrame);
          });
        assert.equal(await page.locator("h1").count(), 1);
        assert.equal(await page.locator("html").getAttribute("lang"), lang);
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth + 1,
          ),
          false,
        );
        const axeRun = width === 390;
        if (axeRun) await page.evaluate(axe.source);
        const a = axeRun
          ? await page.evaluate(async () =>
              window.axe.run(document, {
                runOnly: {
                  type: "tag",
                  values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
                },
              }),
            )
          : { violations: [] };
        result.pages.push({
          lang,
          width,
          path: route,
          axeRun,
          violations: a.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.map((n) => n.target),
          })),
        });
        if (result.pages.length % 12 === 0)
          console.log(
            JSON.stringify({
              progress: true,
              pages: result.pages.length,
              route,
              lang,
              width,
            }),
          );
        if (
          width === 390 &&
          ["/services", "/calculator", "/contact"].includes(route)
        )
          await page.screenshot({
            path: path.join(dir, lang + "-" + route.slice(1) + "-390.png"),
            fullPage: true,
          });
      }
  if (!baseline) {
    const names = {
      ka: {
        launch: "ჰკითხე ასისტს",
        question: "თქვენი კითხვა",
        send: "კითხვის დასმა",
      },
      en: { launch: "Ask ASSIST", question: "Your question", send: "Ask" },
      ru: {
        launch: "Спросить ASSIST",
        question: "Ваш вопрос",
        send: "Спросить",
      },
    };
    for (const lang of ["ka", "en", "ru"])
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(origin + (lang === "ka" ? "/" : "/" + lang));
        await page.waitForLoadState("networkidle");
        const launcher = page.locator("#assist-chat-launcher");
        await launcher.click();
        const dialog = page.getByRole("dialog");
        await dialog.getByLabel(names[lang].question, { exact: true }).fill(
          {
            ka: "მაღაზიის მიმდინარე ბუღალტერია მჭირდება",
            en: "I need ongoing accounting for my shop",
            ru: "Нужен текущий бухгалтерский учёт для магазина",
          }[lang],
        );
        await dialog
          .getByRole("button", { name: names[lang].send, exact: true })
          .click();
        await dialog.locator(".assist-chat-result").waitFor();
        await dialog.locator('[data-answer-complete="true"]').waitFor();
        assert.equal(
          await dialog.evaluate((el) => el.scrollWidth > el.clientWidth + 1),
          false,
        );
        await page.evaluate(axe.source);
        const a = await page.evaluate(async () =>
          window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
            },
          }),
        );
        result.chat.push({
          lang,
          width,
          violations: a.violations.map((v) => ({ id: v.id, impact: v.impact })),
        });
        await page.screenshot({
          path: path.join(dir, `${lang}-chat-${width}.png`),
        });
        await page.keyboard.press("Escape");
        await page.waitForFunction(
          () => !document.querySelector("dialog[open]"),
        );
        assert.ok(
          await page.evaluate(
            () =>
              document.activeElement?.getAttribute("aria-haspopup") ===
              "dialog",
          ),
        );
      }
  }
  await ctx.close();
  assert.equal(result.externalRequests, 0);
  assert.deepEqual(javascriptErrors, []);
  assert.equal(
    result.pages.flatMap((p) => p.violations).length +
      result.chat.flatMap((p) => p.violations).length,
    0,
    "axe WCAG violations must be fixed",
  );
  result.passed = true;
} finally {
  await browser.close();
  await writeFile(
    path.join(dir, "result.json"),
    JSON.stringify(result, null, 2),
  );
  console.log(
    JSON.stringify({
      label,
      evidenceDirectory: dir,
      pages: result.pages.length,
      chat: result.chat.length,
      violations:
        result.pages.flatMap((p) => p.violations).length +
        result.chat.flatMap((p) => p.violations).length,
    }),
  );
}

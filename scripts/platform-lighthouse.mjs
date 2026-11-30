import { spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import path from "node:path";
const origin = process.argv[2],
  label = process.argv[3] ?? "after";
assert.equal(new URL(origin).hostname, "127.0.0.1");
assert.match(label, /^[a-z0-9-]+$/);
const cli = path.resolve("node_modules/@lhci/cli/src/cli.js"),
  all = [], failures = [];
for (const mode of ["mobile", "desktop"]) {
  const dir = path.resolve(".artifacts", `platform-${label}-${mode}`);
  await mkdir(dir, { recursive: true });
  const existing=await readdir(path.join(dir,'.lighthouseci')).catch(()=>[]);
  assert.ok(!existing.some(f=>/^lhr-.*\.json$/.test(f)), 'Use a fresh label; do not mix runs from different builds');
  const collect = spawnSync(
    process.execPath,
    [
      cli,
      "collect",
      "--url=" + origin + "/",
      "--numberOfRuns=3",
      "--settings.chromeFlags=--headless --no-sandbox",
      "--settings.onlyCategories=performance,accessibility,best-practices,seo",
      ...(mode === "desktop" ? ["--settings.preset=desktop"] : []),
    ],
    { cwd: dir, env: process.env, encoding: "utf8" },
  );
  await writeFile(
    path.join(dir, "collect.txt"),
    collect.stdout + collect.stderr,
  );
  assert.equal(collect.status, 0, "Lighthouse collection failed");
  const rows = [];
  for (const f of (await readdir(path.join(dir, ".lighthouseci"))).filter((f) =>
    /^lhr-.*\.json$/.test(f),
  )) {
    const r = JSON.parse(
      await readFile(path.join(dir, ".lighthouseci", f), "utf8"),
    );
    rows.push({
      mode,
      lighthouse: r.lighthouseVersion,
      browser: r.environment.hostUserAgent,
      throttling: r.configSettings.throttling,
      performance: r.categories.performance.score,
      lcp: r.audits["largest-contentful-paint"].numericValue,
      cls: r.audits["cumulative-layout-shift"].numericValue,
      tbt: r.audits["total-blocking-time"].numericValue,
      scriptTransferBytes: r.audits["resource-summary"].details.items.find(
        (i) => i.resourceType === "script",
      )?.transferSize,
      seo: r.categories.seo.score,
      accessibility: r.categories.accessibility.score,
    });
  }
  assert.equal(rows.length,3,'Exactly three comparable runs are required');
  const median = (k) => rows.map((r) => r[k]).sort((a, b) => a - b)[1];
  all.push({
    mode,
    runs: rows,
    median: {
      performance: median("performance"),
      lcp: median("lcp"),
      cls: median("cls"),
      tbt: median("tbt"),
      scriptTransferBytes: median("scriptTransferBytes"),
    },
  });
  if (label === "after" || label.startsWith('next-after')) {
    for(const [metric,passed] of [['performance',median('performance')>=.95],['tbt',median('tbt')<=200],['lcp',median('lcp')<=2500],['cls',median('cls')<=.1]]) if(!passed) failures.push(mode+':'+metric);
  }
}
await writeFile(
  path.resolve(".artifacts", `platform-${label}-lighthouse.json`),
  JSON.stringify(
    {
      origin,
      conditions:
        "local production build; Chrome; Lighthouse simulated mobile/desktop; median of3",
      fieldINP: null,
      targets:{performance:.95,tbt:200,lcp:2500,cls:.1},
      failures,
      results: all,
    },
    null,
    2,
  ),
);
console.log(JSON.stringify(all.map((r) => ({ mode: r.mode, ...r.median }))));
assert.deepEqual(failures,[],'Performance goals not met; measurements retained in the result JSON');

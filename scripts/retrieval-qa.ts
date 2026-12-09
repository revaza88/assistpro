// Disposable local PostgreSQL/pgvector comparison, NEVER the live application DB.
import { execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { knowledge } from "../server/chat/knowledge";
import { searchKnowledge, normalizeQuery } from "../server/chat/retrieval";
const context = execFileSync("docker", ["context", "show"], {
  encoding: "utf8",
}).trim();
assert.match(
  JSON.parse(
    execFileSync(
      "docker",
      [
        "context",
        "inspect",
        context,
        "--format",
        "{{json .Endpoints.docker.Host}}",
      ],
      { encoding: "utf8" },
    ),
  ),
  /^(?:npipe:\/\/|unix:\/\/)/,
);
const docker = (args: string[], options: Record<string, unknown> = {}) =>
  execFileSync("docker", ["--context", context, ...args], {
    ...options,
    maxBuffer: 16 * 1024 * 1024,
  });
await mkdir(".artifacts/retrieval", { recursive: true });
const dir = await mkdtemp(path.resolve(".artifacts/retrieval/run-"));
const image = "pgvector/pgvector:0.8.7-pg17-bookworm";
const digest = docker(
  ["image", "inspect", image, "--format", "{{index .RepoDigests 0}}"],
  { encoding: "utf8" },
)
  .toString()
  .trim();
assert.match(digest, /^pgvector\/pgvector@sha256:[a-f0-9]{64}$/);
const name = "assist-qa-retrieval-" + randomBytes(6).toString("hex"),
  password = randomBytes(24).toString("hex");
const reservation = createServer().listen(0, "127.0.0.1");
await once(reservation, "listening");
const port = (reservation.address() as any).port;
await new Promise<void>((r) => reservation.close(() => r()));
await writeFile(
  path.join(dir, "docker.env"),
  `POSTGRES_PASSWORD=${password}\nPOSTGRES_DB=assist_test_retrieval\n`,
  { mode: 0o600 },
);
let created = false,
  pool: Pool | undefined;
const aliases: Record<string, string> = {
  accounting:
    "ბუღალტერია ბალანსი აღრიცხვა bookkeeping accounting payroll учёт учет бухгалтерия",
  tax: "დღგ დეკლარაცია საგადასახადო vat tax declaration ндс налог декларация",
  audit: "აუდიტი audit аудит",
};
const vector = (id: string) =>
  id === "tax"
    ? "[1,0,0,0]"
    : id === "accounting"
      ? "[0,1,0,0]"
      : id === "audit"
        ? "[0,0,1,0]"
        : "[0,0,0,1]";
const rows = [];
let result;
try {
  docker([
    "run",
    "--detach",
    "--name",
    name,
    "--label",
    "assist.qa=retrieval",
    "--memory",
    "512m",
    "--cpus",
    "1",
    "--env-file",
    path.join(dir, "docker.env"),
    "-p",
    `127.0.0.1:${port}:5432`,
    digest,
  ]);
  created = true;
  pool = new Pool({
    connectionString: `postgres://postgres:${password}@127.0.0.1:${port}/assist_test_retrieval`,
    connectionTimeoutMillis: 1000,
  });
  pool.on("error", () => {});
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      await pool.query("SELECT 1");
      ready = true;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  assert.ok(ready);
  await pool.query(
    "CREATE EXTENSION vector; CREATE TABLE kb(id text,lang text,version text,document tsvector,embedding vector(4),PRIMARY KEY(id,lang)); CREATE INDEX kb_terms ON kb USING gin(document)",
  );
  for (const k of knowledge)
    await pool.query(
      "INSERT INTO kb VALUES($1,$2,$3,to_tsvector('simple',$4),$5::vector)",
      [
        k.id,
        k.language,
        k.version,
        k.text + " " + (aliases[k.id] ?? ""),
        vector(k.id),
      ],
    );
  const cases = [
    ["ka", "დღგ", "tax"],
    ["ka", "აღრიცხვა", "accounting"],
    ["ka", "აუდიტი", "audit"],
    ["en", "VAT", "tax"],
    ["en", "bookkeeping", "accounting"],
    ["ru", "НДС", "tax"],
    ["ru", "учёт", "accounting"],
    ["ru", "аудит", "audit"],
  ] as const;
  for (const [language, query, expected] of cases) {
    const t = performance.now(),
      simple = searchKnowledge(query, language);
    const simpleMs = performance.now() - t;
    const term = normalizeQuery(query),
      q = "'" + term.replaceAll("'", "''") + "'";
    const start = performance.now(),
      fts = await pool.query(
        "SELECT id FROM kb WHERE lang=$1 AND document@@to_tsquery('simple',$2) ORDER BY ts_rank_cd(document,to_tsquery('simple',$2)) DESC,id LIMIT 3",
        [language, q],
      );
    const sqlMs = performance.now() - start;
    const hybrid = await pool.query(
      `WITH lexical AS (SELECT id,row_number() OVER(ORDER BY ts_rank_cd(document,to_tsquery('simple',$2)) DESC,id) r FROM kb WHERE lang=$1 AND document@@to_tsquery('simple',$2)), semantic AS(SELECT id,row_number() OVER(ORDER BY embedding<=>$3::vector,id) r FROM kb WHERE lang=$1) SELECT coalesce(l.id,s.id) id,coalesce(1.0/(60+l.r),0)+coalesce(1.0/(60+s.r),0) score FROM lexical l FULL JOIN semantic s USING(id) ORDER BY score DESC,id LIMIT 3`,
      [language, q, vector(expected)],
    );
    rows.push({
      language,
      query,
      expected,
      simple: simple[0]?.id,
      fts: fts.rows[0]?.id,
      hybrid: hybrid.rows[0]?.id,
      simpleMs,
      sqlMs,
      syntheticQueryVectorFromExpected: true,
    });
    assert.equal(simple[0]?.id, expected);
    assert.equal(fts.rows[0]?.id, expected);
    assert.equal(hybrid.rows[0]?.id, expected);
  }
  result = {
    passed: true,
    image: digest,
    postgres: (await pool.query("SHOW server_version")).rows[0].server_version,
    vector: (
      await pool.query(
        "SELECT extversion FROM pg_extension WHERE extname='vector'",
      )
    ).rows[0].extversion,
    records: 27,
    dimensions: 4,
    realEmbeddings: false,
    semanticQualityConfirmed: false,
    vectorFixture:
      "Manually assigned topic vectors, including query vector from expected label. Tests SQL/RRF plumbing ONLY; cannot compare embedding accuracy.",
    decision:
      "Use bounded lexical synonyms for 27 reviewed facts. FTS measured; vector/hybrid stays offline until a real embedding benchmark is approved.",
    rows,
  };
} finally {
  await pool?.end();
  if (created) {
    assert.match(name, /^assist-qa-retrieval-[a-f0-9]{12}$/);
    docker(["rm", "--force", "--volumes", name]);
  }
  if (result) {
    await writeFile(
      path.join(dir, "result.json"),
      JSON.stringify(result, null, 2),
    );
    console.log(
      JSON.stringify({
        passed: true,
        evidenceDirectory: dir,
        realEmbeddings: false,
        records: 27,
      }),
    );
  }
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  hashPassword,
  verifyPassword,
  csrf,
  equal,
  digest,
  nonce,
} from "./auth";
import { staffPilotConfig } from "./config";
import { escape, loginForm } from "./view";
test("staff pilot is disabled by default and cannot bind to live DB or public host", () => {
  assert.equal(staffPilotConfig({}), null);
  const base = {
    STAFF_PILOT_MODE: "local",
    SUBMISSION_STORAGE: "postgres-test",
    HOST: "127.0.0.1",
    INTAKE_MODE: "local",
    INDEXING_ENABLED: "false",
    PORT: "5555",
    POSTGRES_TEST_DATABASE_URL:
      "postgres://qa:fake@127.0.0.1:5432/assist_test_staff",
    STAFF_SESSION_SECRET: "a".repeat(64),
    STAFF_DEFAULT_ASSIGNEE: randomUUID(),
  };
  assert.equal(staffPilotConfig(base)?.origin, "http://127.0.0.1:5555");
  for (const change of [
    { HOST: "0.0.0.0" },
    { SUBMISSION_STORAGE: "file" },
    { INTAKE_MODE: "disabled" },
    { INDEXING_ENABLED: "true" },
    { STAFF_SESSION_SECRET: "short" },
    { STAFF_DEFAULT_ASSIGNEE: "" },
    { STAFF_PILOT_MODE: "production" },
    { POSTGRES_TEST_DATABASE_URL: "postgres://qa:fake@127.0.0.1/assistpro" },
  ])
    assert.throws(() => staffPilotConfig({ ...base, ...change }));
});
test("synthetic passwords use random scrypt salts; invalid credentials cannot authenticate", async () => {
  const password = "synthetic-random-password-for-unit-only";
  const a = await hashPassword(password),
    b = await hashPassword(password);
  assert.notEqual(a, b);
  assert.match(a, /^scrypt\$32768\$8\$3\$/);
  assert.ok(await verifyPassword(password, a));
  assert.equal(await verifyPassword("wrong", a), false);
  assert.equal(await verifyPassword(password), false);
  await assert.rejects(hashPassword("short"));
});
test("session and login CSRF scopes differ; Unicode length mismatch fails without throwing", () => {
  const n = nonce();
  assert.match(n, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(digest(n), n);
  assert.notEqual(csrf("secret", "login", n), csrf("secret", "session", n));
  assert.equal(equal("a", "ა"), false);
  assert.equal(equal("same", "same"), true);
});
test("staff HTML escapes request data and provides native labelled login fields", () => {
  assert.equal(escape("<script>\"&'"), "&lt;script&gt;&quot;&amp;&#39;");
  const html = loginForm("token");
  assert.match(html, /autocomplete="current-password"/);
  assert.match(html, /for="email"/);
  assert.doesNotMatch(html.match(/<input id="password"[^>]+>/)![0], /value=/);
});

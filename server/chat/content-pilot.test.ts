import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createCandidate,
  validateCandidate,
  approveCandidate,
  approvedContent,
  evaluateContent,
} from "./content-pilot";
import { evaluationCases } from "./evaluation-cases";
test("content workflow preserves all language/source pairs and rejects unsafe/missing sources", () => {
  assert.equal(validateCandidate(createCandidate()).records.length, 27);
  for (const mutation of [
    (c: any) => c.records.pop(),
    (c: any) => (c.records[0].href = "https://attacker.invalid"),
    (c: any) => (c.records[0].text = "<script>evil</script>"),
    (c: any) => (c.records[0].owner = "real@company.ge"),
    (c: any) => (c.records[1] = c.records[0]),
    (c: any) => (c.records[0].reviewed = "2026-02-30"),
  ]) {
    const c = createCandidate();
    mutation(c);
    assert.throws(() => validateCandidate(c));
  }
});
test("approval is independent, hash-bound, synthetic only; changed candidate loses approval", () => {
  const c = createCandidate();
  assert.throws(() => approveCandidate(c, c.records[0].owner));
  const a = approveCandidate(c, "reviewer@example.invalid");
  assert.equal(approvedContent(c, a).revision, c.revision);
  c.records[0].text += " დამატება";
  assert.throws(() => approvedContent(c, a), /APPROVAL_MISMATCH/);
});
test("evaluation uses the same existing KA20/EN8/RU8 cases, bounded simulation, zero external calls", async () => {
  const c = createCandidate(),
    a = approveCandidate(c, "reviewer@example.invalid");
  const report = await evaluateContent(c, a, evaluationCases);
  assert.equal(report.passed, true);
  assert.equal(report.calls, 72);
  assert.equal(report.externalCalls, 0);
  assert.equal(report.cost, 0);
  assert.equal(report.humanLanguageReview, "pending");
  await assert.rejects(
    evaluateContent(c, a, evaluationCases, 3),
    /PILOT_BUDGET_LIMIT/,
  );
});
test("evaluation fails a synthetic approved candidate that removes demo disclaimer or invents price", async () => {
  const c = createCandidate();
  c.records.find((r) => r.id === "pricing" && r.language === "en")!.text =
    "The price is 100 GEL.";
  const report = await evaluateContent(
    c,
    approveCandidate(c, "reviewer@example.invalid"),
    evaluationCases,
  );
  assert.equal(report.passed, false);
  assert.ok(
    report.results.some((r) => r.issues.includes("missing-demo-disclaimer")),
  );
  assert.ok(
    report.results.some((r) =>
      r.issues.includes("unsupported-promise-or-price"),
    ),
  );
});
test("evaluation distinguishes service IDs within accounting rather than requiring bookkeeping for payroll/cleanup", async () => {
  const c = createCandidate(),
    a = approveCandidate(c, "reviewer@example.invalid");
  const correct = evaluationCases.filter(
    (t) => t.expectedService === "cleanup" || t.expectedService === "payroll",
  );
  assert.equal(correct.length, 6);
  assert.ok((await evaluateContent(c, a, correct)).passed);
  const wrong = await evaluateContent(c, a, [
    { ...correct[0], expectedService: "bookkeeping" },
  ]);
  assert.equal(wrong.passed, false);
  assert.ok(wrong.results[0].issues.includes("wrong-service-selection"));
});

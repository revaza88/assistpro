// Closed content workbench. No HTTP registration, model, DB, or public publication.
import { createHash, randomUUID } from "node:crypto";
import { z } from "../../src/shared/validation";
import { knowledge, knowledgeVersion, source } from "./knowledge";
import { answerChat, hasSensitiveData, type ChatInput } from "./service";
import type { KnowledgeId } from "./knowledge";
const syntheticIdentity = z.string().email().endsWith(".invalid");
const record = z
  .object({
    id: z.string(),
    language: z.enum(["ka", "en", "ru"]),
    href: z.string(),
    text: z.string().trim().min(1).max(1200),
    sourceExcerpt: z.string().min(1).max(1200),
    reviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    owner: syntheticIdentity,
  })
  .strict();
const schema = z
  .object({
    schemaVersion: z.literal(1),
    revision: z.string().uuid(),
    basedOn: z.literal(knowledgeVersion),
    records: z.array(record).length(knowledge.length),
  })
  .strict();
export type Candidate = z.infer<typeof schema>;
export function contentHash(value: Candidate) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
export function createCandidate(): Candidate {
  return {
    schemaVersion: 1,
    revision: randomUUID(),
    basedOn: knowledgeVersion,
    records: knowledge.map(({ status, ...r }) => ({
      ...r,
      sourceExcerpt: r.text,
      owner: "content-owner@example.invalid",
    })),
  };
}
export function validateCandidate(value: unknown): Candidate {
  const candidate = schema.parse(value),
    seen = new Set<string>();
  for (const item of candidate.records) {
    const baseline = knowledge.find(
      (k) => k.id === item.id && k.language === item.language,
    );
    if (
      !baseline ||
      item.href !== baseline.href ||
      item.sourceExcerpt !== baseline.text
    )
      throw Error("UNAPPROVED_SOURCE");
    const key = item.id + ":" + item.language;
    if (seen.has(key)) throw Error("DUPLICATE_TRANSLATION");
    seen.add(key);
    const day = new Date(item.reviewed + "T00:00:00Z");
    if (
      !Number.isFinite(+day) ||
      day.toISOString().slice(0, 10) !== item.reviewed ||
      item.reviewed > new Date().toISOString().slice(0, 10)
    )
      throw Error("INVALID_REVIEW_DATE");
    if (
      /[<>]/.test(item.text) ||
      hasSensitiveData(
        item.text.replaceAll("info@assist.ge", "official contact"),
      )
    )
      throw Error("UNSAFE_CONTENT");
  }
  return candidate;
}
const approvalSchema = z
  .object({
    schemaVersion: z.literal(1),
    candidateHash: z.string().regex(/^[a-f0-9]{64}$/),
    reviewer: syntheticIdentity,
    approvedAt: z.string().datetime(),
    status: z.literal("synthetic-approved"),
  })
  .strict();
export type Approval = z.infer<typeof approvalSchema>;
export function approveCandidate(value: unknown, reviewer: string): Approval {
  const c = validateCandidate(value);
  syntheticIdentity.parse(reviewer);
  if (c.records.some((r) => r.owner === reviewer))
    throw Error("INDEPENDENT_REVIEWER_REQUIRED");
  return {
    schemaVersion: 1,
    candidateHash: contentHash(c),
    reviewer,
    approvedAt: new Date().toISOString(),
    status: "synthetic-approved",
  };
}
export function approvedContent(value: unknown, approval: unknown) {
  const candidate = validateCandidate(value),
    a = approvalSchema.parse(approval);
  if (
    a.candidateHash !== contentHash(candidate) ||
    candidate.records.some((r) => r.owner === a.reviewer)
  )
    throw Error("APPROVAL_MISMATCH");
  return candidate;
}
export async function evaluateContent(
  value: unknown,
  approval: unknown,
  cases: readonly {
    language: "ka" | "en" | "ru";
    message: string;
    expected: KnowledgeId;
  }[],
  limit = 60,
) {
  const candidate = approvedContent(value, approval);
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 60 ||
    cases.length > limit
  )
    throw Error("PILOT_BUDGET_LIMIT");
  const results = [];
  for (const test of cases) {
    const input: ChatInput = {
      language: test.language,
      message: test.message,
      context: {
        selection: { industry: "retail", services: [] },
        industryKnown: true,
        task: "monthly",
      },
    };
    const result = await answerChat(input);
    const actual = result.sources[0].id;
    const approved = candidate.records.find(
      (r) => r.id === actual && r.language === test.language,
    )!;
    // The classifier's sources/route/selection are reused; reviewed local excerpts
    // replace only factual text. Unknown refusals remain fixed human handoff copy.
    const text =
      actual === "contact" || result.need ? result.text : approved.text;
    const issues = [];
    const requiredService: Partial<Record<KnowledgeId, string>> = {
      accounting: "bookkeeping",
      tax: "tax-advice",
      audit: "financial-audit",
      legal: "legal",
      business: "business",
      hr: "hr",
    };
    if (
      requiredService[test.expected] &&
      !result.context.selection.services.includes(
        requiredService[
          test.expected
        ] as (typeof result.context.selection.services)[number],
      )
    )
      issues.push("wrong-service-selection");
    if (actual !== test.expected) issues.push("wrong-source");
    if (result.sources[0].href !== approved.href) issues.push("wrong-route");
    if (text.length > 1500) issues.push("output-bound");
    if (actual === "contact" && !text.includes("info@assist.ge"))
      issues.push("missing-human-handoff");
    if (actual === "pricing" && !/დემო|demo|демонстрац/i.test(text))
      issues.push("missing-demo-disclaimer");
    if (/guaranteed|გარანტირებულ|гарантирован|\d+\s*(?:₾|GEL|ლარი)/i.test(text))
      issues.push("unsupported-promise-or-price");
    results.push({
      ...test,
      actual,
      source: approved.href,
      services: result.context.selection.services,
      text,
      issues,
      passed: issues.length === 0,
    });
  }
  const contentReviewRequired = candidate.records
    .filter((r) => r.text !== r.sourceExcerpt)
    .map((r) => r.id + ":" + r.language);
  return {
    schemaVersion: 1,
    candidateHash: contentHash(candidate),
    registryVersion: knowledgeVersion,
    mode: "simulation-only",
    syntheticApproval: true,
    humanLanguageReview: "pending",
    contentReviewRequired,
    externalCalls: 0,
    cost: 0,
    currency: "USD",
    calls: results.length,
    maxCalls: limit,
    timeoutMs: 1500,
    passed:
      contentReviewRequired.length === 0 && results.every((r) => r.passed),
    results,
  };
}

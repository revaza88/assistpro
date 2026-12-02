import { z } from "../../src/shared/validation";
import {
  serviceIds,
  industryIds,
  selectionHref,
} from "../../src/shared/selection";
import {
  calculatorInputSchema,
  calculateDemoEstimate,
} from "../../src/shared/pricing";
import { searchKnowledge } from "./retrieval";
import { hasSensitiveData } from "./service";
const selection = z
  .object({
    industry: z.enum(industryIds),
    services: z
      .array(z.enum(serviceIds))
      .max(serviceIds.length)
      .refine((s) => new Set(s).size === s.length),
  })
  .strict();
const tools = z.discriminatedUnion("name", [
  z
    .object({
      name: z.literal("search-services"),
      query: z.string().trim().min(1).max(500),
      language: z.enum(["ka", "en", "ru"]),
    })
    .strict(),
  z
    .object({ name: z.literal("demo-estimate"), input: calculatorInputSchema })
    .strict(),
  z.object({ name: z.literal("recommend-service"), selection }).strict(),
  z
    .object({
      name: z.literal("consultation-draft"),
      selection,
      summary: z.string().trim().min(1).max(1200),
    })
    .strict(),
]);
export {tools as consultantToolSchema};
// Pure read/compute tools. No DB, contacts, user lookup, files or transport.
export function runConsultantTool(value: unknown) {
  const tool = tools.parse(value);
  if (
    (tool.name === "search-services" && hasSensitiveData(tool.query)) ||
    (tool.name === "consultation-draft" && hasSensitiveData(tool.summary))
  )
    throw Error("SENSITIVE_DATA");
  switch (tool.name) {
    case "search-services":
      return {
        kind: "sources",
        items: searchKnowledge(tool.query, tool.language),
      };
    case "demo-estimate":
      return calculateDemoEstimate(tool.input);
    case "recommend-service":
      return {
        kind: "recommendation",
        selection: tool.selection,
        next: selectionHref("/industries", tool.selection),
      };
    case "consultation-draft":
      return {
        kind: "draft",
        summary: tool.summary,
        selection: tool.selection,
        next: selectionHref("/contact", tool.selection),
        requiresUserReview: true,
        requiresConsent: true,
        sent: false,
      };
  }
}

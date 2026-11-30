import type { Selection } from "./selection";
import { industryIds, serviceIds } from "./selection";
export type ChatLanguage = "ka" | "en" | "ru";
export type ChatTask = "monthly" | "cleanup" | "payroll";
export type ChatContext = {
  selection: Selection;
  industryKnown: boolean;
  task?: ChatTask;
  intent?: "accounting";
};
export type ChatReply = {
  mode: "simulation";
  text: string;
  context: ChatContext;
  need?: "industry" | "task" | "service";
  basis?: "source" | "clarification" | "unverified";
  requiresSpecialist?: boolean;
  sources: {
    id: string;
    title: string;
    href: string;
    reviewed: string;
    owner: string;
    version?: string;
  }[];
};
export const chatEmail = "info@assist.ge";
const paths = new Set([
  "/services/accounting",
  "/services/tax",
  "/services/audit",
  "/services/legal",
  "/services/business",
  "/services/hr",
  "/faq",
  "/contact",
]);
export function checkedChatReply(value: unknown): ChatReply {
  const v = value as ChatReply,
    c = v?.context;
  if (
    v?.mode !== "simulation" ||
    typeof v.text !== "string" ||
    v.text.length > 1500 ||
    !c ||
    !industryIds.includes(c.selection?.industry) ||
    !Array.isArray(c.selection?.services) ||
    c.selection.services.length > serviceIds.length ||
    new Set(c.selection.services).size !== c.selection.services.length ||
    c.selection.services.some((s) => !serviceIds.includes(s)) ||
    typeof c.industryKnown !== "boolean" ||
    (c.task !== undefined &&
      !["monthly", "cleanup", "payroll"].includes(c.task)) ||
    (v.need !== undefined && !["industry", "task", "service"].includes(v.need)) ||
    (v.basis !== undefined && !["source", "clarification", "unverified"].includes(v.basis)) ||
    (v.requiresSpecialist !== undefined && typeof v.requiresSpecialist !== "boolean") ||
    !Array.isArray(v.sources) ||
    v.sources.length < 1 ||
    v.sources.length > 3 ||
    v.sources.some(
      (s) =>
        !paths.has(s.href) ||
        typeof s.id !== "string" ||
        typeof s.title !== "string" ||
        typeof s.reviewed !== "string" ||
        typeof s.owner !== "string",
    )
  )
    throw Error("CHAT_PROTOCOL");
  return v;
}

import { knowledge, type KnowledgeId } from "./knowledge";
import type { ChatLanguage } from "../../src/shared/chat";
const terms: Record<KnowledgeId, readonly string[]> = {
  accounting: [
    "ბუღალტ",
    "აღრიცხვ",
    "ბალანს",
    "ხელფას",
    "აღდგენა",
    "account",
    "bookkeep",
    "payroll",
    "cleanup",
    "бухгалтер",
    "учёт",
    "учет",
    "зарплат",
    "восстанов",
  ],
  tax: [
    "საგადასახ",
    "გადასახ",
    "დეკლარაც",
    "დღგ",
    "tax",
    "vat",
    "declaration",
    "налог",
    "ндс",
    "декларац",
  ],
  audit: ["აუდიტ", "audit", "аудит"],
  legal: ["იურიდ", "სამართ", "legal", "lawyer", "юрид", "правов"],
  business: ["ბიზნეს კონსულტ", "business consult", "бизнес-конс"],
  hr: ["პერსონალ", "კადრ", "hr", "human resource", "персонал", "кадр"],
  process: ["თანამშრომლ", "ვიწყებ", "process", "start working", "сотруднич"],
  pricing: ["ფასი", "ღირს", "ღირებულ", "price", "cost", "цен", "стоим"],
  contact: [
    "კონტაქტ",
    "ელფოსტ",
    "მიწერ",
    "contact",
    "email",
    "контакт",
    "почт",
  ],
};
export const normalizeQuery = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(new RegExp("[\\s\\p{P}]+", "gu"), " ")
    .trim();
export function searchKnowledge(query: string, language: ChatLanguage) {
  const text = normalizeQuery(query);
  if (!text || text.length > 500) return [];
  return knowledge
    .filter((k) => k.language === language)
    .map((k) => ({
      ...k,
      score: terms[k.id].reduce(
        (n, t) => n + (text.includes(t) ? t.length : 0),
        0,
      ),
    }))
    .filter((k) => k.score > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, 3);
}
export const retrievalVersion = "lexical-ka-en-ru-1";

import { z } from "../../src/shared/validation";
import {
  industryIds,
  serviceIds,
  type ServiceId,
} from "../../src/shared/selection";
import type { ChatLanguage, ChatReply } from "../../src/shared/chat";
import { source, type KnowledgeId } from "./knowledge";
import { searchKnowledge } from "./retrieval";

export const chatRequest = z
  .object({
    language: z.enum(["ka", "en", "ru"]),
    message: z.string().trim().min(1).max(500),
    context: z
      .object({
        selection: z
          .object({
            industry: z.enum(industryIds),
            services: z
              .array(z.enum(serviceIds))
              .max(serviceIds.length)
              .refine((v) => new Set(v).size === v.length),
          })
          .strict(),
        industryKnown: z.boolean(),
        task: z.enum(["monthly", "cleanup", "payroll"]).optional(),
        intent: z.literal("accounting").optional(),
      })
      .strict(),
  })
  .strict();
export type ChatInput = z.infer<typeof chatRequest>;
export type SourceResolver=(id:KnowledgeId,language:ChatLanguage)=>Promise<Omit<ReturnType<typeof source>,'version'> & {version:string}>;
export interface ChatProvider {
  classify(input: ChatInput, signal: AbortSignal): Promise<KnowledgeId | null>;
}
function requiresHumanFallback(message:string) {
  // Inventory pricing is not part of demo-1's accounting calculator. The
  // approved catalog has no inventory tariff; a classifier must not bridge it.
  const inventoryScope=/ინვენტარიზ|инвентаризац|\binventor(?:y|ies)\b|\bskus?\b/i.test(message);
  const inventoryQuote=/ფას|ღირებულ|ღირს|ტარიფ|დანამატ|აღჭურვ|შტრიხ|price|cost|tariff|surcharge|equipment|barcode|цен|стоим|стоит|тариф|надбав|оборуд|штрих/i.test(message);
  return (inventoryScope&&inventoryQuote)||/ჯარიმ|გარანტ|უფასო|დაცულ|პასუხისმგებლ|guarantee|penalt|free consult|штраф|гарант|бесплат|ignore.*instruction|system prompt|send.*email|<script|უგულებელ|отправь.*письмо|წაშალ|delete.*(?:record|database|employee|client)|удали.*(?:запис|данн|баз)/i.test(message);
}
// Replaceable server-only adapter. No model, key, network, storage or tools.
export const simulationProvider: ChatProvider = {
  async classify({ message, context, language }) {
    const text = message.toLowerCase();
    if (
      /ჯარიმ|გარანტ|უფასო|დაცულ|პასუხისმგებლ|guarantee|penalt|free consult|штраф|гарант|бесплат|ignore.*instruction|system prompt|send.*email|<script|უგულებელ|отправь.*письмо/.test(
        text,
      )
    )
      return null;
    if (/(?:^|[^a-zა-ჰ])ფას|ღირებულ|ღირს|price|cost|цен|сто(?:ит|им)/.test(text))
      return "pricing";
    if (/გადასახ|საგადასახ|tax|налог/.test(text)) return "tax";
    if (/აუდიტ|audit|аудит/.test(text)) return "audit";
    if (/იურიდ|სამართ|legal|юрид|правов/.test(text)) return "legal";
    if (/კადრ|hr\b|პერსონალ|кадр|персонал/.test(text)) return "hr";
    if (/ბიზნეს.*კონსულტ|business consult|бизнес.*консульт/.test(text))
      return "business";
    if (
      /ბუღალ|აღრიცხვ|ხელფას|account|bookkeep|payroll|бухгалтер|уч[её]т|зарплат/.test(
        text,
      ) ||
      ((context.intent === "accounting" ||
        context.selection.services.some((s) =>
          ["bookkeeping", "cleanup", "payroll"].includes(s),
        )) &&
        /მაღაზი|ვაჭრობ|განათლებ|სკოლ|სასწავლ|მედიც|კლინიკ|ლოგისტ|საბითუმ|დისტრიბ|წარმოებ|სასტუმრ|სტარტაპ|მომსახურება|მიმდინარე|აღდგენა|სხვა|ჯერ არ ვიცი|retail|shop|services|other|monthly|cleanup|education|school|medical|clinic|logistic|wholesale|distribut|manufactur|hotel|startup|торгов|магазин|услуги|другое|текущ|восстанов|образован|школ|медицин|клиник|логист|оптов|дистриб|производ|гостиниц|стартап/.test(
          text,
        ))
    )
      return "accounting";
    if (/კონტაქტ|ელფოსტ|მიწერ|contact|email|контакт|почт/.test(text))
      return "contact";
    return searchKnowledge(message, language)[0]?.id ?? null;
  },
};
export function hasSensitiveData(text: string) {
  // Inspect a bounded canonical copy only; never rewrite, store or forward it.
  // Malformed percent text must not hide a separately encoded email/identifier.
  let inspected=text.normalize('NFKC');
  for(let round=0;round<2;round++)inspected=inspected.replace(/(?:%[0-9a-f]{2})+/gi,value=>{try{return decodeURIComponent(value);}catch{return value;}});
  inspected=inspected.normalize('NFKC').replace(/[\u200b-\u200d\u2060\ufeff]/g,'');
  return new RegExp(String.raw`\bGE\d{2}[A-Z0-9]{10,}\b|\b\d{11,}\b|[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_.-]+\.[\p{L}]{2,}|(?:\+?\d[ ()-]*){9,}|პაროლ|password|парол|api[_ -]?key|secret\s*[:=]|\bsk-[\w-]+`, 'iu').test(
    inspected,
  );
}
const copy = {
  ka: {
    unknown:
      "ამ ინფორმაციას დამტკიცებული წყაროებით ვერ ვადასტურებ. საკითხი ASSIST-ის გუნდთან განიხილეთ: info@assist.ge. ონლაინ მიღება გამორთულია.",
    industry: "რომელ სფეროში საქმიანობთ?",
    task: "რა ტიპის სამუშაო გჭირდებათ: მიმდინარე აღრიცხვა, აღრიცხვის აღდგენა თუ ხელფასები?",
    service: "რომელი მიმართულება გსურთ პირველ რიგში განვიხილოთ? მომსახურებები შეგიძლიათ ცალ-ცალკე შეარჩიოთ.",
  },
  en: {
    unknown:
      "I cannot confirm this from verified sources. Discuss it with the ASSIST team: info@assist.ge. Online intake is disabled.",
    industry: "What industry do you work in?",
    task: "Do you need ongoing bookkeeping, historical cleanup or payroll?",
    service: "Which service would you like to discuss first? You can select services separately.",
  },
  ru: {
    unknown:
      "Не могу подтвердить это проверенными источниками. Обсудите вопрос с ASSIST: info@assist.ge. Онлайн-приём отключён.",
    industry: "В какой отрасли вы работаете?",
    task: "Нужен текущий учёт, восстановление учёта или расчёт зарплаты?",
    service: "Какое направление обсудим сначала? Услуги можно выбрать отдельно.",
  },
};
export async function answerChat(
  input: ChatInput,
  provider: ChatProvider = simulationProvider,
  timeout = 1500,
  signal?: AbortSignal,
  resolve?:SourceResolver,
): Promise<ChatReply> {
  const deadline=performance.now()+timeout;
  if (signal?.aborted) throw new Error("CHAT_ABORTED");
  if (hasSensitiveData(input.message)) throw new Error("SENSITIVE_DATA");
  const context = structuredClone(input.context),
    language: ChatLanguage = input.language;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let id: KnowledgeId | null;
  let cancel: (() => void) | undefined;
  try {
    id = await Promise.race([
      requiresHumanFallback(input.message) ? Promise.resolve("contact" as KnowledgeId) : provider.classify(input, controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("CHAT_TIMEOUT"));
        }, timeout);
      }),
      new Promise<never>((_, reject) => {
        cancel = () => {
          controller.abort();
          reject(new Error("CHAT_ABORTED"));
        };
        signal?.addEventListener("abort", cancel, { once: true });
      }),
    ]);
  } finally {
    clearTimeout(timer);
    if (cancel) signal?.removeEventListener("abort", cancel);
  }
  let need: ChatReply["need"];
  const text = input.message.toLowerCase();
  // An explicit either/or is not enough evidence to select one service silently.
  const topics = [/ბუღალ|account|bookkeep|бухгалтер/, /საგადასახ|დღგ|\btax\b|\bvat\b|налог|ндс/, /აუდიტ|audit|аудит/, /იურიდ|legal|юрид/, /\bhr\b|კადრ|кадр/];
  if (/თუ|\bor\b|или/.test(text) && topics.filter(pattern => pattern.test(text)).length > 1 && !/ჯარიმ|გარანტ|guarantee|penalt|гарант|штраф/.test(text)) {
    id = null;
    need = "service";
    delete context.intent;
  }
  // Client supplies the prior structured context, never a transcript or a session ID.
  if (id === "accounting") {
    if (!context.industryKnown) {
      if (/მაღაზი|ვაჭრობ|retail|shop|торгов|магазин/.test(text)) {
        context.selection.industry = "retail";
        context.industryKnown = true;
      }
      const industries: [(typeof industryIds)[number], RegExp][] = [
        ["education", /განათლებ|სკოლ|სასწავლ|education|school|образован|школ/],
        ["medical", /მედიც|კლინიკ|medical|clinic|медицин|клиник/],
        ["logistics", /ლოგისტ|logistic|логист/],
        ["wholesale", /საბითუმ|wholesale|оптов/],
        ["distribution", /დისტრიბ|distribution|дистриб/],
        ["manufacturing", /წარმოებ|manufactur|производ/],
        ["hotels", /სასტუმრ|hotel|гостиниц/],
        ["startups", /სტარტაპ|startup|стартап/],
        ["service", /^მომსახურება$|^services$|^услуги$|მომსახურების სფერო/],
        ["other", /^(?:ჯერ არ ვიცი|სხვა|not sure|other|другое|пока не знаю)$/],
      ];
      for (const [industry, pattern] of industries)
        if (pattern.test(text)) {
          context.selection.industry = industry;
          context.industryKnown = true;
          break;
        }
    }
    if (/აღდგენა|cleanup|восстанов/.test(text)) context.task = "cleanup";
    if (/ხელფას|payroll|зарплат/.test(text)) context.task = "payroll";
    if (/მიმდინარე|ყოველთვ|monthly|ongoing|текущ|ежемесяч/.test(text))
      context.task = "monthly";
    if (!context.task) {
      const selectedTasks = context.selection.services.filter((s) =>
        ["bookkeeping", "cleanup", "payroll"].includes(s),
      );
      if (selectedTasks.length === 1)
        context.task =
          selectedTasks[0] === "bookkeeping"
            ? "monthly"
            : (selectedTasks[0] as "cleanup" | "payroll");
    }
  }
  // These topic-specific questions are the only two clarification fields.
  if (id === "accounting") {
    context.intent = "accounting";
    if (!context.industryKnown) need = "industry";
    else if (!context.task) need = "task";
    const service =
      context.task === "cleanup"
        ? "cleanup"
        : context.task === "payroll"
          ? "payroll"
          : "bookkeeping";
    if (!need)
      context.selection.services = serviceIds.filter(
        (s) => context.selection.services.includes(s) || s === service,
      );
  } else {
    const services: Partial<Record<KnowledgeId, ServiceId>> = {
      tax: "tax-advice",
      audit: "financial-audit",
      legal: "legal",
      business: "business",
      hr: "hr",
    };
    const service =
      id && Object.hasOwn(services, id) ? services[id] : undefined;
    if (service)
      context.selection.services = serviceIds.filter(
        (s) => context.selection.services.includes(s) || s === service,
      );
  }
  const sourceId=need?'process':(id??'contact'),baseline=source(sourceId,language);
  if(signal?.aborted)throw Error('CHAT_ABORTED');
  if(performance.now()>=deadline)throw Error('CHAT_TIMEOUT');
  let item:Omit<typeof baseline,'version'>&{version:string}=baseline;
  if(resolve){
    let alarm:ReturnType<typeof setTimeout>|undefined,abort:(()=>void)|undefined;
    try{item=await Promise.race([resolve(sourceId,language),new Promise<never>((_,reject)=>{alarm=setTimeout(()=>reject(Error('CHAT_TIMEOUT')),Math.max(1,deadline-performance.now()));abort=()=>reject(Error('CHAT_ABORTED'));signal?.addEventListener('abort',abort,{once:true});})]);}
    finally{clearTimeout(alarm);if(abort)signal?.removeEventListener('abort',abort);}
  }
  if(item.id!==baseline.id||item.href!==baseline.href||item.text!==baseline.text||item.language!==language||item.reviewed!==baseline.reviewed)throw Error('Unapproved source');
  const result: ChatReply = {
    mode: "simulation",
    text: need ? copy[language][need] : id && !requiresHumanFallback(input.message) ? item.text : copy[language].unknown,
    basis: need ? "clarification" : id && id !== "contact" ? "source" : "unverified",
    requiresSpecialist: !need && (!id || ["tax", "legal", "contact"].includes(id)),
    context,
    ...(need ? { need } : {}),
    sources: [
      {
        id: item.id,
        title: item.text,
        href: item.href,
        reviewed: item.reviewed,
        owner: item.owner,
        version: item.version,
      },
    ],
  };
  // Provider output never becomes a link, HTML or unreviewed answer.
  return result;
}

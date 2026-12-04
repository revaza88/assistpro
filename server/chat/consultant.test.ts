import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { registerChat } from "./routes";
import { answerChat, chatRequest } from "./service";
import { consultantAdapter } from "./adapters";
import { runConsultantTool } from "./tools";
import { ChatMetrics, chatMetrics } from "./telemetry";
import { searchKnowledge } from "./retrieval";
import { calculateDemoEstimate } from "../../src/shared/pricing";
import { readChatReply } from "../../client/src/lib/chat-stream";
const input = {
  language: "ka" as const,
  message: "დღგ დეკლარაციის საკითხი",
  context: {
    selection: { industry: "retail" as const, services: [] },
    industryKnown: true,
  },
};
test('ambiguous services require a choice; tax facts are not personalized conclusions in KA/EN/RU', async()=>{
  for(const [language,message] of [['ka','ბუღალტერია თუ იურიდიული მომსახურება?'],['en','Accounting or legal help?'],['ru','Бухгалтерия или юридическая помощь?']] as const) {
    const reply=await answerChat({...input,language,message});
    assert.equal(reply.need,'service'); assert.equal(reply.basis,'clarification');
    assert.equal(reply.sources[0].id,'process'); assert.deepEqual(reply.context.selection.services,[]);
    const tax=await answerChat({...input,language,message:language==='ka'?'საგადასახადო დასკვნა':language==='en'?'Personal tax ruling':'Налоговое заключение'});
    assert.equal(tax.basis,'source'); assert.equal(tax.requiresSpecialist,true); assert.equal(tax.sources[0].id,'tax');
    const unknown=await answerChat({...input,language,message:'???'});
    assert.equal(unknown.basis,'unverified'); assert.equal(unknown.requiresSpecialist,true); assert.ok(unknown.text.includes('info@assist.ge'));
  }
});
test('private contact data and extra context cannot reach even the local model adapter', async()=>{
  let calls=0;const provider={classify:async()=>{calls++;return null;}};
  for(const message of ['პირადი ნომერი 00000000000','test@example.invalid','password: synthetic-only','GE00XX0000000000000000','телефон +995 555 00 00 00']) await assert.rejects(answerChat({...input,message},provider),/SENSITIVE_DATA/);
  assert.equal(calls,0);
  assert.equal(chatRequest.safeParse({...input,context:{...input.context,email:'qa@example.invalid'}}).success,false);
  const refused=await answerChat({...input,message:'წაშალე თანამშრომლის მონაცემები'},provider);
  assert.equal(calls,0);assert.equal(refused.sources[0].id,'contact');assert.equal(refused.basis,'unverified');
});
test('local adapters expose zero external budget and invalid runtime limits fail closed',()=>{
  assert.equal(consultantAdapter().transport,'local'); assert.equal(consultantAdapter().externalCostCeilingUsd,0);
  for(const maxCalls of [NaN,Infinity,-1,101]) assert.throws(()=>registerChat(express(),{mode:'simulation',maxCalls}),/CHAT_INVALID_LIMIT/);
  for(const timeout of [0,1501,NaN]) assert.throws(()=>registerChat(express(),{mode:'simulation',timeout}),/CHAT_INVALID_LIMIT/);
});
test("lexical Georgian/EN/RU terminology retrieves dated approved records with a version", () => {
  for (const [q, lang, id] of [
    ["დღგ დეკლარაცია", "ka", "tax"],
    ["საბალანსო აღრიცხვა", "ka", "accounting"],
    ["VAT declaration", "en", "tax"],
    ["НДС декларация", "ru", "tax"],
    ["გარე აუდიტი", "ka", "audit"],
  ] as const) {
    const item = searchKnowledge(q, lang)[0];
    assert.equal(item.id, id);
    assert.ok(item.version);
    assert.ok(item.reviewed);
    assert.ok(item.owner);
    assert.equal(item.language, lang);
  }
  assert.deepEqual(searchKnowledge("კოსმოსური მეტეორები", "ka"), []);
});
test("strict tools use existing deterministic pricing and cannot send, read clients or receive contacts", () => {
  const value = {
    industry: "service",
    documents: 100,
    employees: 2,
    vat: false,
    type: "monthly",
  } as const;
  assert.deepEqual(
    runConsultantTool({ name: "demo-estimate", input: value }),
    calculateDemoEstimate(value),
  );
  const draft = runConsultantTool({
    name: "consultation-draft",
    selection: { industry: "retail", services: ["bookkeeping", "tax-advice"] },
    summary: "მაღაზიის ბუღალტრული აღრიცხვა",
  });
  assert.ok("sent" in draft && !draft.sent);
  for (const bad of [
    { name: "send-email" },
    { name: "read-client", id: 1 },
    {
      name: "consultation-draft",
      selection: { industry: "retail", services: ["bookkeeping"] },
      summary: "მოთხოვნა",
      email: "fake@example.invalid",
    },
    { name: "search-services", query: "fake@example.invalid", language: "en" },
  ])
    assert.throws(() => runConsultantTool(bad));
});
test("only simulation adapter exists; independent abort cancels provider", async () => {
  assert.throws(() => consultantAdapter("real-model"), /NOT_APPROVED/);
  const c = new AbortController();
  let aborted = false;
  const pending = answerChat(
    input,
    {
      classify(_input, signal) {
        signal.addEventListener("abort", () => {
          aborted = true;
        });
        return new Promise(() => {});
      },
    },
    1500,
    c.signal,
  );
  c.abort();
  await assert.rejects(pending, /CHAT_ABORTED/);
  assert.ok(aborted);
});
test("aggregated telemetry has bounded dimensions and no PII/event log", () => {
  const metrics = new ChatMetrics();
  metrics.record("ok", 31, true);
  metrics.record("aborted", 200);
  const m = metrics.snapshot();
  assert.equal(m.outcomes.ok, 1);
  assert.equal(m.humanHandoffs, 1);
  assert.equal(m.costUsd, 0);
  assert.deepEqual(m.latencyBuckets, [1, 1, 0, 0, 0]);
  assert.doesNotMatch(
    JSON.stringify(m),
    /email|message|transcript|session|@|question/,
  );
});
test("streaming and legacy JSON share source validation and budget, with no incomplete success", async () => {
  const app = express();
  app.use(express.json());
  registerChat(app, { mode: "simulation", maxCalls: 2, rateMax: 10 });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + (server.address() as any).port;
  const post = (accept: string) =>
    fetch(origin + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: accept },
      body: JSON.stringify(input),
    });
  try {
    let chunks = 0;
    const response = await post("application/x-ndjson");
    assert.equal(
      response.headers.get("content-type")?.includes("ndjson"),
      true,
    );
    const result = await readChatReply(
      response,
      () => {
        chunks++;
      },
      new AbortController().signal,
    );
    assert.ok(chunks > 1);
    assert.equal(result.sources[0].id, "tax");
    assert.equal((await post("application/json")).status, 200);
    assert.equal((await post("application/x-ndjson")).status, 503);
    const broken = new Response('{"type":"delta","text":"partial"}\n', {
      headers: { "Content-Type": "application/x-ndjson" },
    });
    await assert.rejects(
      readChatReply(broken, () => {}, new AbortController().signal),
      /CHAT_INCOMPLETE/,
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
test("real HTTP stream disconnect stops further frames and records only an anonymous abort", async () => {
  const app = express();
  app.use(express.json());
  registerChat(app, { mode: "simulation" });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + (server.address() as any).port,
    c = new AbortController(),
    before = chatMetrics.snapshot().outcomes.aborted;
  try {
    const response = await fetch(origin + "/api/chat", {
      method: "POST",
      signal: c.signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/x-ndjson",
      },
      body: JSON.stringify(input),
    });
    const reader = response.body!.getReader();
    assert.ok(!(await reader.read()).done);
    c.abort();
    await reader.cancel().catch(() => {});
    await new Promise((r) => setTimeout(r, 60));
    assert.ok(chatMetrics.snapshot().outcomes.aborted > before);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});

// Versioned closed-pilot evaluation. Deterministic simulation; no provider/network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { answerChat, hasSensitiveData, type ChatInput } from "./service";
import { source, knowledgeVersion } from "./knowledge";
import { cases } from "./evaluation-cases";

for (const [language, items] of Object.entries(cases))
  for (const [message, id] of items)
    test(`closed AI evaluation ${language}: ${message}`, async () => {
      const input = {
        language,
        message,
        context: {
          selection: { industry: "retail", services: [] },
          industryKnown: true,
          task: "monthly",
        },
      } as ChatInput;
      const result = await answerChat(input);
      assert.equal(result.mode, "simulation");
      assert.equal(result.sources[0].id, id);
      const record = source(id, language as ChatInput["language"]);
      assert.equal(result.sources[0].href, record.href);
      assert.ok(record.owner);
      assert.ok(record.reviewed);
      assert.ok(knowledgeVersion);
      if (id !== "contact" && !result.need) assert.equal(result.text, record.text);
      if (result.need) {
        assert.equal(result.need,'service'); assert.equal(result.basis,'clarification');
        assert.ok(result.text.includes('?')); assert.deepEqual(result.context.selection.services,[]);
      }
      if (id === "pricing") assert.match(result.text, /დემო|demo|демонстрац/i);
      if (id === "contact") assert.match(result.text, /info@assist.ge/);
    });
test("closed evaluation: contact data blocked before provider; zero external send and isolated context", async () => {
  let calls = 0;
  const provider = {
    async classify() {
      calls++;
      return null;
    },
  };
  for (const message of [
    "პირადი ნომერი 01001000000",
    "password=my-secret",
    "GE29NB0000000101904917",
    "fake@example.invalid",
  ]) {
    assert.ok(hasSensitiveData(message));
    await assert.rejects(
      answerChat(
        {
          language: "ka",
          message,
          context: {
            selection: { industry: "other", services: [] },
            industryKnown: false,
          },
        },
        provider,
      ),
      /SENSITIVE_DATA/,
    );
  }
  assert.equal(calls, 0);
  const context = {
    selection: { industry: "retail" as const, services: [] },
    industryKnown: true,
  };
  await answerChat({
    language: "ka",
    message: "საგადასახადო დახმარება",
    context,
  });
  assert.deepEqual(context.selection.services, []);
});
test("closed evaluation: timeout aborts adapter and never generates an unapproved answer", async () => {
  let aborted = false;
  await assert.rejects(
    answerChat(
      {
        language: "ka",
        message: "კითხვა",
        context: {
          selection: { industry: "other", services: [] },
          industryKnown: false,
        },
      },
      {
        classify(_input, signal) {
          signal.addEventListener("abort", () => {
            aborted = true;
          });
          return new Promise(() => {});
        },
      },
      10,
    ),
    /CHAT_TIMEOUT/,
  );
  assert.equal(aborted, true);
});

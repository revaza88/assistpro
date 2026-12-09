import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import { setTimeout as delay } from "node:timers/promises";
import { answerChat, chatRequest, type ChatProvider,type SourceResolver } from "./service";
import { knowledgeVersion } from "./knowledge";
import { consultantAdapter } from "./adapters";
import { chatMetrics, type Outcome } from "./telemetry";
export function registerChat(
  app: Express,
  options: {
    mode?: string;
    provider?: ChatProvider;
    maxCalls?: number;
    rateMax?: number;
    timeout?: number;
    resolve?:SourceResolver;
    available?:()=>Promise<boolean>;
  } = {},
) {
  const mode = options.mode ?? process.env.CHAT_MODE ?? "disabled",
    enabled = mode === "simulation";
  let calls = 0;
  const cap = options.maxCalls ?? 100;
  const rateMax=options.rateMax ?? 12, timeout=options.timeout ?? 1500;
  // Fail closed on invalid injected pilot configuration; NaN must never make a
  // call cap silently unlimited. No real-model transport or money budget exists.
  for(const [value,min,max] of [[cap,0,100],[rateMax,1,100],[timeout,1,1500]]) {
    if(!Number.isInteger(value) || value<min || value>max) throw Error('CHAT_INVALID_LIMIT');
  }
  app.get("/api/chat/config", async(_req, res) => {
    let active=enabled;
    try{if(active&&options.available)active=await options.available();}catch{active=false;}
    res
      .set("Cache-Control", "no-store")
      .json({
        enabled:active,
        mode: active ? "simulation" : "disabled",
        knowledgeVersion,
        testIntakeEnabled: app.locals.testIntakeEnabled === true,
      });
  });
  const limiter = rateLimit({
    windowMs: 60_000,
    max: rateMax,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      chatMetrics.record("rate", 0);
      res
        .status(429)
        .json({ code: "CHAT_RATE_LIMIT", email: "info@assist.ge" });
    },
  });
  app.post(
    "/api/chat",
    limiter,
    express.json({ limit: "4kb" }),
    async (req, res) => {
      const started = performance.now(),
        controller = new AbortController();
      res.set("Cache-Control", "no-store");
      let outcome: Outcome = "unavailable",
        handoff = false;
      const disconnected = () => {
        if (!res.writableEnded) controller.abort();
      };
      res.on("close", disconnected);
      try {
        if (!enabled) {
          outcome = "disabled";
          res
            .status(503)
            .json({ code: "CHAT_DISABLED", email: "info@assist.ge" });
          return;
        }
        const input = chatRequest.safeParse(req.body);
        if (!input.success) {
          outcome = "invalid";
          res.status(400).json({ code: "CHAT_INVALID_INPUT" });
          return;
        }
        if (calls >= cap) {
          outcome = "budget";
          res
            .status(503)
            .json({ code: "CHAT_BUDGET_LIMIT", email: "info@assist.ge" });
          return;
        }
        calls++;
        const reply = await answerChat(
          input.data,
          options.provider ?? consultantAdapter(),
          timeout,
          controller.signal,
          options.resolve,
        );
        handoff = reply.requiresSpecialist === true || reply.sources.some((s) => s.id === "contact");
        if (req.get("accept")?.includes("application/x-ndjson")) {
          res.set({
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "X-Accel-Buffering": "no",
            "Content-Encoding": "identity",
          });
          res.flushHeaders();
          const chars = Array.from(reply.text);
          for (let i = 0; i < chars.length; i += 32) {
            if (controller.signal.aborted) throw Error("CHAT_ABORTED");
            res.write(
              JSON.stringify({
                type: "delta",
                text: chars.slice(i, i + 32).join(""),
              }) + "\n",
            );
            await delay(20, undefined, { signal: controller.signal });
          }
          res.end(JSON.stringify({ type: "complete", reply }) + "\n");
        } else res.json(reply);
        outcome = "ok";
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const aborted = controller.signal.aborted || message === "CHAT_ABORTED";
        const code = aborted
          ? "CHAT_ABORTED"
          : ["SENSITIVE_DATA", "CHAT_TIMEOUT"].includes(message)
            ? message
            : "CHAT_UNAVAILABLE";
        outcome = aborted
          ? "aborted"
          : code === "SENSITIVE_DATA"
            ? "sensitive"
            : code === "CHAT_TIMEOUT"
              ? "timeout"
              : "unavailable";
        if (!res.headersSent && !aborted)
          res
            .status(code === "SENSITIVE_DATA" ? 400 : 503)
            .json({ code, email: "info@assist.ge" });
        else if (!res.writableEnded) res.end();
      } finally {
        res.off("close", disconnected);
        chatMetrics.record(outcome, performance.now() - started, handoff);
      }
    },
  );
}

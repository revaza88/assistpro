import type { Express, Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { readFileSync } from "node:fs";
import { z } from "../../src/shared/validation";
import { PostgresStorage } from "../postgres-storage";
import type { SubmissionStorage } from "../submission-storage";
import { staffPilotConfig } from "./config";
import { demoGuide } from "./demo";
import { chatMetrics } from "../chat/telemetry";
import { StaffAuth, csrf, equal, nonce, type StaffUser } from "./auth";
import { StaffWork, StaffFault } from "./service";
import {
  page,
  loginForm,
  queueView,
  detailView,
  styles,
  statuses,
} from "./view";

const sessionCookie = "assist_staff_pilot",
  challengeCookie = "assist_staff_challenge";
function cookie(req: Request, name: string) {
  const parts = (req.get("cookie") ?? "")
    .split(";")
    .map((v) => v.trim())
    .filter((v) => v.startsWith(name + "="));
  return parts.length === 1 ? parts[0].slice(name.length + 1) : undefined;
}
const idSchema = z.coerce.number().int().min(1).max(2147483647);
export function registerStaffPilot(app: Express, storage: SubmissionStorage) {
  const settings = staffPilotConfig();
  if (!settings) return;
  if (!(storage instanceof PostgresStorage))
    throw Error("Staff panel requires PostgreSQL");
  app.locals.testIntakeEnabled = true; // same existing review/form, isolated loopback only
  const auth = new StaffAuth(storage.pool),
    work = new StaffWork(storage.pool);
  const manifest = JSON.parse(readFileSync("dist/release.json", "utf8"));
  const css = manifest.assets.find((a: { path: string }) =>
    /^\/assets\/index-[A-Za-z0-9_-]+\.css$/.test(a.path),
  )?.path;
  if (!css) throw Error("Build staff preview before starting");
  const options = {
    httpOnly: true,
    sameSite: "strict" as const,
    path: "/staff",
    secure: false,
  }; // numeric loopback HTTP ONLY
  app.use("/staff", (req, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex,nofollow",
      // Keep native same-origin form Origin usable; send no referrer externally.
      "Referrer-Policy": "same-origin",
    });
    if (
      !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress ?? "",
      ) ||
      req.get("host") !== new URL(settings.origin).host ||
      req.get("forwarded") ||
      req.get("x-forwarded-for") ||
      req.get("x-forwarded-host")
    ) {
      res.sendStatus(403);
      return;
    }
    if (
      req.method !== "GET" &&
      req.method !== "HEAD" &&
      (req.get("origin") !== settings.origin ||
        (req.get("sec-fetch-site") &&
          req.get("sec-fetch-site") !== "same-origin"))
    ) {
      res.sendStatus(403);
      return;
    }
    next();
  });
  const wrap =
    (handler: (req: Request, res: Response) => Promise<unknown>) =>
    (req: Request, res: Response, next: NextFunction) => {
      void handler(req, res).catch(next);
    };
  function showLogin(res: Response, error = false) {
    const challenge = nonce();
    res.cookie(challengeCookie, challenge, {
      ...options,
      maxAge: 10 * 60 * 1000,
    });
    res
      .status(error ? 401 : 200)
      .type("html")
      .send(
        page(
          "შესვლა",
          loginForm(csrf(settings!.secret, "login", challenge), error),
          css,
        ),
      );
  }
  async function identity(
    req: Request,
    res: Response,
  ): Promise<{ user: StaffUser; token: string } | null> {
    const token = cookie(req, sessionCookie),
      user = await auth.resolve(token);
    if (!user || !token) {
      res.clearCookie(sessionCookie, options);
      res.redirect(303, "/staff/login");
      return null;
    }
    return { user, token };
  }
  const stateToken = (req: Request, token: string) =>
    typeof req.body?._csrf === "string" &&
    equal(csrf(settings.secret, "session", token), req.body._csrf);
  app.get("/staff/styles.css", (_req, res) => res.type("css").send(styles));
  app.get("/staff/login", (_req, res) => showLogin(res));
  app.post(
    "/staff/login",
    rateLimit({
      windowMs: 15 * 60_000,
      max: 10,
      standardHeaders: true,
      legacyHeaders: false,
      message: "შესვლის მცდელობები ამოიწურა. სცადეთ მოგვიანებით.",
    }),
    wrap(async (req, res) => {
      const data = z
          .object({
            email: z.string().email().max(254),
            password: z.string().min(1).max(128),
            _csrf: z.string().max(100),
          })
          .strict()
          .safeParse(req.body),
        challenge = cookie(req, challengeCookie);
      if (
        !data.success ||
        !challenge ||
        !/^[A-Za-z0-9_-]{43}$/.test(challenge) ||
        !equal(csrf(settings.secret, "login", challenge), data.data._csrf)
      ) {
        res.sendStatus(403);
        return;
      }
      const logged = await auth.login(
        data.data.email,
        data.data.password,
        cookie(req, sessionCookie),
      );
      if (!logged) {
        showLogin(res, true);
        return;
      }
      res.clearCookie(challengeCookie, options);
      res.cookie(sessionCookie, logged.token, {
        ...options,
        maxAge: 30 * 60 * 1000,
      });
      res.redirect(303, "/staff/requests");
    }),
  );
  app.post(
    "/staff/logout",
    wrap(async (req, res) => {
      const who = await identity(req, res);
      if (!who) return;
      if (!stateToken(req, who.token)) {
        res.sendStatus(403);
        return;
      }
      await auth.logout(who.token);
      res.clearCookie(sessionCookie, options);
      res.redirect(303, "/staff/login");
    }),
  );
  app.get("/staff", (_req, res) => res.redirect(303, "/staff/requests"));
  app.get(
    "/staff/chat-metrics",
    wrap(async (req, res) => {
      const who = await identity(req, res);
      if (!who) return;
      if (who.user.role !== "supervisor") {
        res.sendStatus(403);
        return;
      }
      const m = chatMetrics.snapshot();
      res.type("html").send(
        page(
          "AI — სატესტო აგრეგატები",
          `<p>მხოლოდ ამ პროცესის აგრეგატები; პირადი ტექსტი და მიმოწერა არ ინახება.</p><dl><dt>მოდელი</dt><dd>${m.model} / ${m.version}</dd><dt>რეალური გამოძახება / ხარჯი</dt><dd>0 / USD 0</dd><dt>ადამიანთან გადამისამართება</dt><dd>${m.humanHandoffs}</dd>${Object.entries(
            m.outcomes,
          )
            .map(([key, count]) => `<dt>${key}</dt><dd>${count}</dd>`)
            .join(
              "",
            )}</dl><p>Latency buckets ≤50/250/1000/2000/&gt;2000ms: ${m.latencyBuckets.join(" / ")}</p><a href="/staff/requests">სამუშაო რიგი</a>`,
          css,
          who.user,
          csrf(settings.secret, "session", who.token),
        ),
      );
    }),
  );
  app.get(
    "/staff/demo",
    wrap(async (req, res) => {
      const who = await identity(req, res);
      if (!who) return;
      const id = idSchema.safeParse(req.query.id);
      if (!id.success) {
        res.sendStatus(400);
        return;
      }
      res
        .type("html")
        .send(
          page(
            "სატესტო სავარჯიშო",
            demoGuide(who.user.role, id.data),
            css,
            who.user,
            csrf(settings.secret, "session", who.token),
          ),
        );
    }),
  );
  app.get(
    "/staff/requests",
    wrap(async (req, res) => {
      const who = await identity(req, res);
      if (!who) return;
      const filters = z
        .object({
          id: z.union([z.literal(""), idSchema]).optional(),
          status: z
            .enum(["", "new", "accepted", "processing", "done"])
            .optional(),
          before: idSchema.optional(),
        })
        .strict()
        .safeParse(req.query);
      if (!filters.success) {
        res
          .status(400)
          .type("html")
          .send(
            page(
              "ძიება",
              '<p role="alert">შეამოწმეთ ნომერი და სტატუსი.</p><a href="/staff/requests">უკან</a>',
              css,
              who.user,
              csrf(settings.secret, "session", who.token),
            ),
          );
        return;
      }
      const f = filters.data,
        rows = await work.list(who.user, {
          id: f.id || undefined,
          status: f.status || undefined,
          before: f.before,
        });
      res
        .type("html")
        .send(
          page(
            "განაცხადები",
            queueView(rows, { id: f.id ? String(f.id) : "", status: f.status }),
            css,
            who.user,
            csrf(settings.secret, "session", who.token),
          ),
        );
    }),
  );
  app.get(
    "/staff/requests/:id",
    wrap(async (req, res) => {
      const who = await identity(req, res);
      if (!who) return;
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) {
        res.sendStatus(400);
        return;
      }
      const data = await work.detail(who.user, id.data);
      res
        .type("html")
        .send(
          page(
            `განაცხადი #${id.data}`,
            detailView(
              data,
              who.user,
              csrf(settings.secret, "session", who.token),
            ),
            css,
            who.user,
            csrf(settings.secret, "session", who.token),
          ),
        );
    }),
  );
  app.post(
    "/staff/requests/:id/action",
    wrap(async (req, res) => {
      const who = await identity(req, res);
      if (!who) return;
      if (!stateToken(req, who.token)) {
        res.sendStatus(403);
        return;
      }
      const id = idSchema.safeParse(req.params.id),
        data = z
          .object({
            _csrf: z.string(),
            action: z.enum(["assign", "accept", "process", "complete"]),
            version: z.coerce.number().int().positive(),
            assignee: z.string().uuid().optional(),
          })
          .strict()
          .safeParse(req.body);
      if (!id.success || !data.success) {
        res.sendStatus(400);
        return;
      }
      try {
        await work.act(
          who.user,
          id.data,
          data.data.action,
          data.data.version,
          data.data.assignee,
        );
        res.redirect(303, "/staff/requests/" + id.data);
      } catch (error) {
        if (error instanceof StaffFault && error.status === 409) {
          const current = await work.detail(who.user, id.data);
          res
            .status(409)
            .type("html")
            .send(
              page(
                `განაცხადი #${id.data}`,
                detailView(
                  current,
                  who.user,
                  csrf(settings.secret, "session", who.token),
                  error.message,
                ),
                css,
                who.user,
                csrf(settings.secret, "session", who.token),
              ),
            );
          return;
        }
        throw error;
      }
    }),
  );
  app.use(
    "/staff",
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const status = error instanceof StaffFault ? error.status : 503;
      res
        .status(status)
        .type("html")
        .send(
          page(
            "მოქმედება ვერ შესრულდა",
            `<p role="alert">${status === 404 ? "განაცხადი ვერ მოიძებნა" : status === 403 ? "წვდომა შეზღუდულია" : "სცადეთ ხელახლა. მონაცემები ავტომატურად არ იცვლება."}</p><a href="/staff/requests">რიგში დაბრუნება</a>`,
            css,
          ),
        );
    },
  );
}

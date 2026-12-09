// Disposable local DB + ordinary synthetic browser identities. No live infrastructure.
import assert from "node:assert/strict";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { encryptedFixtureRoundTrip } from './lib/encrypted-fixture.mjs';
import { migratePostgresTest } from "./migrate-postgres-test.ts";
import { seedSyntheticStaff, grantStaffTest } from "./seed-staff-test.ts";
import {operationalChecks} from './operational-checks.mjs';
import {clientJourneyChecks} from './client-journey-checks.mjs';
import {integrationChecks} from './integration-checks.mjs';
import { interactiveDemo } from "./staff-demo-session.mjs";
import {preparePrivatePilot} from './private-pilot-checks.mjs';
import {privatePilotHttp} from './private-pilot-http.mjs';
import {PilotLedger} from '../server/chat/pilot-ledger.ts';

export async function staffScenario({
  adminUrl,
  runtimeUrl,
  runtimeRole,
  grant,
  startApp,
  docker,
  name,
  dir,
  browser,
  assertPrivateLogs,
}) {
  const replace = (url, db) => {
    const u = new URL(url);
    u.pathname = "/" + db;
    return u.href;
  };
  docker(["exec", name, "createdb", "-U", "postgres", "assist_test_staff"]);
  const ownerUrl = replace(adminUrl, "assist_test_staff"),
    url = replace(runtimeUrl, "assist_test_staff");
  const owner = new Pool({ connectionString: ownerUrl }),
    runtime = new Pool({ connectionString: url });
  const privatePilot=process.argv.includes('--private-pilot');
  const users = ["operator", "operator", "supervisor", "auditor",...(privatePilot?['supervisor']:[])].map(
    (role, i) => ({
      id: randomUUID(),
      email: `staff-${i}@example.invalid`,
      displayName: [
        "სატესტო ოპერატორი A",
        "სატესტო ოპერატორი B",
        "სატესტო ხელმძღვანელი",
        "სატესტო მკითხველი",
        "სატესტო დამოუკიდებელი რედაქტორი",
      ][i],
      role,
      password: randomBytes(24).toString("base64url"),
    }),
  );
  const [a, b, supervisor, auditor] = users;
  const settings = {
    STAFF_PILOT_MODE: "local",
    STAFF_SESSION_SECRET: randomBytes(32).toString("hex"),
    STAFF_DEFAULT_ASSIGNEE: a.id,
    AI_PILOT_MODE:privatePilot?'local':'disabled',
    INTEGRATION_MODE:process.argv.includes('--integrations')?'fixture':'disabled',
  };
  let app, context;
  const evidence = {
    syntheticAccounts: users.length,
    realEmployee: false,
    realModel: false,
    externalNotifications: 0,
    checks: [],
  };
  const cookies = new Map();
  function absorb(jar, response) {
    for (const raw of response.headers.getSetCookie()) {
      const pair = raw.split(";")[0],
        i = pair.indexOf("=");
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
  }
  const call = async (jar, route, form, headers = {}) => {
    const response = await fetch(app.origin + route, {
      redirect: "manual",
      method: form ? "POST" : "GET",
      headers: {
        Cookie: [...jar].map(([k, v]) => k + "=" + v).join("; "),
        ...(form
          ? {
              "Content-Type": "application/x-www-form-urlencoded",
              Origin: app.origin,
            }
          : {}),
        ...headers,
      },
      ...(form ? { body: new URLSearchParams(form) } : {}),
    });
    absorb(jar, response);
    return response;
  };
  const csrf = (html) => {
    const match = html.match(/name="_csrf" value="([^"]+)"/);
    assert.ok(match, "CSRF form token exists");
    return match[1];
  };
  async function login(user) {
    const jar = new Map();
    let r = await call(jar, "/staff/login");
    assert.equal(r.status, 200);
    const t = csrf(await r.text());
    r = await call(jar, "/staff/login", {
      email: user.email,
      password: user.password,
      _csrf: t,
    });
    assert.equal(r.status, 303, "individual login");
    assert.match(r.headers.get("set-cookie"), /HttpOnly/);
    assert.match(r.headers.get("set-cookie"), /SameSite=Strict/);
    cookies.set(user.id, jar);
    return jar;
  }
  const state = async (jar, id) => {
    const r = await call(jar, "/staff/requests/" + id);
    assert.equal(r.status, 200);
    const html = await r.text();
    return {
      html,
      token: csrf(html),
      version: html.match(/name="version" value="(\d+)"/)?.[1],
    };
  };
  const action = (jar, id, s, act, extra = {}, headers = {}) =>
    call(
      jar,
      `/staff/requests/${id}/action`,
      { _csrf: s.token, version: s.version ?? "1", action: act,...(act==='complete'?{reason:'resolved'}:{}), ...extra },
      headers,
    );
  const post = (body, key) =>
    fetch(app.origin + "/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(body),
    });
  try {
    await migratePostgresTest(ownerUrl);
    await grant(owner);
    await grantStaffTest(ownerUrl, runtimeRole);
    await seedSyntheticStaff(ownerUrl, users);
    if(privatePilot)evidence.privatePilot=await preparePrivatePilot({owner,runtime,url,users});
    app = await startApp(url, false, settings);
    assert.equal(
      (await fetch(app.origin + "/api/test-staff/queue")).status,
      404,
      "legacy shared token API is absent",
    );
    const anonymous = await fetch(app.origin + "/staff/requests", {
      redirect: "manual",
    });
    assert.equal(anonymous.status, 303);
    let payload = {
        firstName: "გამოგონილი",
        lastName: "სატესტო",
        email: "work-pilot@example.invalid",
        message:
          "დამტკიცებული სატესტო აღწერა: მაღაზიის მიმდინარე აღრიცხვა. <script>window.UNSAFE=true</script>",
        industry: "retail",
        services: ["bookkeeping", "tax-advice"],
        privacy: true,
      },
      key = randomUUID();
    if (process.argv.includes("--interactive-demo")) {
      payload.message =
        "გამოგონილი მაღაზიის მიმდინარე აღრიცხვა და საგადასახადო კონსულტაცია.";
      const saved = await post(payload, key);
      assert.equal(saved.status, 201);
      const id = (await saved.json()).id;
      const duration = process.argv.find((v) =>
        v.startsWith("--demo-seconds="),
      );
      return await interactiveDemo({
        app,
        users,
        id,
        pool: owner,
        dir,
        seconds: duration ? Number(duration.split("=")[1]) : 1800,
      });
    }
    if (browser) {
      const visitor = await browser.newContext({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      });
      let outgoing = 0;
      await visitor.route("**/*", async (route) => {
        if (new URL(route.request().url()).origin !== app.origin) {
          outgoing++;
          await route.abort();
        } else await route.continue();
      });
      try {
        const page = await visitor.newPage(),
          chats = [],submittedKeys=[];
        page.on("request", (r) => {
          if (r.method() === "POST" && r.url().endsWith("/api/chat"))
            chats.push(r.postDataJSON());
          if (r.method() === "POST" && r.url().endsWith("/api/contacts")) {
            payload = r.postDataJSON();
            key = r.headers()["idempotency-key"];
            submittedKeys.push(key);
          }
        });
        await page.goto(app.origin+(privatePilot?'/industries':''));
        if(privatePilot){await page.locator('#industry').selectOption('retail');await page.locator('input[value="bookkeeping"]').check();await page.locator('input[value="tax-advice"]').check();}
        await page
          .getByRole("button", { name: "ჰკითხე ასისტს", exact: true })
          .click();
        const dialog = page.getByRole("dialog");
        await dialog
          .getByLabel("თქვენი კითხვა", { exact: true })
          .fill("მცირე ბიზნესი მაქვს და ბუღალტერიაში დახმარება მჭირდება");
        await dialog
          .getByRole("button", { name: "კითხვის დასმა", exact: true })
          .click();
        if(!privatePilot)await dialog
          .getByRole("button", { name: "ვაჭრობა / მაღაზია", exact: true })
          .click();
        if(!privatePilot)await dialog
          .getByRole("button", { name: "მიმდინარე აღრიცხვა", exact: true })
          .click();
        if(privatePilot){
          await dialog.locator('[data-answer-complete="true"]').waitFor();
          await dialog.getByLabel('თქვენი კითხვა',{exact:true}).fill('რა ღირს ინვენტარიზაცია 250 SKU-სა და 3000 ფიზიკურ ერთეულზე?');
          await dialog.getByRole('button',{name:'კითხვის დასმა',exact:true}).click();
          await dialog.locator('[data-answer-complete="true"]').filter({hasText:'ამ ინფორმაციას დამტკიცებული წყაროებით ვერ ვადასტურებ'}).waitFor();
          assert.equal(await dialog.getByRole('link',{name:'დემო კალკულატორი',exact:true}).count(),0);
          assert.equal(await dialog.locator('.assist-chat-estimate').count(),0);
          assert.equal(await dialog.getByRole('button',{name:'მონახაზის ნახვა და შესწორება',exact:true}).isVisible(),true);
          await page.screenshot({path:path.join(dir,'private-inventory-handoff-390.png')});
          await dialog.getByLabel('თქვენი კითხვა',{exact:true}).fill('მიმდინარე ბუღალტრული აღრიცხვა მჭირდება');
          await dialog.getByRole('button',{name:'კითხვის დასმა',exact:true}).click();
          await dialog.locator('[data-answer-complete="true"]').filter({hasText:'ბუღალტრული მომსახურება'}).waitFor();
          await dialog.getByRole('link',{name:'დემო კალკულატორი',exact:true}).click();
          await page.waitForURL(/\/calculator\?/);assert.equal(new URL(page.url()).searchParams.get('services'),'bookkeeping,tax-advice');
          await page.locator('#calc-documents').fill('120');await page.locator('#calc-employees').fill('3');
          await page.waitForURL(url=>url.searchParams.get('documents')==='120'&&url.searchParams.get('employees')==='3');
          await page.locator('#assist-chat-launcher').click();
          await dialog.locator('.assist-chat-estimate').waitFor();
          await page.screenshot({path:path.join(dir,'private-calculator-chat-390.png')});
        }
        await dialog
          .getByRole("button", {
            name: "მონახაზის ნახვა და შესწორება",
            exact: true,
          })
          .click();
        await dialog
          .getByLabel("შეასწორეთ მხოლოდ საჭირო დეტალები", { exact: true })
          .fill(payload.message);
        await dialog
          .getByRole("link", {
            name: "გადატანა სატესტო მოთხოვნაში",
            exact: true,
          })
          .click();
        await page.locator("#name").fill("გამოგონილი სატესტო");
        await page.locator("#contact").fill(payload.email);
        if(privatePilot){
          await page.getByRole('button',{name:'მოთხოვნის გაგზავნა',exact:true}).click();await page.locator('#privacy-error').waitFor();assert.equal(submittedKeys.length,0);
          await page.route('**/api/contacts',async route=>{const saved=await route.fetch();assert.equal(saved.status(),201);await route.abort('failed');},{times:1});
        }
        await page.locator("#privacy").check();
        await page
          .getByRole("button", { name: "მოთხოვნის გაგზავნა", exact: true })
          .click();
        if(privatePilot){
          await page.locator('.form-status--error').waitFor();const back=page.url();
          await page.locator('main a[href^="/calculator?"]').first().click();await page.waitForURL(/\/calculator\?/);await page.goBack();await page.waitForURL(back);
          assert.equal(await page.locator('#contact').inputValue(),payload.email);assert.equal(await page.locator('#privacy').isChecked(),true);
          await page.getByRole('button',{name:'მოთხოვნის გაგზავნა',exact:true}).click();
          assert.ok(submittedKeys.every(k=>k===submittedKeys[0]));
        }
        await page.locator(".form-status--success").waitFor();
        if(privatePilot){
          const success=await page.locator('.form-status--success').innerText(),back=page.url();await page.locator('main a[href^="/calculator?"]').first().click();await page.waitForURL(/\/calculator\?/);await page.goBack();await page.waitForURL(back);assert.equal(await page.locator('.form-status--success').innerText(),success);assert.equal((await owner.query('SELECT count(*)::int n FROM assist_intake.contacts')).rows[0].n,1);
        }
        await page.screenshot({
          path: path.join(dir, "staff-visitor-receipt-390.png"),
        });
        if(privatePilot){await page.getByRole('button',{name:'ახალი მოთხოვნის დაწყება',exact:true}).click();assert.equal(await page.locator('#name').inputValue(),'');assert.equal(await page.locator('#name').isEnabled(),true);assert.equal(submittedKeys.length,2);}
        assert.ok(
          chats.every((i) => !JSON.stringify(i).includes(payload.email)),
        );
        assert.equal(outgoing, 0);
        evidence.visitorJourney =
          "KA 390px simulation → editable reviewed summary → existing form → PostgreSQL → individual staff account";
      } finally {
        await visitor.close();
      }
    }
    assert.equal(
      (await post({ ...payload, privacy: false }, randomUUID())).status,
      400,
    );
    // Treat the successful response as lost, replay the same key, then restart.
    const first = await post(payload, key);
    assert.equal(first.status, 201);
    const id = (await first.json()).id;
    evidence.requestId = id;
    const retry = await post(payload, key);
    assert.equal(retry.status, 201);
    assert.equal((await retry.json()).id, id);
    assert.equal(
      (await post({ ...payload, message: "სხვა შინაარსი" }, key)).status,
      409,
    );
    const badJar = new Map();
    const loginPage = await call(badJar, "/staff/login");
    assert.equal(
      (
        await call(badJar, "/staff/login", {
          _csrf: csrf(await loginPage.text()),
          email: a.email,
          password: "wrong",
        })
      ).status,
      401,
    );
    const ja = await login(a),
      jb = await login(b),
      js = await login(supervisor),
      jr = await login(auditor);
    if(privatePilot)evidence.privateHttp=await privatePilotHttp({owner,app,call,js,jb,jr,reviewer:users[4],login,browser,dir,id});
    assert.equal(
      (await call(js, "/staff/chat-metrics")).status,
      200,
      "supervisor can inspect anonymous counters",
    );
    assert.equal(
      (await call(jb, "/staff/chat-metrics")).status,
      403,
      "operator cannot inspect operational metrics",
    );
    let s = await state(ja, id);
    assert.match(s.html, /&lt;script&gt;/);
    assert.ok(!s.html.includes("<script>window.UNSAFE"));
    assert.equal((await call(jb, "/staff/requests/" + id)).status, 404);
    assert.doesNotMatch(
      await (await call(jb, "/staff/requests")).text(),
      /work-pilot@example/,
    );
    assert.equal(
      (await action(jr, id, await state(jr, id), "accept")).status,
      403,
    );
    assert.equal(
      (await action(ja, id, s, "accept", { _csrf: "wrong" })).status,
      403,
    );
    assert.equal(
      (
        await action(
          ja,
          id,
          s,
          "accept",
          {},
          { Origin: "https://attacker.invalid" },
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await call(ja, "/staff/requests/" + id, undefined, {
          "X-Forwarded-For": "127.0.0.1",
        })
      ).status,
      403,
    );
    assert.equal(
      (await action(ja, id, s, "process")).status,
      409,
      "cannot skip acceptance",
    );
    if(privatePilot){
      const plan=await state(js,id),details={priority:'urgent',dueDate:'2026-11-02'};
      assert.equal((await action(ja,id,await state(ja,id),'plan',details)).status,403);
      assert.equal((await action(js,id,plan,'plan',details)).status,303);
      assert.equal((await action(js,id,plan,'plan',details)).status,303);
      assert.equal((await action(js,id,plan,'plan',{priority:'normal',dueDate:'2026-11-03'})).status,409);
      assert.match((await state(js,id)).html,/2026-11-02/);
    }
    const sup = await state(js, id);
    assert.equal(
      (await action(js, id, sup, "assign", { assignee: b.id })).status,
      303,
    );
    assert.equal(
      (await call(ja, "/staff/requests/" + id)).status,
      404,
      "previous assignee loses access",
    );
    assert.equal(
      (await action(js, id, sup, "assign", { assignee: a.id })).status,
      409,
      "stale version cannot replace assignment",
    );
    s = await state(jb, id);
    assert.deepEqual(
      await Promise.all([
        action(jb, id, s, "accept"),
        action(jb, id, s, "accept"),
      ]).then((rs) => rs.map((r) => r.status)),
      [303, 303],
    );
    const accepted = (
      await owner.query(
        "SELECT accepted_at FROM assist_intake.staff_requests WHERE request_id=$1",
        [id],
      )
    ).rows[0].accepted_at;
    assert.equal((await action(jb, id, s, "accept")).status, 303);
    assert.equal(
      (await action(jb, id, await state(jb, id), "process")).status,
      303,
    );
    if (browser) {
      context = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
        reducedMotion: "reduce",
      });
      let external = 0;
      await context.route("**/*", async (route) => {
        if (new URL(route.request().url()).origin !== app.origin) {
          external++;
          await route.abort();
        } else await route.continue();
      });
      const page = await context.newPage(),
        errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(app.origin + "/staff/login");
      await page.getByLabel("სატესტო ელფოსტა", { exact: true }).fill(b.email);
      await page.getByLabel("პაროლი", { exact: true }).fill(b.password);
      const signingIn = page.waitForResponse(
        (r) =>
          r.url().endsWith("/staff/login") && r.request().method() === "POST",
      );
      await page.getByRole("button", { name: "შესვლა", exact: true }).click();
      const signResponse = await signingIn;
      if (signResponse.status() !== 303)
        await page.screenshot({
          path: path.join(dir, "staff-login-error.png"),
          fullPage: true,
        });
      const requestHeaders = await signResponse.request().allHeaders();
      assert.equal(
        signResponse.status(),
        303,
        "browser login response " +
          JSON.stringify({
            origin: requestHeaders.origin,
            site: requestHeaders["sec-fetch-site"],
            cookiePresent: !!requestHeaders.cookie,
          }),
      );
      await page.waitForURL("**/staff/requests");
      await page
        .getByLabel("განაცხადის ნომერი", { exact: true })
        .fill(String(id));
      await page.getByRole("button", { name: "მოძებნა", exact: true }).click();
      await page
        .getByRole("link", { name: "განაცხადი #" + id, exact: true })
        .waitFor();
      await page.screenshot({
        path: path.join(dir, "staff-queue-1440.png"),
        fullPage: true,
      });
      await page
        .getByRole("link", { name: "განაცხადი #" + id, exact: true })
        .click();
      await page.screenshot({
        path: path.join(dir, "staff-desktop-1440.png"),
        fullPage: true,
      });
      for (const width of [768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        if (width === 320)
          await page.addStyleTag({
            content: "html{font-size:200% !important}",
          });
        await page.evaluate(() => document.fonts.ready);
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth + 1,
          ),
          false,
          "staff panel reflows " + width,
        );
        await page.screenshot({
          path: path.join(
            dir,
            `staff-${width}${width === 320 ? "-200pct" : ""}.png`,
          ),
          fullPage: true,
        });
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload();
      await page.locator('#completion-reason').selectOption('resolved');
      await page
        .getByRole("button", { name: "დასრულება", exact: true })
        .focus();
      assert.ok(
        await page.evaluate(
          () =>
            getComputedStyle(document.activeElement).outlineStyle !== "none",
        ),
      );
      await page.keyboard.press("Enter");
      await page
        .locator(".staff-status")
        .getByText("დასრულებული", { exact: true })
        .waitFor();
      await page.screenshot({
        path: path.join(dir, "staff-completed-390.png"),
        fullPage: true,
      });
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.screenshot({
        path: path.join(dir, "staff-completed-1440.png"),
        fullPage: true,
      });
      await page.getByRole("button", { name: "გასვლა", exact: true }).click();
      await page
        .getByRole("heading", { name: "შესვლა", exact: true })
        .waitFor();
      await page.screenshot({ path: path.join(dir, "staff-login-390.png") });
      assert.deepEqual(errors, []);
      assert.equal(external, 0);
      evidence.browser = {
        version: await browser.version(),
        mode: "production",
        widths: [1440, 768, 390, 320],
        text200PercentAt320: true,
        keyboardEnter: true,
        physicalDevice: false,
      };
      await context.close();
      context = undefined;
    } else
      assert.equal(
        (await action(jb, id, await state(jb, id), "complete")).status,
        303,
      );
    assert.equal(
      (await action(jb, id, s, "accept")).status,
      303,
      "late acceptance replay preserves completed state",
    );
    const row = (
      await owner.query(
        "SELECT * FROM assist_intake.staff_requests WHERE request_id=$1",
        [id],
      )
    ).rows[0];
    assert.equal(row.status, "done");
    const planCount=privatePilot?(browser?2:1):0;
    assert.equal(row.version,5+planCount);
    assert.equal(row.completion_reason,'resolved');
    assert.equal((await action(jb,id,await state(jb,id),'complete',{reason:'referred'})).status,409);
    assert.deepEqual(row.accepted_at, accepted);
    const events = (
      await owner.query(
        "SELECT version,action,actor,assignee,at FROM assist_intake.staff_events WHERE request_id=$1 ORDER BY version",
        [id],
      )
    ).rows;
    assert.deepEqual(
      events.map((e) => e.action),
      ["created",...Array(planCount).fill('plan'), "assign", "accept", "process", "complete"],
    );
    assert.ok(events.slice(2+planCount).every((e) => e.actor === b.id));
    for (const sql of [
      "UPDATE assist_intake.staff_users SET role='supervisor'",
      "DELETE FROM assist_intake.staff_events",
      "UPDATE assist_intake.staff_events SET action='created'",
    ])
      await assert.rejects(runtime.query(sql));
    await app.stop();
    app = await startApp(url, false, settings);
    assert.equal((await post(payload, key)).status, 201);
    assert.equal(
      (await call(jb, "/staff/requests/" + id)).status,
      200,
      "session survives app restart",
    );
    assert.equal(
      (await owner.query("SELECT count(*)::int n FROM assist_intake.contacts"))
        .rows[0].n,
      1,
    );
    const second = await post(payload, randomUUID());
    assert.equal(second.status, 201);
    assert.notEqual((await second.json()).id, id);
    evidence.operations=await operationalChecks({owner,runtime,users,call,session:js,primaryId:id,browser,origin:app.origin,dir});
    if(process.argv.includes('--integrations'))evidence.integrations=await integrationChecks({owner,runtime,ownerUrl,runtimeUrl:url,runtimeRole});
    assert.equal(
      (await owner.query("SELECT count(*)::int n FROM assist_intake.contacts"))
        .rows[0].n,
      2,
    );
    await owner.query(
      "UPDATE assist_intake.staff_users SET active=false WHERE id=$1",
      [a.id],
    );
    const before = (
      await owner.query("SELECT count(*)::int n FROM assist_intake.contacts")
    ).rows[0].n;
    assert.equal((await post(payload, randomUUID())).status, 500);
    assert.equal(
      (await owner.query("SELECT count(*)::int n FROM assist_intake.contacts"))
        .rows[0].n,
      before,
      "missing active assignee rolls back contact",
    );
    await owner.query(
      "UPDATE assist_intake.staff_users SET active=true WHERE id=$1",
      [a.id],
    );
    await owner.query(
      "UPDATE assist_intake.staff_users SET active=false WHERE id=$1",
      [b.id],
    );
    assert.equal((await call(jb, "/staff/requests/" + id)).status, 303);
    await owner.query(
      "UPDATE assist_intake.staff_users SET active=true WHERE id=$1",
      [b.id],
    );
    const fresh = await login(b),
      f = await state(fresh, id),
      revoked = new Map(fresh);
    assert.equal(
      (await call(fresh, "/staff/logout", { _csrf: f.token })).status,
      303,
    );
    assert.equal((await call(fresh, "/staff/requests")).status, 303);
    assert.equal(
      (await call(revoked, "/staff/requests")).status,
      303,
      "logged-out token cannot be reused",
    );
    await owner.query(
      "UPDATE assist_intake.staff_sessions SET expires_at=now()-interval '1 second' WHERE user_id=$1",
      [a.id],
    );
    assert.equal(
      (await call(ja, "/staff/requests")).status,
      303,
      "expired session rejected",
    );
    await app.stop();
    app = undefined;
    if(privatePilot)evidence.ledgerBeforeRestore=await new PilotLedger(runtime).summary();
    const backupStartedAt = Date.now();
    const dump = docker([
      "exec",
      name,
      "pg_dump",
      "-U",
      "postgres",
      "-d",
      "assist_test_staff",
      "-Fc",
    ]);
    const backup = path.join(dir, "synthetic-staff.dump");
    let restoreDump=dump;
    if(process.env.SYNTHETIC_ENCRYPTED_RESTORE==='true'){
      const encrypted=await encryptedFixtureRoundTrip(dump,dir);
      restoreDump=encrypted.dump;evidence.encryptedRecovery=encrypted.evidence;
    }
    await writeFile(backup, restoreDump);
    evidence.backupSha256 = createHash("sha256").update(dump).digest("hex");
    evidence.backupBytes = dump.length;
    evidence.backupDurationMs = Date.now() - backupStartedAt;
    const restoreStartedAt = Date.now();
    docker([
      "exec",
      name,
      "createdb",
      "-U",
      "postgres",
      "assist_test_staff_restore",
    ]);
    docker(["cp", backup, name + ":/tmp/staff.dump"]);
    docker([
      "exec",
      name,
      "pg_restore",
      "-U",
      "postgres",
      "--exit-on-error",
      "--no-owner",
      "--no-acl",
      "-d",
      "assist_test_staff_restore",
      "/tmp/staff.dump",
    ]);
    evidence.restoreDurationMs = Date.now() - restoreStartedAt;
    evidence.restoreTables = [];
    const restoredUrl = replace(url, "assist_test_staff_restore"),
      restoredAdminUrl = replace(ownerUrl, "assist_test_staff_restore"),
      restored = new Pool({ connectionString: restoredAdminUrl });
    try {
      await grant(restored);
      await grantStaffTest(restoredAdminUrl, runtimeRole);
      for (const [table, order] of [
        ["contacts", "id"],
        ["staff_users", "id"],
        ["staff_sessions", "token_hash"],
        ["staff_requests", "request_id"],
        ["staff_events", "id"],
        ["migrations", "version"],
        ['content_revisions','id'],['content_events','id'],['ai_policy','id'],['ai_policy_events','id'],['ai_periods','kind,period'],['ai_runs','id'],['integration_outbox','id'],['content_documents','id'],['content_document_events','id'],
      ]) {
        // Preserve timestamp microseconds too: do not compare JS Date truncations.
        const sql = `SELECT to_jsonb(t) AS row FROM (SELECT * FROM assist_intake.${table} ORDER BY ${order}) t`;
        const originalRows = (await owner.query(sql)).rows;
        const restoredRows = (await restored.query(sql)).rows;
        assert.deepEqual(restoredRows, originalRows);
        evidence.restoreTables.push({table,sourceRows:originalRows.length,restoredRows:restoredRows.length,exactMatch:true});
      }
      if(privatePilot){
        for(const seq of ['contacts_id_seq','staff_events_id_seq','content_events_id_seq','ai_policy_events_id_seq','content_document_events_id_seq'])assert.deepEqual((await restored.query(`SELECT last_value,is_called FROM assist_intake.${seq}`)).rows,(await owner.query(`SELECT last_value,is_called FROM assist_intake.${seq}`)).rows);
        const ledger=new PilotLedger(restored),policy=await ledger.policy();
        assert.deepEqual(await ledger.summary(),evidence.ledgerBeforeRestore);
        const run=(await restored.query("SELECT id,language FROM assist_intake.ai_runs WHERE model=$1 AND status='settled' ORDER BY created_at DESC LIMIT 1",[policy.model])).rows[0];
        const before=await ledger.summary();assert.equal((await ledger.reserve(run)).replayed,true);assert.deepEqual(await ledger.summary(),before);
        evidence.ledgerRestore={policyAndPeriodsAndRunCountsMatch:true,sameRunReplayWithoutNewCharge:true,sequencesMatch:true,comparedTables:15};
      }
    } finally {
      await restored.end();
    }
    app = await startApp(restoredUrl, false, settings);
    assert.equal((await (await post(payload, key)).json()).id, id);
    assert.equal(
      (await call(jr, "/staff/requests/" + id)).status,
      200,
      "restored audit identity/session/history",
    );
    await app.stop();
    app = await startApp(url, true, settings);
    assert.equal((await fetch(app.origin + "/staff/requests")).status, 404);
    assert.equal((await post(payload, randomUUID())).status, 503);
    evidence.countAfterRetryAndRestart = 1;
    evidence.totalWithIndependentIntent = 2;
    evidence.status = row.status;
    evidence.history = events.map(({ version, action, at }) => ({
      version,
      action,
      at,
    }));
    evidence.assignee = b.displayName;
    evidence.receivedAt = (
      await owner.query(
        "SELECT created_at FROM assist_intake.contacts WHERE id=$1",
        [id],
      )
    ).rows[0].created_at;
    evidence.restoredTablesExactlyMatch = true;
    assertPrivateLogs?.([
      ...users.map((u) => u.password),
      ...users.map((u) => u.email),
      settings.STAFF_SESSION_SECRET,
      payload.email,
      payload.message,
      ...[...cookies.values()]
        .map((j) => j.get("assist_staff_pilot"))
        .filter(Boolean),
    ]);
    evidence.checks = [
      "Separate operator identities and supervisor reassignment; other operator 404; auditor read-only403",
      "Origin/CSRF/forwarded-host guards; escaped summary; legacy bearer absent",
      `Concurrent/replayed actions have ${5+planCount} immutable events; stale version409; no skipped state`,
      "Runtime cannot modify roles/passwords/history; disabled assignee rolls back contact",
      "Session survives restart; disabled account rejected; logout revokes session",
      "Lost successful response replay; content conflict409; intentional second request distinct",
      "Populated staff backup/restore exact six-table match; disabled panel404/intake503",
      "No passwords, session secrets, cookies or submitted contact/summary in app logs",
    ];
    if(process.argv.includes('--integrations')&&privatePilot)evidence.clientJourneys=await clientJourneyChecks({adminUrl,runtimeUrl,runtimeRole,grant,startApp,docker,name,dir,browser,users});
    evidence.passed = true;
    return evidence;
  } finally {
    await context?.close();
    await app?.stop();
    await runtime.end();
    await owner.end();
  }
}

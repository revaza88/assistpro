import { brandLogo } from "../../src/shared/brand";
import type { StaffUser } from "./auth";
import { requestCopy } from "../../client/src/lib/request-copy";
import {priorities,completionReasons,clientStages,canQualify, type ClientStage} from "./service";
import { serviceIds,industryIds } from "../../src/shared/selection";
export const escape = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export const statuses: Record<string, string> = {
  new: "ახალი",
  accepted: "მიღებულია",
  processing: "დამუშავებაში",
  done: "დასრულებული",
};
const roles = {
  operator: "ოპერატორი",
  supervisor: "ხელმძღვანელი",
  auditor: "მხოლოდ წაკითხვა",
};
const actions: Record<string, string> = {
  qualify: "კლიენტის ეტაპი შეიცვალა",
  created: "განაცხადი შეინახა",
  assign: "პასუხისმგებელი შეიცვალა",
  accept: "მიღება დადასტურდა",
  process: "დამუშავება დაიწყო",
  complete: "დამუშავება დასრულდა",
  plan: "პრიორიტეტი და ვადა შეიცვალა",
};
const date = (value: unknown) =>
  new Intl.DateTimeFormat("ka-GE", {
    timeZone: "Asia/Tbilisi",
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date(value as string));
const services = (ids: string[]) =>
  ids
    .map(
      (id) =>
        requestCopy("ka").serviceLabels[
          serviceIds.indexOf(id as (typeof serviceIds)[number])
        ] ?? id,
    )
    .join(", ");
export function page(
  title: string,
  body: string,
  css: string,
  user?: StaffUser,
  csrf?: string,
) {
  return `<!doctype html><html lang="ka"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${escape(title)} | ASSIST შიდა ტესტი</title><link rel="stylesheet" href="${escape(css)}"><link rel="stylesheet" href="/staff/styles.css"></head><body><a href="#staff-main" class="staff-skip">კონტენტზე გადასვლა</a><header class="staff-brand"><img src="${brandLogo.src}" width="${brandLogo.width}" height="${brandLogo.height}" alt="${brandLogo.alt}"><span>თანამშრომლის სამუშაო სივრცე</span>${user ? `<div class="staff-user"><span>${escape(user.displayName)} · ${roles[user.role]}</span><form action="/staff/logout" method="post"><input type="hidden" name="_csrf" value="${escape(csrf)}"><button class="staff-button secondary">გასვლა</button></form></div>` : ""}</header><main id="staff-main" class="staff-shell"><p class="staff-notice">დახურული სატესტო გარემო · მხოლოდ გამოგონილი ანგარიშები და განაცხადები</p><h1>${escape(title)}</h1>${body}</main></body></html>`;
}
export function loginForm(token: string, error = false) {
  return `<section class="staff-card staff-login">${error ? '<p role="alert" class="staff-error">შესვლა ვერ მოხერხდა. გადაამოწმეთ მონაცემები და სცადეთ ხელახლა.</p>' : ""}<p>გამოიყენეთ თქვენთვის მომზადებული ინდივიდუალური სატესტო ანგარიში.</p><form method="post" action="/staff/login"><input type="hidden" name="_csrf" value="${escape(token)}"><label for="email">სატესტო ელფოსტა</label><input id="email" type="email" name="email" autocomplete="username" required maxlength="254"><label for="password">პაროლი</label><input id="password" type="password" name="password" autocomplete="current-password" required maxlength="128"><button class="staff-button">შესვლა</button></form><p>საჯარო რეგისტრაცია და პაროლის ელფოსტით აღდგენა ამ ტესტში გამორთულია.</p></section>`;
}
export function queueView(
  rows: Record<string, any>[],
  query: { id?: string; status?: string;priority?:string;assignee?:string;attention?:string },
  metrics:Record<string,number>={},
  role:StaffUser["role"]="operator",
  team:Record<string,any>[]=[],
) {
  return `${role!=="operator"?`<nav class="staff-links"><a href="/staff/content">კონტენტის სამუშაო პროცესი</a>${role==="supervisor"?` · <a href="/staff/ai">AI სატესტო მართვა</a>`:""}</nav>`:""}<section class="staff-card" aria-label="ლიდების აგრეგატები"><h2>შენახული განაცხადები — თქვენი წვდომის ფარგლებში</h2><p>მონახაზი და საუბარი ლიდად არ ითვლება. ეს რიცხვები რეალურ შეტყობინებას არ ადასტურებს.</p><dl class="staff-metrics">${Object.entries({total:"სულ",new:"ახალი",accepted:"მიღებული",backlog:"დაუმთავრებელი",unaccepted24h:"მიღების გარეშე >24სთ",processing:"დამუშავებაში",done:"დასრულებული",won:"მიღებული კლიენტი",lost:"უარყოფილი განაცხადი",overdue:"ვადაგადაცილებული",urgent:"სასწრაფო"}).map(([key,label])=>`<div><dt>${label}</dt><dd>${metrics[key]??0}</dd></div>`).join("")}</dl><p>მიღების დადასტურებამდე საშუალოდ: <strong>${metrics.acceptance_minutes==null?"მონაცემი ჯერ არ არის":escape(metrics.acceptance_minutes)+" წუთი"}</strong>. დასრულებამდე საშუალოდ: <strong>${metrics.completion_minutes==null?"მონაცემი ჯერ არ არის":escape(metrics.completion_minutes)+" წუთი"}</strong>.</p><p>ეს არის შენახვიდან შიდა მიღებამდე დრო, არა მომხმარებლისთვის პასუხი ან შეტყობინების მიწოდება. 24სთ ფილტრი დაკვირვების ზღვარია და არა დაპირებული SLA. საშუალოები მოიცავს თქვენი წვდომის ყველა ჩანაწერს.</p><p>მიღებული კლიენტების წილი გადაწყვეტილებულ განაცხადებში (მიღებული / მიღებული + უარყოფილი): <strong>${metrics.decision_conversion==null?"მონაცემი ჯერ არ არის":escape(metrics.decision_conversion)+"%"}</strong>. ეს არ არის ვიზიტორიდან კლიენტამდე კონვერსია.</p></section>${team.length?`<section class="staff-card"><h2>გუნდის დატვირთვა</h2><dl class="staff-metrics">${team.map(t=>`<div><dt>${escape(t.display_name)}</dt><dd>რიგში ${t.backlog} · დასრულებული ${t.done}</dd></div>`).join("")}</dl></section>`:""}<form class="staff-filter staff-card" method="get" action="/staff/requests"><div><label for="request-id">განაცხადის ნომერი</label><input id="request-id" name="id" inputmode="numeric" pattern="[0-9]+" value="${escape(query.id)}"></div><div><label for="status">სტატუსი</label><select id="status" name="status"><option value="">ყველა</option>${Object.entries(
    statuses,
  )
    .map(
      ([id, label]) =>
        `<option value="${id}" ${query.status === id ? "selected" : ""}>${label}</option>`,
    )
    .join(
      "",
    )}</select></div><div><label for="priority-filter">პრიორიტეტი</label><select id="priority-filter" name="priority"><option value="">ყველა</option>${Object.entries(priorities).map(([key,label])=>`<option value="${key}" ${query.priority===key?"selected":""}>${label}</option>`).join("")}</select></div><div><label for="attention">საყურადღებო</label><select id="attention" name="attention"><option value="">ყველა</option><option value="overdue" ${query.attention==="overdue"?"selected":""}>ვადაგადაცილებული</option><option value="unaccepted" ${query.attention==="unaccepted"?"selected":""}>მიღების გარეშე >24სთ</option></select></div>${team.length?`<div><label for="assignee-filter">პასუხისმგებელი</label><select id="assignee-filter" name="assignee"><option value="">ყველა</option>${team.map(t=>`<option value="${escape(t.id)}" ${query.assignee===t.id?"selected":""}>${escape(t.display_name)}</option>`).join("")}</select></div>`:""}<button class="staff-button">მოძებნა</button><a href="/staff/requests">გასუფთავება</a></form><p>${rows.length ? "ნაჩვენებია მაქსიმუმ 25 განაცხადი. დრო მითითებულია თბილისის დროით." : "ამ არჩევანით განაცხადი არ მოიძებნა."}</p><ul class="staff-queue">${rows.map((r) => `<li class="staff-card"><div class="staff-row"><a class="staff-number" href="/staff/requests/${r.id}">განაცხადი #${r.id}</a><span class="staff-status">${statuses[r.status]}</span><span>${clientStages[r.client_stage as ClientStage]}</span></div><h2>${escape(services(r.services ?? []))}</h2><p>${escape(String(r.summary ?? "").slice(0, 220))}</p><dl><div><dt>პრიორიტეტი / ვადა</dt><dd>${priorities[r.priority as keyof typeof priorities]} · ${escape(r.due_date??"არ არის განსაზღვრული")}</dd></div><div><dt>პასუხისმგებელი</dt><dd>${escape(r.assignee)}</dd></div><div><dt>შემოსვლის დრო</dt><dd><time datetime="${new Date(r.created_at).toISOString()}">${date(r.created_at)}</time></dd></div></dl></li>`).join("")}</ul>${rows.length === 25 ? `<a class="staff-button secondary" href="/staff/requests?${escape(new URLSearchParams({ id: query.id ?? "", status: query.status ?? "", priority:query.priority??"",assignee:query.assignee??"",attention:query.attention??"", before: String(rows.at(-1)?.id) }).toString())}">შემდეგი განაცხადები</a>` : ""}`;
}
export function detailView(
  r: Record<string, any>,
  user: StaffUser,
  token: string,
  error?: string,
) {
  const hidden = `<input type="hidden" name="_csrf" value="${escape(token)}"><input type="hidden" name="version" value="${r.version}">`;
  const label = {
    new: ["accept", "მიღებას ვადასტურებ"],
    accepted: ["process", "დამუშავების დაწყება"],
    processing: ["complete", "დასრულება"],
  }[r.status as "new" | "accepted" | "processing"];
  return `<a href="/staff/requests">← განაცხადების რიგი</a>${error ? `<p role="alert" class="staff-error">${escape(error)}</p>` : ""}<div class="staff-detail"><section class="staff-card"><div class="staff-row"><h2>განაცხადი #${r.id}</h2><span class="staff-status">${statuses[r.status]}</span><span>${clientStages[r.client_stage as ClientStage]}</span></div><dl><div><dt>კლიენტის ეტაპი</dt><dd>${clientStages[r.client_stage as ClientStage]}</dd></div><div><dt>პრიორიტეტი</dt><dd>${priorities[r.priority as keyof typeof priorities]}</dd></div><div><dt>ვადა</dt><dd>${escape(r.due_date??"არ არის განსაზღვრული")}</dd></div><div><dt>დასრულების მიზეზი</dt><dd>${r.completion_reason?completionReasons[r.completion_reason as keyof typeof completionReasons]:"ჯერ არ მითითებულა"}</dd></div><div><dt>პასუხისმგებელი</dt><dd>${escape(r.assignee_name)}</dd></div><div><dt>შემოსვლის დრო</dt><dd>${date(r.created_at)}</dd></div><div><dt>მიღების დადასტურება</dt><dd>${r.accepted_at ? date(r.accepted_at) : "ჯერ არ დადასტურებულა"}</dd></div><div><dt>საქმიანობის სფერო</dt><dd>${escape(requestCopy("ka").industryLabels[industryIds.indexOf(r.payload.industry)]??"ჯერ არ არის მითითებული")}</dd></div><div><dt>მომსახურებები</dt><dd>${escape(services(r.payload.services ?? []))}</dd></div><div><dt>საკონტაქტო სახელი</dt><dd>${escape(r.payload.firstName)} ${escape(r.payload.lastName)}</dd></div><div><dt>კონტაქტი</dt><dd>${escape(r.payload.email || r.payload.phone)}</dd></div></dl><h3>დამტკიცებული მოკლე აღწერა</h3><p class="staff-summary">${escape(r.payload.message)}</p>${r.demo_estimate ? `<aside class="staff-card"><h3>თანდართული დემო შეფასება</h3><p><strong>${r.demo_estimate.kind==="range"?escape(r.demo_estimate.low)+"–"+escape(r.demo_estimate.high)+" GEL":"ინდივიდუალური განხილვა"}</strong> · ${escape(r.demo_estimate.version)}</p>${r.payload.calculator?`<dl><div><dt>დოკუმენტები / თანამშრომლები</dt><dd>${escape(r.payload.calculator.documents)} / ${escape(r.payload.calculator.employees)}</dd></div><div><dt>დღგ-ის სტატუსი</dt><dd>${r.payload.calculator.vat?"დიახ":"არა"}</dd></div></dl>`:""}<p class="staff-notice">თანდართული შეფასება დემოა; მოქმედ ფასად ან შეთავაზებად არ ითვლება.</p></aside>` : ""}${user.role === "operator" && label ? `<form method="post" action="/staff/requests/${r.id}/action">${hidden}<input type="hidden" name="action" value="${label[0]}">${label[0]==="complete"?`<label for="completion-reason">დასრულების მიზეზი</label><select id="completion-reason" name="reason" required><option value="">აირჩიეთ მიზეზი</option>${Object.entries(completionReasons).map(([key,label])=>`<option value="${key}">${label}</option>`).join("")}</select>`:""}<button class="staff-button">${label[1]}</button></form>` : ""}${user.role === "supervisor" && r.status === "new" ? `<form method="post" action="/staff/requests/${r.id}/action">${hidden}<input type="hidden" name="action" value="assign"><label for="assignee">პასუხისმგებლის შეცვლა</label><select id="assignee" name="assignee">${r.operators.map((u: Record<string, any>) => `<option value="${u.id}" ${u.id === r.assignee ? "selected" : ""}>${escape(u.display_name)}</option>`).join("")}</select><button class="staff-button secondary">პასუხისმგებლის შენახვა</button></form>` : ""}${user.role==="supervisor"&&r.status!=="done"?`<form method="post" action="/staff/requests/${r.id}/action">${hidden}<input type="hidden" name="action" value="plan"><label for="priority">პრიორიტეტი</label><select id="priority" name="priority">${Object.entries(priorities).map(([key,label])=>`<option value="${key}" ${r.priority===key?"selected":""}>${label}</option>`).join("")}</select><label for="due-date">ვადა — თბილისის კალენდარული თარიღი</label><input id="due-date" type="date" name="dueDate" value="${escape(r.due_date??"")}"><button class="staff-button secondary">გეგმის შენახვა</button></form>`:""}${user.role==="operator"&&["accepted","processing"].includes(r.status)&&!["won","lost"].includes(r.client_stage)?`<form method="post" action="/staff/requests/${r.id}/action" aria-labelledby="client-stage-title">${hidden}<h3 id="client-stage-title">კლიენტის მიღების ეტაპი</h3><p id="client-stage-help">მიუთითეთ მხოლოდ რეალურად შესრულებული ეტაპი. ეს მოქმედება წერილს ან შეთავაზებას არ აგზავნის.</p><input type="hidden" name="action" value="qualify"><label for="client-stage">შემდეგი ეტაპი</label><select id="client-stage" name="stage" required aria-describedby="client-stage-help">${Object.entries(clientStages).filter(([key])=>canQualify(r.client_stage,key as ClientStage)).map(([key,label])=>`<option value="${key}">${label}</option>`).join("")}</select><button class="staff-button" type="submit">ეტაპის დაფიქსირება</button></form>`:""}${user.role === "auditor" ? "<p>თქვენი ანგარიში მხოლოდ წაკითხვას უშვებს.</p>" : ""}</section><section class="staff-card"><h2>დამუშავების ისტორია</h2><ol class="staff-history">${r.history.map((e: Record<string, any>) => `<li><strong>${actions[e.action]}</strong>${e.details?.toStage?`<p>${clientStages[e.details.fromStage as ClientStage]} → ${clientStages[e.details.toStage as ClientStage]}</p>`:""}${e.details?.priority?`<p>${priorities[e.details.priority as keyof typeof priorities]} · ${escape(e.details.dueDate??"ვადა მოხსნილია")}</p>`:""}${e.details?.reason?`<p>${completionReasons[e.details.reason as keyof typeof completionReasons]}</p>`:""}<p>${escape(e.actor)} · ${statuses[e.to_status]}</p><p>პასუხისმგებელი: ${escape(e.assignee)}</p><time datetime="${new Date(e.at).toISOString()}">${date(e.at)}</time></li>`).join("")}</ol></section></div>`;
}
export const styles = `*{box-sizing:border-box}body{margin:0;background:var(--assist-canvas,#FAF8F5);color:var(--assist-ink,#0B1B4D);font-family:var(--assist-font-body,sans-serif);line-height:1.65}.staff-brand{background:#FDFDFD;border-bottom:1px solid var(--assist-rule);padding:1rem max(1rem,calc((100vw - 72rem)/2));display:flex;gap:1rem;align-items:center;flex-wrap:wrap}.staff-brand img{width:min(13.75rem,100%);height:auto}.staff-brand>span{font-size:.9rem}.staff-user{margin-left:auto;display:flex;gap:1rem;align-items:center;flex-wrap:wrap}.staff-shell{max-width:72rem;margin:auto;padding:1.5rem 1rem 4rem}.staff-shell h1{font-size:clamp(1.5rem,3vw,2.4rem);margin:1rem 0 1.5rem}.staff-card{background:var(--assist-surface,#FFF);border:1px solid var(--assist-rule);border-radius:.75rem;padding:1.25rem;min-width:0}.staff-login{max-width:32rem}.staff-notice{color:var(--assist-muted);font-size:.9rem}.staff-error{background:var(--assist-error-surface);color:var(--assist-error);padding:1rem;border-left:4px solid currentColor}.staff-shell label{display:block;font-weight:700;margin:.75rem 0 .35rem}.staff-shell input,.staff-shell select{width:100%;min-height:3rem;border:1px solid var(--assist-control);border-radius:.375rem;background:white;color:inherit;padding:.6rem;font:inherit}.staff-button{display:inline-flex;justify-content:center;align-items:center;min-height:3rem;margin-top:1rem;padding:.6rem 1rem;border-radius:.375rem;background:var(--assist-action);color:white;font:inherit;font-weight:700;border:1px solid var(--assist-action);cursor:pointer;text-decoration:none;overflow-wrap:anywhere}.staff-button:hover{background:var(--assist-action-hover)}.staff-button:active{background:var(--assist-action-pressed)}.staff-button.secondary{background:transparent;color:var(--assist-link);border-color:var(--assist-control)}.staff-button.secondary:hover{background:var(--assist-action-tint)}.staff-shell a{color:var(--assist-link)}.staff-shell a:not(.staff-button){text-decoration:underline;text-underline-offset:.2em}.staff-shell a.staff-button:not(.secondary){color:white}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid var(--assist-focus);outline-offset:3px}.staff-skip{position:absolute;left:1rem;top:-10rem;background:white;padding:1rem}.staff-skip:focus{top:1rem}.staff-filter{display:flex;align-items:end;gap:1rem;flex-wrap:wrap}.staff-filter>div{flex:1;min-width:min(12rem,100%)}.staff-queue{list-style:none;padding:0;display:grid;gap:1rem}.staff-row{display:flex;gap:1rem;justify-content:space-between;align-items:center;flex-wrap:wrap}.staff-number{font-size:1.2rem;font-weight:700}.staff-status{background:var(--assist-action-tint);padding:.3rem .7rem;border-radius:.375rem;font-weight:700}.staff-shell h2{font-size:1.15rem;margin:.75rem 0}.staff-shell h3{font-size:1rem;margin-top:1rem}.staff-shell p,.staff-shell dd,.staff-shell a{overflow-wrap:anywhere}.staff-shell dl{display:grid;gap:.75rem;margin:1rem 0}.staff-shell dt{color:var(--assist-muted);font-size:.85rem}.staff-shell dd{margin:0}.staff-detail{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:1.25rem;margin-top:1rem}.staff-shell .staff-check{min-height:3rem;display:flex;align-items:center;gap:.5rem}.staff-shell input[type=checkbox]{width:1.25rem;min-height:1.25rem;flex:none}.staff-metrics{grid-template-columns:repeat(auto-fit,minmax(min(11rem,100%),1fr))}.staff-links{margin-block:1rem;display:flex;flex-wrap:wrap;gap:1rem}.staff-shell textarea{width:100%;min-height:10rem;font:inherit;color:inherit;border:1px solid var(--assist-control);padding:.75rem}.staff-summary{white-space:pre-wrap}.staff-history{padding-left:1.25rem}.staff-guide{list-style:decimal;overflow-wrap:anywhere}.staff-history li{padding:.5rem 0 1rem;border-bottom:1px solid var(--assist-rule)}.staff-history p{margin:.25rem 0}.staff-history time{font-size:.85rem;color:var(--assist-muted)}@media(max-width:48em){.staff-detail{grid-template-columns:1fr}.staff-user{margin-left:0}.staff-card{padding:1rem}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}`;


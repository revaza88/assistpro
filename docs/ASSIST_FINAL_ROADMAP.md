# ASSIST.ge — საბოლოო აუდიტი და დასრულების რეესტრი

განახლებულია: **2026-12-09**, Asia/Tbilisi. ეს არის გაგრძელების მთავარი დოკუმენტი;
მანქანურად წაკითხვადი სტატუსებია [სამუშაო რეესტრში](LAUNCH_STATE_2026_12_08.json).
ძველი, დათარიღებული ანგარიშები მტკიცებულებებად რჩება და მიმდინარე სტატუსს არ ანაცვლებს.
ახალი ფუნქციების დამატება შეჩერებულია. ახალი საიტი, CRM ან ჰოსტინგი არ იქმნება.

## 1. ზუსტი საწყისი და აუდიტის ფარგლები

| ობიექტი | გადამოწმებული მდგომარეობა |
|---|---|
| Runtime კანდიდატი | `1242ebc66509ed81ced1a4e8f412e13667c15bd3` |
| მისი Git tree | `39998d400faf869d47a4ecf8cf145fa92c05353f` |
| Branch | `codex/assist-postgres-intake-pilot`; დასაწყისში სამუშაო ხე სუფთა |
| Remote main | `64551e2ace95e563e6a3266d422e6f22d926e5d3` |
| PR | [#10](https://github.com/revaza88/assistpro/pull/10), open/draft/unmerged; 69 commit, main-თან 430 შეცვლილი ფაილი აუდიტის დასაწყისში |
| Runtime-ის ზუსტი CI | [48120569885 — success](https://github.com/revaza88/assistpro/actions/runs/48120569885), ყველა validate ნაბიჯი წარმატებული |
| მიმდინარე ცვლილება | მხოლოდ დოკუმენტაცია/სტატუსები და საჯარო GET-მტკიცებულება; runtime არ შეცვლილა |

შესწავლილია AGENTS.md, Git-ის განვითარების ეტაპები, main/PR განსხვავებები,
CI-ის ნაბიჯები, ძირითადი storage/routes/chat/staff/pricing კონტრაქტები, release და
readiness ინსტრუმენტები, წინა QA/ადამიანის მიღების ანგარიშები და მიმდინარე საჯარო პასუხები.
ეს არის მტკიცებულებებისა და გაშვების ბარიერების აუდიტი; არ ნიშნავს 430 ფაილის ახალ
სტრიქონობრივ უსაფრთხოების აუდიტს, სრულ ხელით WCAG სერტიფიკაციას ან ახალი load test-ის ჩატარებას.
სხვა აქტიური ადგილობრივი სამუშაო DCA-ს ცალკე checkout-შია; მისი ფაილები არ შეცვლილა.

ამ ანგარიშის შემდგომი docs commit ცალკე packaging ვერსიაა. ზემოთ მოცემული CI
შეცვლილი commit-ის ტესტად არ გამოცხადდეს. PR-ის ახალ head-ს საკუთარი CI უნდა ჰქონდეს;
გაშვებამდე `git rev-parse HEAD`/`HEAD^{tree}` და იმავე head-ის CI ხელახლა შეედაროს.

## 2. განვითარების ისტორია — რა გაკეთდა

| ეტაპი | მიღებული გადაწყვეტილება და შედეგი | შემოწმებადი საყრდენი |
|---|---|---|
| საწყისი / 17 ნოემბერი | არსებული React/Vite/TypeScript + Express პროექტის გაგრძელება; მომსახურებები, ენები, prerender/SEO და გამოშვების კონტრაქტები | `b3a37c2`, `dbd433e`; [SITES_ALIGNMENT](SITES_ALIGNMENT.md) |
| 18–20 ნოემბერი | Master V1.2-ის შენარჩუნება, პალიტრა A, Noto Sans, ზუსტი სლოგანი, ერთიანი ღია თემა და მობილური header; ბრენდის დოკუმენტაცია ფუნქციებისგან ცალკე | PR #2–#6; `8c27b27`, `a4328ce`, `091e360`, `67f665f`; [ბრენდის წესები](brand/BRAND_FOR_WEB.md) |
| 20–21 ნოემბერი | შერჩევის/დემო კონტექსტის შენარჩუნება, idempotency, დაკარგული პასუხის შემდეგ retry; გამორთული source-bound ჩატი და რედაქტირებადი ელფოსტის გზა | `77b5d63`, `5359894`, `5ecf78b`, `440a5ae`; [AI pilot](AI_CHAT_PILOT.md) |
| შემდგომი main | ჩატის pilot კოდი და პასუხისმგებლობის სამენოვანი ტექსტების შესწორება; public ჩატი/intake არ ჩართულა | PR #7–#8; საყრდენი `61e3be8`; მიმდინარე main ზემოთაა |
| 27–30 ნოემბერი | არსებული Dokploy-ის ცალკე PostgreSQL17/backup/monitor ინფრასტრუქტურა; PR10-ში PG adapter, რვა მიგრაცია, იმპორტი, თანამშრომლის რიგი/როლები, ისტორია, restore და კონტენტის მართვა | `e3d7501`; [ინფრასტრუქტურა](../deploy/ASSIST_INFRASTRUCTURE.md), [იდენტობა](STAFF_IDENTITY_DECISION.md), [readiness](READINESS_2026_11_30.md) |
| 2–4 დეკემბერი | transactional outbox/ვერსირებული კონტრაქტი, 30 სამენოვანი გზა, იმავე staff_requests-ზე კლიენტის ეტაპები; დაცული კონტენტის განხილვა; 45 მარშრუტის QA | `7b7c2a4`, `ef6c94f`, `6ca6abd`, `b5c615b`; [ინტეგრაცია](CLIENT_INTAKE_INTEGRATION.md) |
| 7 დეკემბერი | მომხმარებელმა კერძო სესიის მოთხოვნა #1 თავად იპოვა, შეადარა და მიღება დაადასტურა | `7c4b2ca`; [ადამიანის მიღების ზუსტი ფარგლები](HUMAN_ACCEPTANCE_2026_12_07.md) |
| 8–9 დეკემბერი | Dokploy/ცარიელი live DB-ის read-only ინვენტარი, Node24 release/rollback პაკეტი, 72-case provider scorer, კონფიდენციალურობისა და startup payload-ის გამკაცრება | `1394ee4`, `2cdd23c`, `63a0146`, `1242ebc`; [closure package](RELEASE_CLOSURE_PACKAGE_2026_12_08.md) |

ეს ქრონოლოგია შესრულებულ ისტორიას აჯამებს; ყველა ძველი დოკუმენტის წინადადება
დღევანდელ ფუნქციად არ ითვლება. განაცხადი #1-ის მიღება მხოლოდ მის კონკრეტულ კერძო
სესიას ეხება; მის განმეორებით დადასტურებას აღარ ვითხოვთ.

## 3. რა მუშაობს საჯაროდ და რა არის მხოლოდ კერძო კანდიდატში

**ახალი საჯარო წაკითხვითი შემოწმება:** 2026-12-09 13:04:59 UTC / 17:04:59 თბილისი.
[სანიტიზებული შედეგი](qa/2026-12-09-final-audit/public-readonly.json).
სერვერის მიერ დაბრუნებული საათი დაკვირვების საათისგან განსხვავდება; დროები არ აგვერიოს.

| საჯარო სიგნალი | ფაქტობრივი შედეგი | მნიშვნელობა |
|---|---|---|
| `/`, `/contact`, `/health` | HTTP200; health `ok`; Node `v20.19.5` | ძველი ძირითადი საიტი მუშაობს; Node24 ჯერ არ გამოქვეყნებულა |
| HTTPS | TLS1.3; certificate verified; მოქმედებს 2027-01-31-მდე | მიმდინარე TLS შემოწმება წარმატებულია; ეს SSH fingerprint-ს არ ადასტურებს |
| `/release.json` | HTTP200; commit/tree/dirty = null | საჯარო Git წარმომავლობა ვერ დასტურდება |
| Manifest-ის 8 საწყისი აქტივი | 8/8 bytes და SHA256 ემთხვევა საკუთარ manifest-ს | ფაილების შიდა თანხვედრა დადასტურებულია; Git კანდიდატთან შესაბამისობა არა |
| `/api/chat/config` | enabled=false, mode=disabled, testIntakeEnabled=false | public ჩატი და სატესტო intake გამორთულია |
| მთავარი/კონტაქტი | intake-mode=disabled; noindex | არ არსებობს ონლაინ წარმატებული მიღების მტკიცებულება |
| robots/sitemap | robots200, OAI-SearchBot Disallow; sitemap503/noindex | ინდექსაციის გაშვების ბარიერები შენარჩუნებულია |

საჯარო გვერდზე კვლავ ხელმისაწვდომია მომსახურებები, არსებული არჩევანი/დემო შეფასება,
KA/EN/RU და `info@assist.ge` საკონტაქტო გზა. ელფოსტის ბმული არ ნიშნავს წერილის
მიწოდების ტესტს: არც წერილი გაგზავნილა, არც საჯარო ფორმაზე POST შესრულებულა.
ამ სესიაში ყველა საჯარო გვერდის ვიზუალური ხელახალი დათვალიერება არ ჩატარებულა.

## 4. ერთიანი ფუნქციური მატრიცა

სტატუსები: **დასრულებულია**, **საცდელად მზადაა**, **ნაწილობრივ შესრულებულია**,
**დაბლოკილია**, **დაგეგმილია**. თითოეულის გარემო ცალკეა აღნიშნული.

| მიმართულება / საწყისი მოთხოვნა | განხორციელება და რეალური სტატუსი | მტკიცებულება | დარჩენილი / პასუხისმგებელი / მიღების კრიტერიუმი |
|---|---|---|---|
| ბრენდი და ლოგო — უცვლელი Master V1.2 | **დასრულებულია** დამტკიცებულ ვებ-ბაზისში; იგივე ორიგინალი PNG/პალიტრა A/Noto/სლოგანი კანდიდატშიც | [ბრენდის მიღება](brand/IMPLEMENTATION_ACCEPTANCE.md), `scripts/brand-assets.test.ts` | დიზაინერი/QA: მხოლოდ დადასტურებული ხარვეზის შეკეთება; ლოგოს SHA და პროპორციები უცვლელი |
| კატალოგი და ინდუსტრიები — რეალური მომსახურება | ექვსი სერვისი საჯაროდ; კერძო ვერსიაში კონტექსტიანი თავისუფალი არჩევანი — **საცდელად მზადაა** | `src/shared/selection.ts`, `client/src/pages/services/`, 30 journey | მომსახურების მფლობელი: ტექსტების მიმდინარე სისწორე; დაუმტკიცებელი ინდუსტრიული ტარიფი არ გამოქვეყნდეს |
| რამდენიმე მომსახურება და კალკულატორი | დეტერმინისტული **დემო**, თავისუფალი multi-select; **ნაწილობრივ შესრულებულია** კომერციული ფასებისთვის | `src/shared/pricing.ts`, `server/pricing.test.ts`, `calculator-context` | ტარიფის მფლობელი: რეალური წესის/ვერსიის დამტკიცება; მანამდე DEMO აღნიშვნა; inventory ცალკე სპეციფიკაცია |
| AI კონსულტაცია KA/EN/RU — საჭიროება/წყარო/გადამისამართება | **საცდელად მზადაა**, fixture adapter და დათარიღებული 27 ვიწრო ენობრივი ჩანაწერი; რეალური პროვაიდერი გამორთულია | `server/chat/knowledge.ts`, `model-contract.ts`, 72-case შეფასება | კონტენტის/მონაცემთა/ბიუჯეტის მფლობელები + AI ინჟინერი: ზუსტი provider/model/პირობები და რეალური სინთეზური შეფასება |
| შეჯამება → ფორმა → თანხმობა | რედაქტირებადი მოკლე შინაარსი, კონტაქტი ფორმაში, სრული ჩატი არ ინახება; **საცდელად მზადაა** | `AssistChat.tsx`, `inquiry-draft`, `server/inquiry.test.ts`, 30 browser გზა | QA: იგივე გზის production-მზა storage/identity მიღება; draft გახსნა გაგზავნად არ ჩაითვალოს |
| მუდმივი შენახვა და idempotency | PG adapter/8 migrations/replay/conflict/restart — **საცდელად მზადაა**; public მიღება **დაბლოკილია** | `server/postgres-storage.ts`, `server/postgres-storage.test.ts`, `qa:postgres` | DB/backend: შეზღუდული runtime role/private network/secret და რეალური მუდმივობის მტკიცებულება; test-only guards არ მოიხსნას |
| თანამშრომლის პანელი და კლიენტის ეტაპები | **საცდელად მზადაა**: assignee/priority/due/status/history/რეაგირების აგრეგატები; იმავე staff_requests-ზე new→review→consultation→proposal→won/lost | `server/staff/`, `server/staff/lifecycle.test.ts`; [კონტრაქტი](CLIENT_INTAKE_INTEGRATION.md) | ოპერაციების მფლობელი + QA: რეალური ინდივიდუალური წვდომა და გუნდის სამუშაო წესები; სინთეზური actor ადამიანის დასტურად არ ჩაითვალოს |
| ავტორიზაცია/როლები/MFA/აღდგენა | სინთეზური ანგარიშებით იზოლაცია მუშაობს; რეალური IdP/MFA **დაგეგმილია** | `server/staff/auth.ts`, [იდენტობის გადაწყვეტა](STAFF_IDENTITY_DECISION.md) | identity admin: არსებული ორგანიზაციული IdP არჩევანი/role mapping/MFA/offboarding/recovery; წინადადება ინსტალაციას არ უდრის |
| კონტენტის ადმინისტრირება | წყარო/ენა/ვერსია/მფლობელი/განხილვა/ვადა, TXT/MD-ის კერძო განხილვა — **საცდელად მზადაა** | `server/chat/content-documents.ts`, [workbench](AI_CONTENT_WORKBENCH.md), `qa:content` | კონტენტის მფლობელი: სახელობითი დამმტკიცებელი და პერიოდული review; expired/unapproved ფაქტები არ გამოიყენოს AI-მ |
| ენები/ნავიგაცია/მობილური/ხელმისაწვდომობა | 45 route × 4 widths, keyboard/axe — **საცდელად მზადაა** ავტომატური ფარგლებით | CI QA artifact; `scripts/public-route-audit.mjs` | QA/ადამიანი: Windows საკმარისი RAM-ით და ფიზიკური ტელეფონი; სრული WCAG2.2AA ხელით აუდიტი არ გამოცხადებულა |
| SEO/AEO/GEO | localized URL/prerender/canonical/hreflang/structured data/link audit — **საცდელად მზადაა**; საჯარო ინდექსაცია გამორთულია | `src/shared/seo*`, `server/seo.test.ts`, 45pages/84links | SEO/კონტენტის მფლობელი: რეალური ავტორობა/გადახედვის ვადა და ცალკე indexing გადაწყვეტილება; AI რეიტინგის გარანტია არა |
| ანალიტიკა და AI referral | კერძო აგრეგატები/მინიმალური telemetry — **ნაწილობრივ შესრულებულია**; GA4 activation **დაგეგმილია** | `server/chat/telemetry.ts`, [არქიტექტურა](AI_PRIVATE_ARCHITECTURE.md) | analytics/privacy owner: event/consent/retention; GA4-ის AI Assistant შესაძლებლობა ჩართვისას გადაიმოწმოს; referral ყველა AI ხსენებას არ უდრის |
| გარე CRM/ოპერაციული სისტემა | outbox/ვერსირებული კონტრაქტი/dedup/fixture consumer — **საცდელად მზადაა**; რეალური ადაპტერი **დაბლოკილია** API-ს დადასტურებამდე | `server/integrations/`, [ინტეგრაციის არქიტექტურა](INTEGRATION_ARCHITECTURE.md) | მიმღები სისტემის მფლობელი: ოფიციალური API/sandbox/scopes/ownership/receipt; ოფისი/მარკეტინგი/geSign ავტომატურად CRM არაა |
| ჰოსტინგი და release identity | Node24 Dockerfile/strict audit/rollback helper — **საცდელად მზადაა**; მოქმედი core cutover **დაბლოკილია** | `Dockerfile`, `scripts/private-staging-qa.mjs`, `capture-host-rollback.mjs` | არსებული host admin → release engineer: რეალური host shell, დაცული მიმდინარე image/config და hosting staging |
| Backup/აღდგენა/განახლებები | daily local dump; 15-ცხრილიანი encrypted სინთეზური restore — **ნაწილობრივ შესრულებულია**; სხვა ჰოსტზე აღდგენა **დაბლოკილია** | [Dokploy audit](DOKPLOY_READONLY_AUDIT_2026_12_08.md), `scripts/lib/encrypted-fixture.mjs` | operations/data/key owner: ნებადართული off-site ადგილი, retention/RPO/RTO და timed different-host restore; PBS endpoint დაუდასტურებელია |

## 5. უკვე გავლილი ტესტები და მათი ზუსტი ფარგლები

ქვემოთ ყველაფერი runtime `1242ebc…`-ის CI48120569885-ისა და შენარჩუნებული
არტეფაქტების შედეგია; ამ დოკუმენტაციის სესიაში ხელახლა გაშვებულად არ ჩაითვალოს.

- check/test/build წარმატებულია: **248 ტესტი — 247 pass, 0 fail, 1 DB გარემოს გარეშე skip**;
  ცალკე PostgreSQL17 ჯგუფი წარმატებულია. Skip წარმატებულ ტესტად არ ჩაითვალოს.
- 72 fixture AI შეფასება, 30 API და 30 browser სინთეზური კლიენტის გზა.
- ერთი ID-ის retry/განსხვავებული შინაარსის conflict/ახალი intent/restart/როლები/ისტორია/outbox.
- 15 ცხრილის, რვა მიგრაციის, ID/sequence/history/outbox/budget თანხვედრა populated encrypted restore-ში;
  **იგივე ჰოსტზე**, არა სხვა ჰოსტის disaster recovery.
- 45 გვერდი × 320/390/768/1440 = 180 layout; 45 public + 3 private axe; SEO45pages/84links.
- Linux mobile სამივე შედეგი: Performance100/100/100, TBT0/0/0ms,
  LCP997.2281/973.3131/971.6802ms, CLS0/0/0. მედიანა LCP973.3131ms.
  წინა ჩავარდნილი ცდები შენარჩუნებულია; Windows/ფიზიკური ტელეფონი კვლავ **გადაუმოწმებელია**.
- იზოლირებული Node24.23.0: clean commit/tree/dirty=false, 11 initial hashes,
  არასწორი parent SHA-ის უარყოფა და image save/load კონტრაქტი წარმატებულია.
  ეს არ არის მოქმედი Node20 image-ის რეალური rollback capture.
- dependency audit: ნულოვანი აღმოჩენა აღნიშნული კანდიდატის CI-ში; დღეს ახალი advisory scan არ ჩატარებულა.

[QA/რეალური კერძო სქრინები](https://github.com/revaza88/assistpro/actions/runs/48120569885/artifacts/16195886665),
[runtime artifact](https://github.com/revaza88/assistpro/actions/runs/48120569885/artifacts/16195586536),
[release package](https://github.com/revaza88/assistpro/actions/runs/48120569885/artifacts/16195496696).
ჩამოტვირთული ZIP-ების წინა SHA256-ები დაცულია PR-ის ანგარიშში; შვიდდღიანი QA
არტეფაქტის retention გავითვალისწინოთ. ძველი runtime artifact ახალ docs head-ად არ გადაერქვას.

ხარისხის ზღვრები უცვლელია: Mobile Performance≥95, TBT≤200ms, LCP≤2500ms,
CLS≤0.1. მედიანასთან ერთად ყველა ცდა/გამონაკლისი შეინახოს; წარმატებული Linux
Windows-ის მიღებას არ ანაცვლებს. ახალი runtime ცვლილება ახალ რეგრესიას მოითხოვს.

## 6. P0–P5 დასრულების რიგი

ხანგრძლივობები სამუშაოს შეფასებაა **წვდომისა და გადაწყვეტილებების მიღების შემდეგ**;
მოლოდინი/პროვაიდერის შეფერხება მასში არ შედის. პარალელური დამოუკიდებელი საქმეები
არ უნდა ელოდებოდეს მოუმზადებელ AI-ს ან გარე CRM-ს.

| რიგი | სამუშაო / პასუხისმგებელი | დამოკიდებულება | შეფასება | მიღება / Go პირობა |
|---|---|---|---|---|
| P0 | Core-site release — host admin + release engineer | არსებული host shell; შემდეგ მიმდინარე image/config დაცვა | 0.5–1 სამუშაო დღე; წვდომის აღდგენის დრო უცნობია | exact-head CI + hosting stage + რეალური rollback + public strict identity/assets/health; unready flags OFF |
| P1 | რეალური მიღება/თანამშრომელი — backend/DB/identity/data owner | approved production connector, private network, IdP/MFA და retention; P5 restore მიღებამდე public OFF | 5–10 სამუშაო დღე, გადაწყვეტილებების შემდეგ | რეალური ინდივიდუალური accounts/least privilege; სინთეზური სრული cycle/replay/restart/receipt/history; სანდო აღდგენა |
| P2 | რეალური AI — AI/content/privacy/budget owners | account/model/data terms/ზღვარი; დამოუკიდებელია core release-ისგან | 3–5 სამუშაო დღე | იგივე72×3/პროვაიდერი თანაბარ პირობებში; safety კრიტიკული შემთხვევები100%; წყარო/ფასი/ხარჯი/timeout/handoff მიღებული |
| P3 | არსებული ვიზუალური/კომერციული დასრულება — დიზაინერი/კონტენტის მფლობელი/QA | მხოლოდ აღმოჩენილი ხარვეზი ან ბიზნესის დადასტურებული ტექსტი/ტარიფი | 1–2 სამუშაო დღე | 45 route/4 widths/3ენა/keyboard/კონტრასტი; ყველა დაუმტკიცებელი დაპირება გამორიცხული; physical/manual ხარვეზების აღრიცხვა |
| P4 | SEO/AEO/GEO და გაზომვა — SEO/analytics/privacy owner | საჯარო release; ავტორობა/კონფიდენციალურობა და ცალკე indexing/event არჩევანი | 1 სამუშაო დღე | canonical/hreflang/structured-data/link/robots/sitemap ზუსტი QA; ჩართვა მხოლოდ ცალკე readiness-ის შემდეგ |
| P5 | საიმედოობა — operations/data/key custodian | უფლებამოსილი სხვა host/storage; retention/RPO/RTO და გასაღების მცველი | 1–2 სამუშაო დღე | encrypted populated restore სხვა ჰოსტზე; 15table/8migration/ID/sequence/history/outbox/ledger თანხვედრა; დროის გაზომვა |

P5-ის სინთეზური მიღება შეიძლება P0-ის შემდეგაც დამოუკიდებლად შესრულდეს; P1-ის
საჯარო real-data activation მას უნდა დაელოდოს. ახალი ინფრასტრუქტურის ყიდვა ან
დაუმტკიცებელ ადგილზე მონაცემის გადატანა არ არის ამ გეგმის ნაწილი.

## 7. P0-ის ერთადერთი ძირეული წვდომის ბლოკერი და ზუსტი გაგრძელება

**Dokploy-ის ვებ-სესია მოქმედებს; host Server → Terminal-ის SSH ავტორიზაცია ვერ მუშაობს.**
არსებული application/PostgreSQL Docker Terminal მუშაობს, მაგრამ host shell არაა:
PostgreSQL კონტეინერში ორივე მოთხოვნილ SSH path-ზე `stat` აბრუნებს ENOENT-ს.
ეს ჰოსტზე ფაილის არარსებობის ან არასწორი mode-ის მტკიცებულება არაა.
თავად Dokploy-ის `/etc/dokploy` mount დადასტურებულია, მაგრამ მისი სისტემური
კონტეინერის Terminal UI არ არის ხელმისაწვდომი. სამიზნეების mode/owner **გადაუმოწმებელია**.
ორივე custom-key Validate auth-უარი არ ადასტურებს კონკრეტულ sshd მიზეზს.
უცვლელი პირობებით შემდგომი retry ან სხვისი კონტეინერიდან წვდომის გაფართოება არ შესრულდეს.
Contabo-ს მიმდინარე ანგარიშში შესაბამისი ჰოსტი არ დადასტურდა; ამ გზის ძიება შეჩერებულია.
მომხმარებლის მიერ გამორიცხული მართვის სერვისი არ გამოიყენოს ოპერატორმა.

**ერთი ადმინისტრაციული მოთხოვნა:** ამავე ჰოსტზე უკვე უფლებამოსილი OS არხით
აღადგინეთ Dokploy-ის არსებული local SSH ავტორიზაცია კონფიგურირებული მომხმარებლისთვის.
წაკითხვით შეადარეთ sshd-ის უარი, შესაბამისი უფლებები და გენერირებული საჯარო გასაღების
ავტორიზაცია; შეკეთების საჭიროებისას წინასწარ შეინახეთ დაცული ასლი და ყველა ძველი
authorized_keys ჩანაწერი. კერძო გასაღები/პაროლი ჩატში არ გამოაგზავნოთ. მიღება:
Dokploy Server → Terminal-ში `whoami` სრულდება და სწორი ASSIST Docker host დასტურდება.
ახალი გასაღების ჩანაწერი `assist-rotation-20261208` არ არის local Terminal-ის
`auto_generated-dokploy-local` გასაღების ავტორიზაციის ავტომატური შემცვლელი.

შემდეგ release engineer-ის უკვე ავტორიზებული ნაბიჯებია:

1. არსებულ რეალურ ჰოსტზე reviewed `node scripts/capture-host-rollback.mjs --capture`;
   actual current image/archive/hash/load receipt და root-only config snapshot. No stop/delete/DB ცვლილება.
2. ნებადართულ კერძო hosting staging-ზე იგივე კანდიდატი; ქვემოთ მოცემული reviewed diff;
   trusted clean checkout-იდან დინამიკური metadata; exact source/tree/Node24/11assets და wrong-SHA უარყოფა.
3. იმავე final head-ის სრული CI და რეალური rollback-ის მიღების შემდეგ პირობითად
   ავტორიზებული main merge/core deployment. main push ავტოგანთავსებას იწვევს;
   merge მანამდე არ გაკეთდეს და Git SHA configuration-ში მუდმივად არ ჩაიწეროს.
4. GET-only production შემოწმება: HTTPS/health/home/contact/ენები, exact release identity,
   initial hashes და ყველა public-OFF flag. ჩავარდნისას წინასწარ დაცული actual image/config დაბრუნდეს;
   PG/backup volumes/secrets და მონაცემები უცვლელი დარჩეს.

| Dokploy ველი | არსებული BEFORE | დამტკიცების პირობებით AFTER |
|---|---|---|
| Builder/Node | Nixpacks1.41 / Node20.19.5 | არსებული Dockerfile / Node24; runtime USER node |
| Install | npm install + Rollup4.24.4 override | lockfile-ის npm ci; Nixpacks-specific override აღარ გამოიყენება |
| Source identity | commit/tree/dirty null | იმავე trusted checkout-ის RELEASE_COMMIT/TREE/DIRTY; strict audit უცვლელი |
| Domain/port | assist.ge / 3500 | უცვლელი |
| Public chat/intake/indexing/integration/notifications | გამორთული | გამორთული, სანამ თითოეულის წინაპირობები არ დადასტურდება |

ზუსტი წინადადება: [production-readiness.proposal.json](../deploy/production-readiness.proposal.json).
ცოცხალი ჰოსტინგის config, image, DB ან უფლებები ამ აუდიტში არ შეცვლილა.

## 8. დამოუკიდებლად დასრულებული და გადაწყვეტილებაზე დამოკიდებული საქმეები

ამ სესიაში დამოუკიდებლად შესრულდა: მიმდინარე clean branch/main/PR/CI შედარება,
CI-ის ნაბიჯების ცალ-ცალკე დადასტურება, ახალი საჯარო GET/TLS/8asset შემოწმება,
ისტორიის/ფუნქციების/ბარიერების ერთიანი მატრიცა, მოძველებული entry-point-ის მითითების
შესწორება და P0–P5 რეესტრის განახლება. აპლიკაციის/ბრენდის/ტარიფის/არქიტექტურის
ცვლილება არ დამატებულა. ამ docs ცვლილებაზე სრული აპლიკაციის ტესტების ადგილობრივი
გამეორება AGENTS.md-ის მიხედვით საჭირო არაა; დოკუმენტების ბმულები/JSON/diff შემოწმდეს,
PR-ის ავტომატური სრული CI ცალკე დაფიქსირდეს.

| ვის სჭირდება მოქმედება | მხოლოდ აუცილებელი არჩევანი/წვდომა | რას არ ვითხოვთ ხელახლა |
|---|---|---|
| არსებული host admin | ზემოთ აღწერილი არსებული host-shell ავტორიზაციის აღდგენა | ახალი release consent, DB metadata წვდომა, ახალი ჰოსტინგი ან private key ჩატში |
| რევაზი + identity/data owner | რეალური თანამშრომლების IdP/MFA, role mapping, მონაცემთა/retention პასუხისმგებელი | მოთხოვნა #1-ის ხელახალი მიღება |
| რევაზი + content/AI owner | კონტენტის სახელობითი დამმტკიცებელი; provider/account/model/data terms და დღიური/თვიური ზღვარი | ფასიანი მოდელის ნაგულისხმევი ჩართვა ან fixture-ის რეალურ შედეგად მიღება |
| operations + key custodian | არსებული ნებადართული სხვა host/storage/PBS endpoint და RPO/RTO/retention | ახალი ფასიანი სერვისი ან რეალური dump-ის დაუმტკიცებელი გადატანა |
| სერვისის/ტარიფის მფლობელი | demo-ს რეალური ტარიფით ჩანაცვლებისთვის ზუსტი წესების დამტკიცება | გამოგონილი ფასები, SKU/units-ის გაიგივება ან competitor-ის ფასის გადმოღება |

IdP, AI და off-site გადაწყვეტილებები უსაფრთხო, ყველა ამ ფუნქციაგამორთული core-site
release-ს ავტომატურად არ აჩერებს. Core-ს რეალური host capture/staging პირობები მაინც აუცილებელია.

## 9. Go / No-Go და შემდეგი სესიის დაწყების წერტილი

| გამოშვების ბარიერი | დასკვნა |
|---|---|
| არსებული საინფორმაციო საიტის ხელმისაწვდომობა | **GO მიმდინარე მომსახურებისთვის**: HTTP200/TLS; ეს ახალი გამოშვება არაა |
| PR10 კერძო კანდიდატი | **GO იზოლირებული დემოსთვის**, ზუსტი1242ebc CI-ის ფარგლებით |
| ახალი core-site production release | **NO-GO ამჟამად**: host-shell წვდომა და მისგან დამოკიდებული actual rollback/hosting staging დაუდასტურებელია |
| საჯარო განაცხადები/რეალური staff | **NO-GO**: production connector/IdP/MFA/data policy/restore მიღება არ დასრულებულა |
| საჯარო რეალური AI | **NO-GO**: provider/data/content/budget და real-model ხარისხი დაუდასტურებელია |
| საჯარო ინდექსაცია/გარე შეტყობინებები | **NO-GO activation**: ცალკეული მიღება/არხი არ დამტკიცებულა; OFF შენარჩუნებულია |

შემდეგი სესია იწყება **HOST_ACCESS**-ით მხოლოდ ახალი მოქმედი OS არხის ან შეცვლილი
ავტორიზაციის ფაქტის არსებობისას. მანამდე არ გაიმეოროს უსარგებლო Validate, იგივე
პორტალის ძიება, უცვლელი runtime-ის ტესტები ან ადამიანის მიღება. თუ ეს წვდომა კვლავ
არ არსებობს, ზემოთ მოცემული ერთიანი ადმინისტრაციული მოთხოვნაა ერთადერთი core-release
გარედან გადასაჭრელი ქმედება. დასრულებულად არ ჩაითვალოს merge/deploy, რომელიც არ მომხდარა.

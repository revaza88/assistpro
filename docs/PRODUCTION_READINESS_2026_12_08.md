# ASSIST — საწარმოო მზადყოფნის კანდიდატი, 8 დეკემბერი 2026

შემდგომი კონკრეტული პაკეტი: [RELEASE_CLOSURE_PACKAGE_2026_12_08.md](RELEASE_CLOSURE_PACKAGE_2026_12_08.md).
იგი ამატებს review bundle-ს, საერთო grants renderer-ს, დაშიფრული synthetic dump-ის
restore-სა და offline provider scorer-ს; ქვემოთ მოცემული production ბარიერები კვლავ მოქმედებს.

გაგრძელების საფუძველი8c14bcd; main64551e2. სამუშაო ხე საწყისად სუფთა იყო;
PR10 Draft/open. Git/worktree და ხელმისაწვდომი ჩატების metadata-ში სხვა ამავე branch-ის
მიმდინარე ავტორის ცვლილება არ გამოვლენილა; შემდგომი უცნობი ცვლილება არ გადაიწეროს.
საწყისი head-ის CI47918607468 **success** დადასტურდა; ამ ეტაპის საბოლოო commit-ის
CI ცალკე მოწმდება PR Checks-ში. #1 მოთხოვნის ადამიანის დასტური არ განმეორებულა.

კოდის არსებული არქიტექტურა, MasterV1.2/PaletteA/Noto/slogan/mobile header/45 URL
უცვლელია. არ შეცვლილა Dokploy/production DB/main/public flags. ახალი საიტი/CRM,
AI SDK, პროვაიდერის ტრანსპორტი ან inventory ბიზნესმოდული არ შექმნილა.

ამ სესიაში საჯარო HTTP ხელახლა, მხოლოდ წაკითხვით შემოწმდა: `/health`200/Node20.19.5;
`/release.json`200/null commit/tree/dirty, საწყისი8/8 asset SHA256 ემთხვევა;
`/` და `/contact`200/noindex, contact intake-mode=disabled და info@assist.ge fallback;
`/api/chat/config`enabled=false; `/sitemap.xml`503/noindex. ეს ბოლო503 არსებული
ინდექსაციის ბარიერია, არა ამ ეტაპზე შესაკეთებელი საჯარო გააქტიურება. ფაილების
ჰეშების თანხვედრა Git-ის წარმომავლობის დადასტურებას არ უდრის.

## დარჩენილი საკითხების რეესტრი

ლოკალური Node24.23.0: check PASS; targeted release/pricing12/12; HTTP ხელახალი
იზოლირებული ჯგუფი PASS; სრული განმეორებითი npm test217 (216pass/0fail/1 DB ჯგუფის
skip); content72/72, externalCalls=0; build PASS/45 prerendered გვერდი. პირველი
სრული გაშვების ერთი HTTP startup-readiness timeout შენარჩუნებულია ლოკალურ ლოგში;
ხელახალი მიზნობრივი და სრული გაშვება წარმატებულია, timeout/მიღების წესები არ შეცვლილა.
Pre-commit ადგილობრივი build სწორად აღნიშნავს dirty=true-ს; clean runtime-ის
საბოლოო SHA/tree და PostgreSQL/browser/Lighthouse შედეგები ზუსტი HEAD-ის CI-ში
გადამოწმდეს. არ გამოიყენოთ ეს dirty build როგორც მიღებული clean არტეფაქტი.

პასუხისმგებლობა, dependency, მიღების კრიტერიუმი და evidence machine-readable ფორმით:
[PRODUCTION_GATES_2026_12_08.json](PRODUCTION_GATES_2026_12_08.json).
P0: runtime/provenance,production storage/identity,off-site recovery,explicit release.
P1: real AI,inventory tariff,Windows/device/UAT. P2: გაფართოებული აგრეგატები/მორიგე.
„ღია“ არ ნიშნავს, რომ დაკარგული თანხმობა/ტარიფი გამოგონილი default-ით ჩანაცვლდება.

## 1. ჰოსტინგის გზების შედარება და არჩევანი

[Nixpacks1.41 release](https://github.com/railwayapp/nixpacks/releases/tag/v1.41.0)
Node24 მხარდაჭერას ასახელებს; ზოგად Node docs-ში ვერსიების სია უფრო ძველია.
ამიტომ „Nixpacks Node24-ს არ უჭერს მხარს“ არ არის სწორი დასკვნა. თუმცა არსებული
ჰოსტის1.41/Node24 exact build არ გამოგვიცდია და env-ის20→24 შეცვლა alone Git metadata-ს
ვერ აგვარებს. [ოფიციალური build-type დოკუმენტი](https://docs.dokploy.com/docs/core/applications/build-type)
Dockerfile-ის build-time arguments-ს ცალკე განსაზღვრავს.

რეკომენდაციაა უკვე არსებული **Dockerfile**, რადგან Node24 build/runtime/npm ci,
non-root runtime, isolated container და strict release გზა უკვე CI-ში გამოიყენება.
ეს framework/სტეკის შეცვლა არ არის. Nixpacks რჩება ალტერნატივად, მხოლოდ იმავე
კონტრაქტის დამოუკიდებელი staging შემოწმების შემდეგ. არცერთი live builder არ შეცვლილა.

### შემოთავაზებული ზუსტი diff — არა გამოყენებული კონფიგურაცია

| პარამეტრი | BEFORE — პანელით დადასტურებული | AFTER — ცალკე დასამტკიცებელი |
|---|---|---|
| builder | Nixpacks1.41 | repository `Dockerfile`, context`.` |
| Node | explicit20 / runtime20.19.5 | Node24 ორივე stage-ში; ფაქტობრივი patch/digest ჩაიწეროს build-ისას |
| install | npm install + no-save Rollup4.24.4 | build `npm ci --include=dev`; runtime `npm ci --omit=dev --ignore-scripts` |
| NIXPACKS_* ოთხი env | Node/install/build/start overrides | წაიშალოს მხოლოდ builder ცვლილების დამტკიცებულ diff-ში |
| source metadata | unavailable/null | trusted clean checkout-იდან სრული RELEASE_COMMIT/TREE/DIRTY build args |
| start/user | npm start, explicit Config.User ცარიელია | node dist/index.js; Dockerfile USER node |
| runtime PORT/domain |3500 /assist.ge | **3500 /assist.ge შენარჩუნდეს**; Dockerfile-ის3000 default-ს runtime env გადაფარავს, healthcheck PORT-ს კითხულობს |
| public flags | production defaults გამორთულია | აშკარად disabled chat/intake/staff/AI/integration; indexing=false |
| main/autodeploy | main/On Push/ON | ახლა უცვლელი; დამტკიცებული cutover-ის trigger/ფანჯარა ოპერატორმა ცალკე შეათანხმოს |

მთლიანი review-only წინადადება:
[production-readiness.proposal.json](../deploy/production-readiness.proposal.json).
ნამდვილი build input-ები მიიღება `npm run release:inputs`-ით **სწორ clean checkout-ში**.
ბრძანება მხოლოდ Git-ს კითხულობს/JSON-ს ბეჭდავს; არაფერს deploy-ავს და env-ს არ ცვლის.
Dirty ან Git-less წყაროზე იგი უარს ამბობს, inherited RELEASE_* მნიშვნელობებს არ ენდობა.
მისი რეალური output უნდა გადაეცეს ზუსტად იმავე deployment-ის build-time arguments-ს
trusted operator/build orchestration-ით. არ ჩასვათ დღევანდელი SHA მუდმივ env-ში.
ამ mapping-ის რეალურ Dokploy-ზე გაშვება და build-ის ტრიგერი ცალკე თანხმობას ელის.

### შესრულებული release შესწორება

`releaseSource` ახლა რეალურ Git checkout-ს ადარებს მიწოდებულ SHA/tree/dirty-ს და
წინააღმდეგობას უარყოფს; dirty source-ზე RELEASE_DIRTY=false აღარ მუშაობს.
Git-less build იღებს ან სამივე ნამდვილ build input-ს, ან სამივე უცნობად რჩება;
ნაწილობრივი/არასწორი metadata უარყოფილია. არსებული strict HTTP audit უცვლელია:
unknown/dirty/wrong SHA/asset drift კვლავ FAIL. Docker build-context-ში Git რომ არ
არის, Git-less ტესტი მაინც სრულდება; actual-Git ტესტი იქ ცალკე skip-ია, runner-ზე სრულდება.

### Rollback

ძველი მიმდინარე image **local image ID**:
`sha256:2967a01c0a7f8de4cb6b9ca776d00c4c7bc0be83caf6f1a64966000a3f4b1f3b`.
ეს არ ჩათვალოთ ავტომატურად registry pull-ის manifest digest-ად. ჰოსტზე შესაბამისი
იმიჯის durable retention/rollback tag და დაცული env/provider/domain snapshot ახლა
არ შექმნილა. დამტკიცებამდე არსებული სამუშაო იმიჯი არ დაიპრიუნოს.

დამტკიცებული cutover-მდე ოპერატორი ინახავს immutably იდენტიფიცირებულ ძველ image-ს,
საიდუმლო env snapshot-ს root-only/დაშიფრულ ადგილას და rollback target-ს. ჩავარდნისას
იმავე service-ში აბრუნებს image/env/port3500-ს; ამოწმებს health/runtime/source identity
იმ სიზუსტით, რაც ძველ რელიზს რეალურად აქვს (ძველი null არ გამოცხადდეს strict PASS).
Named data/backup volumes უცვლელი რჩება. App rollback-ისას არ ჩამოიშალოს additive
მიგრაციები/ისტორია; საჭირო data restore — ახალ იზოლირებულ DB-ში, შეჯერებით და ცალკე
თანხმობით. თუ rollback-ის წინ writes იყო, ძველ image-ზე დაბრუნება მათი დაკარგვის
ნებართვა არ არის: ჯერ მიღება ითიშება და მონაცემთა თავსებადობა მოწმდება.

## 2. მონაცემთა მუდმივი საცავი და იდენტობა

დადასტურებულია არსებული PostgreSQL17 named volume/private network; website ჯერ
მასთან დაკავშირებული არ არის. Existing FileStorage ვერ გახდება საჯარო intake-ის
დროებითი production საცავი, რადგან running website-ს data mount არ აქვს.

Production design review-only JSON-შია; მოქმედი `postgres-test`/numeric-loopback/
assist_test_* დამცავი წესები **არ მოხსნილა**. არსებული SubmissionStorage/API/outbox/
staff_requests გამოიყენება; production activation ცალკე კონფიგურაცია/ნებადართული
ქსელია და არა test URL-ის პირდაპირი გადაწერა. Migrator-ს ეკუთვნის001–008 DDL;
runtime-ს მხოლოდ საჭირო table/column DML, არა superuser/DDL/immutable audit deletion.
Secret-ები არ გადადის build args/client/Git/log-ში. Cross-host DB transport მოითხოვს
verify-full TLS-სა და სწორ CA/hostname-ს; იმავე private host-ის transport პოლიტიკას
security owner ამტკიცებს, TLS-ის არსებობა ახლა არ გვივარაუდია.

IdP არჩევანი დარჩეს [არსებულ გადაწყვეტილების პროექტში](STAFF_IDENTITY_DECISION.md):
უკვე ნებადართული ორგანიზაციული IdP თუ არსებობს, არ შეიქმნას მეორე. საჭიროა issuer/
audience/state/nonce/PKCE/MFA, named identities/roles/assignee mapping, offboarding,
recovery და session revocation-ის მიღება. ხელოვნური მომხმარებლები არ იმპორტდება live-ში.
რევაზი უკვე მიმღებია; დამადასტურებელი პირის თავიდან არჩევა არ გვჭირდება.

### SQL metadata inventory — მოთხოვნილი მინიმალური წვდომა

[production-inventory.readonly.sql](../deploy/production-inventory.readonly.sql)
არის მხოლოდ მომზადებული READ ONLY transaction: DB version/size, assist_intake
relations/owners, pg_stat estimated rows, უფლებები და როლის ატრიბუტები. Payload,
პაროლი, pg_authid, აქტიური SQL ტექსტი ან კონტაქტები არ იკითხება; DDL/GRANT არაა.
საჭიროა არსებულ სწორ DB-ზე CONNECT და შესაბამისი metadata-ს წაკითხვის ნებადართული
არხი. estimated row count ზუსტ შეჯერებად არ ჩაითვალოს. ზუსტი migration checksums/
counts-ისთვის მფლობელმა ცალკე დაადასტუროს ველები/წვდომა; სრული PII SELECT მხოლოდ
ინვენტარის გამო არ მოითხოვოთ. SQL **production-ზე არ გაშვებულა**.

## 3. Off-site backup და აღდგენა

ახლა დასტურდება მხოლოდ daily dump,14-day local retention და25h freshness guard.
Off-site minimal პროექტი (არჩევანი/ხარჯი/პარამეტრები დამტკიცებული არაა):

- Operations ირჩევს არსებულ ნებადართულ სხვა ჰოსტს/object storage-ს; ახალი ფასიანი
  ანგარიში/პროვაიდერი ახლა არ იქმნება. Writer credential შეზღუდულია ASSIST prefix-ზე;
  recovery credential და encryption private key ცალკე პასუხისმგებელთან ინახება.
- Dump დაშიფროს დამტკიცებულმა mature tool-მა (მაგალითად age recipient encryption),
  მხოლოდ public recipient ჰოსტზე. Transport გამოიყენებს HTTPS/SSH verified identity-ს;
  backup metadata შეიცავს archive hash/bytes/time/source/schema version-ს, არა payload-ს.
- შემოთავაზება:7 daily/4 weekly/3 monthly off-site ასლი; deletion/immutability/access
  პოლიტიკა მონაცემთა მფლობელმა დაამტკიცოს. Retention ავტომატურად არ გააქტიურებულა.
- საწყისი განსახილველი მიზანი RPO≤24h/RTO≤4h. ყოველდღიური ასლი1hRPO-ს ვერ ჰპირდება;
  უფრო მკაცრ მოთხოვნას სხვა cadence/WAL და capacity review სჭირდება. მიზნები არაა
  დადასტურებული SLA. Alert freshness/transfer failure-ს და რეალურ on-call მიმღებს ამოწმებს.
- ყოველთვიური synthetic restore; კვარტალური ნებადართული populated off-site recovery
  rehearsal. დაუდასტურებელი archive ან marker healthy აღდგენის წარმატებას არ ნიშნავს.

ნებადართული restore-ს ოპერატორი ახალ ცარიელ DB/ჰოსტზე ახორციელებს: გადმოტანა→hash
შემოწმება→ცალკე custodian-ით გაშიფვრა→pg_restore --exit-on-error --no-owner --no-acl→
15 ცხრილის/ID/timestamp precision/sequences/history/outbox/budget შეჯერება→მიგრაციების
checksum→least-privilege app replay/როლების ტესტი→გაზომილი recovery time→მფლობელის მიღება.
არ გამოიყენოთ pg_restore --clean live DB-ზე. Secrets/sessions-ის დაბრუნება საჭიროებს
რეალური identity revocation/recovery პოლიტიკას; QA-ის სესიის restore ვერ ხდება live IdP მიღება.

ამ ეტაპზე existing synthetic harness აღადგენს15 ცხრილს სხვა DB-ში იმავე disposable
PostgreSQL-ზე. დაემატა per-table source/restored counts, exact-match, dump bytes/SHA,
backup/restore duration და sequences/ledger replay მტკიცებულება. ეს **არ არის სხვა
ჰოსტი, off-site ქსელი, რეალური მონაცემი ან production restore**.

## 4. AI, კალკულატორი და UI/SEO

[ერთნაირი Gemini/OpenAI/Claude შეფასების გეგმა](AI_PROVIDER_EVALUATION_2026_12_08.md)
ინარჩუნებს27 წყაროს/72 fixture შემთხვევას და deterministic tools-ს. Real API/key/
budget/data terms არ გააქტიურებულა. [Inventory audit](INVENTORY_SCOPE_2026_12_08.md)
ადასტურებს, რომ აქ ცალკე inventory calculator არ არსებობს; SKU/units და10% მხოლოდ
ტარიფის მფლობელის დასამტკიცებელი acceptance contract-ია. ახალმა ტესტმა დაიცვა
ბუღალტრული მოდელი ამ დაუმტკიცებელი input-ების ჩუმი გამოყენებისგან.

UI/SEO არ შეცვლილა. იგივე CI ასრულებს45 ლოკალიზებულ URL×4სიგანეს,45 public axe,
30 UI გზას,72 fixture შეფასებას,PG ჯგუფს და სამ-run Lighthouse მედიანას. Windows-ზე
დაწყებისას თავისუფალი RAM დაახლოებით328MiB იყო; local Docker image guard≥1GiB და
Windows Lighthouse after არ დაირღვა/არ გადაუვლია. Linux PASS მათ ვერ ჩაანაცვლებს.
ფიზიკური ტელეფონი/რეალური screen reader ამ სამუშაოში არ გამოყენებულა.

## 5. Go/No-Go და რევაზის ერთი პრიორიტეტული სია

| ბარიერი | განსახილველი დასკვნა |
|---|---|
| release კონტრაქტი/იზოლირებული Node24 | Go მხოლოდ საბოლოო ზუსტი HEAD-ის CI-ის წარმატების შემდეგ |
| production Node24/commit/tree/dirty | No-Go სანამ დამტკიცებული Dokploy diff რეალურად არ გამოიცდება |
| იზოლირებული storage/restore | Go მხოლოდ შესაბამისი ახალი QA მტკიცებულებით |
| production persistent intake/identity | No-Go: activation/network/least-privilege/IdP/MFA ჯერ არაა მიღებული |
| off-site disaster recovery | No-Go: target/key custody/RPO/RTO და სხვა ჰოსტის restore დაუდასტურებელია |
| AI fixture / real provider | fixture რეგრესიის Go; real provider No-Go პირობებისა და შეფასების გარეშე |
| inventory მოქმედი თანხა | No-Go: ცალკე მოდული/დამტკიცებული ASSIST tariff არ არსებობს |
| Linux UI/perf/SEO | მხოლოდ exact-head CI-ის შედეგის მიხედვით; Windows/device ნაწილი ღიაა |
| საჯარო ჩართვა | No-Go: ცალკე release/flags თანხმობისა და აუცილებელი P0 ბარიერების გარეშე |

**რევაზის გადაწყვეტილებები ამ თანმიმდევრობით:**
1. დაამტკიცეთ/შეასწორეთ ზემოთ მოცემული Dockerfile build diff და trusted inputs-ის
   კონკრეტული deployment mapping; შესრულებაზე ცალკე თანხმობა უცვლელად საჭიროა.
2. დაადასტურეთ metadata-ს read-only SQL არხი და კერძო production-like staging-ის
   მისაღები საზღვარი; მონაცემთა/identity/აღდგენის პასუხისმგებლები და retention.
3. აირჩიეთ off-site target/key custodian და მისაღები RPO/RTO/retention; შემდეგ ნებადართული
   restore rehearsal. ახალი provider account/წვდომის გაფართოება თავისით არ შეიქმნას.
4. მხოლოდ შემდეგ: AI-ს model/account/terms/ბიუჯეტი/კონტენტის მფლობელი; inventory-სთვის
   დამტკიცებული tariff/version. ეს გადაწყვეტილებები არსებულ კერძო პილოტს არ აუქმებს.

არ მოგეთხოვებათ ხელახლა #1-ის მიღება, მიმღების არჩევა, ლოგოს/ფერების დამტკიცება
ან ახალი CRM/ბაზის vendor. სისტემა სრულად production-ready-დ არ ცხადდება.

# გამოშვების კონკრეტული პაკეტი — 2026-12-08

საწყისი d53a01c/CI47923148993 შენარჩუნებულია; მიმდინარე ეტაპი არც live ცვლილებაა და
არც production activation. #1-ის ადამიანის მიღება აღარ მოითხოვება. Master V1.2,
პალიტრა, სლოგანი, 45 გვერდი, API და test-only numeric-loopback დაცვები უცვლელია.

## ერთი შემოწმებადი release bundle

`npm run release:bundle` მხოლოდ clean trusted Git checkout-ზე ქმნის
`.artifacts/release-bundle/<full SHA>/plan.json` და `runtime-grants.review.sql`-ს.
პაკეტი შეიცავს ნამდვილ commit/tree/dirty-ს, Node ვერსიას, რვა migration-ის
normalized-LF SHA256-ს, არსებულ Dokploy target-სა და ზუსტ BEFORE/AFTER diff-ს.
იგი არ კითხულობს secret-ებს, არ უკავშირდება DB/ჰოსტს და არაფერს deploy-ავს.
CI იმავე commit-ზე ამზადებს bundle-ს, აშენებს არსებულ Dockerfile-ს და ამოწმებს
Git-less build/runtime Node24-ს,11 initial hash-სა და wrong-SHA უარყოფას.

| პანელის ველი | BEFORE | AFTER — მხოლოდ ცალკე თანხმობით |
|---|---|---|
| Build type | Nixpacks1.41/Node20 | არსებული Dockerfile/context`.`; Node24 |
| Install | npm install + Rollup4.24.4 override | Dockerfile-ის npm ci, არსებული lockfile |
| Build args | source identity უცნობია | bundle-ის RELEASE_COMMIT/TREE/DIRTY, იმავე checkout/image-ისთვის |
| Runtime/domain | PORT3500/assist.ge | PORT3500/assist.ge უცვლელი; USER node |
| Main On Push | ჩართულია | ამ დავალებაში უცვლელია; main არ merge-დება |
| Public flags | გამორთული | გამორთული რჩება |

Dokploy-ში build args-ის მხარდაჭერა დოკუმენტირებულია, ავტომატური Git tree mapping
არ მიგვიღია ნავარაუდევად. Operator-მა approved source bundle-ის inputs უნდა გადასცეს
ზუსტად იმავე source deployment-ს; SHA მუდმივ env-ში არ შეინახოს. რეალური Dokploy
staging service ამ დავალებისთვის არ შექმნილა; ადგილობრივი/CI private staging უკვე
ნებადართული იზოლირებული გზაა. პანელის live builder არ შეცვლილა.

Cutover-მდე: შეინახოს ძველი image (local ID2967a01c…4b1f3b registry digest არ არის),
დაცული env/domain/provider snapshot და გასაშვები rollback target. ახალ private
image-ზე health/strict audit/disabled flags შემოწმების შემდეგ მხოლოდ დამტკიცებულ
ფანჯარაში მოხდეს switch. ჩავარდნისას დაბრუნდეს ძველი image/env/PORT3500;
volumes არ წაიშალოს, migrations არ ჩამოიშალოს, writes არ დაიკარგოს. რეალური
rollback image retention/traffic switch ჯერ ოპერატორის დასადასტურებელია.

## PostgreSQL-ის მინიმალური პაკეტი

`scripts/lib/runtime-grants.mjs` არის საერთო SQL renderer: არსებული isolated grant
გზა და production review SQL ერთსა და იმავე column grants-ს იყენებს. Test connector-ის
URL/სახელის/host-ის დაცვები ისევ ცალკე, უცვლელად მოქმედებს. Runtime-ს არ ენიჭება
schema ownership, DDL, role/password ცვლილება ან history UPDATE/DELETE. Production
proposal-ში test_staff_receipts წვდომა გამორიცხულია; sequences ჩამოთვლილია ცალობით.
ახალი roles NOLOGIN ჯგუფებია — რეალურ თანამშრომლებს ან საერთო პაროლს არ ქმნის.

SQL არის review-only: existing roles-ზე CREATE ROLE განზრახ ჩავარდება; actual schema
ownership/არსებული ზედმეტი grants წინასწარ read-only inventory-ით უნდა შეჯერდეს.
Migrator უნდა ფლობდეს assist_intake-ს და მხოლოდ ის ასრულებდეს001–008 checksum
მიგრაციას; runtime login-ს migrator membership არ მიეცეს. რვა ფაილის checksum და
რეალური migration/replay/restart/role/outbox ტესტები CI-ში მოწმდება.

ქსელი: იგივე არსებული PG17/named data volume/private network; DB public port არა.
Website attachment, runtime login/secret mount და production connector activation
დარჩეს დასამტკიცებელ ცალკე ცვლილებად. ამ პაკეტს production connector არ ჩაურთავს.
IdP/OIDC/PKCE/MFA/ინდივიდუალური role mapping, revocation/recovery და retention ჯერ
რეალურ ინტეგრაციას/პასუხისმგებელს ელის; fixture password login არ არის production MFA.
ლოგებში რჩება request ID/action/error code; არა payload, სრული ჩატი, cookie ან secret.

## დაშიფრული backup/restore მიღება

CI-ის არსებული disposable PG harness რეალურ synthetic populated dump-ს GnuPG
AES256-ით შიფრავს, ცალკე local recovery copy-ის ჰეშს ამოწმებს, არასწორ გასაღებსა და
დაზიანებულ ciphertext-ს უარყოფს, შემდეგ წარმატებით გაშიფრულ bytes-ს რეალურად
აღადგენს სხვა ცარიელ DB-ში. კვლავ შედარდება15 ცხრილი/ID/sequence/history/outbox/AI
ledger. Passphrase შემთხვევითია, subprocess stdin-ით გადადის, არც argv/env/log-ში
და არც artifact-ში არ იწერება. პირადი GPG home არ გამოიყენება. არქივები/გასაღებები
Actions artifacts-ში არ იტვირთება; იტვირთება მხოლოდ sanitized evidence.

ეს არის **same-host-copy fixture**, არა სხვა ჰოსტზე transfer/restore ან custodian-ის
მიღება. რეალური off-site ბარიერი ღია რჩება. [GnuPG-ის ოფიციალური პარამეტრები](https://gnupg.org/documentation/manuals/gnupg/GPG-Esoteric-Options.html)
გადამოწმდა; წარმოებისთვის recipient-key custody/age ან დამტკიცებული GPG პროცედურა
ოპერატორმა ცალკე შეათანხმოს. CI-ის ერთჯერადი symmetric key წარმოების გეგმა არ არის.

სხვა ჰოსტის მიღების ჩანაწერში აუცილებელია: ნებადართული source/target host IDs,
არქივის/გადატანის hash/time/bytes, key custodian-ის დასტური (არა გასაღები), schema
version,15 table reconciliation, replay/role test, end-to-end RTO და ბოლო recoverable
დრო/RPO, პასუხისმგებლის მიღება. წინადადება RPO24h/RTO4h,7daily/4weekly/3monthly;
ეს ჯერ შეთანხმებული SLA/retention არაა. Live DB-ზე restore/--clean აკრძალულია.

## AI-ის შედარება და inventory საზღვარი

`npm run qa:provider-comparison` ქმნის ერთსა და იმავე72-case KA/EN/RU JSON-ს Gemini,
OpenAI და Claude-სთვის, source/version/expected service-ით. `--score` იღებს მხოლოდ
bounded synthetic observation JSON-ს .artifacts/provider-comparison-ში; ამოწმებს72
unique IDs-ს, source/topic/service match-ს, model-price/privacy დარღვევას, handoff-ს,
p95-ს და supplied token usage/rates ღირებულებას. არ ინახავს თავისუფალ პასუხებს და
არ ახორციელებს API/network calls-ს. Rates/date/model/terms approval operator-ს ეკუთვნის.
Scorer-ის contract fixture არც რეალური მოდელის ხარისხია, არც ენობრივი რედაქტორის
დასტური; factual accuracy/KA ბუნებრიობა/უარის ხარისხი ცალკე ადამიანის rubric-ით
შეფასდეს. Retry/cache/tool ხარჯები invoice-სთან შეჯერდეს.

დამოუკიდებელი [inventory specification](inventory-calculator.spec.json) განსაზღვრავს
SKU/units/equipment/location/barcode/expert review-ს.10% მხოლოდ დაუმტკიცებელი
proposal-ია უცნობი charge base-ით; თანხის გამოთვლა გამორთულია. არსებული ბუღალტრული
კალკულატორი უცვლელია. შესაბამისი ფორმა/ახალი ბიზნესმოდული არ დამატებულა.

## მოკლე release checklist

| საკითხი | მინიმალური შემდეგი მოქმედება | Go/No-Go |
|---|---|---|
| Private source/build/storage fixtures | exact-head სრული CI და artifacts | Go მხოლოდ წარმატებული შედეგით |
| Dokploy cutover/provenance | რევაზი ამტკიცებს bundle diff-ს; ოპერატორი ამზადებს protected rollback და იმავე-source build mapping-ს | No-Go production |
| Production storage/identity | protected read-only SQL inventory; არსებული ქსელი/roles/secret/IdP MFA/retention-ის დამტკიცებული activation | No-Go |
| Off-site | რევაზი ირჩევს target/key custodian/RPO/RTO; ნებადართული სხვა-host synthetic rehearsal | No-Go |
| Real AI | model/account/terms/content owner/token rates/budget და ერთი corpus-ის რეალური შეფასება | No-Go |
| Inventory თანხა | ტარიფის მფლობელი ამტკიცებს version/base/equipment/location/tax/rounding-ს | No-Go |
| Windows/physical phone | საკმარისი RAM/რეალური მოწყობილობა; Linux არ ცვლის ამ მტკიცებულებას | ღია |
| Main/public switches | აუცილებელი P0-ების დახურვა და ცალკე release თანხმობა | No-Go |

ზუსტი საბოლოო commit/CI/artifact ბმულები იწერება Draft PR10-ის ზედა ანგარიშში;
არ შეიცვალოს უკვე შემოწმებული source მხოლოდ თვითრეფერენციული SHA-ის ჩასაწერად.

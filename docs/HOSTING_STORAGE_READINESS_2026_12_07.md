# ჰოსტინგის წარმომავლობა და მუდმივი საცავი — 7–8 დეკემბერი 2026

**განახლება8დეკემბერს:** მომხმარებელმა Dokploy-ში შესვლა დაასრულა;
[ავტორიზებული read-only აუდიტი](DOKPLOY_READONLY_AUDIT_2026_12_08.md) ადასტურებს Nixpacks/Node20 pin-ს,
deployment64551e2→build/running image-ის დამთხვევას, PG volume/private network-სა და
11 რეალურ backup archive-ს. ქვემოთ არსებული „authenticated წვდომა არ გვაქვს“ ახლა
ისტორიულია. Runtime metadata, website-ის PG მიერთება და off-site restore კვლავ ღიაა.

ფარგლები: დამოუკიდებელი read-only production შემოწმება, არსებული გამოშვების
გზისა და საცავის დაცვების შეფასება, იზოლირებული PostgreSQL QA. არ შესრულებულა
main merge, deployment, live DB/hosting/env/network ცვლილება ან საჯარო POST.
მოთხოვნა #1-ის [ადამიანის მიღება](HUMAN_ACCEPTANCE_2026_12_07.md) ძალაშია.

## ჰოსტინგი — მიმდინარე ფაქტები

| შემოწმება | შედეგი |
|---|---|
| `https://assist.ge/health` | 200; website Node20.19.5, Linux/x64 |
| `/release.json` | 200/no-store; commit/tree/dirty=null; built_at2026-11-27 |
| manifest-ის რვა JS/CSS ფაილი | ყველა bytes/SHA-256 ემთხვევა საკუთარ manifest-ს |
| ზუსტი Git წარმომავლობა | ვერ დადასტურდა; ჰეშების დამთხვევა SHA/tree-ს არ ანაცვლებს |
| მთავარი/კონტაქტი | 200; HTML და X-Robots-Tag noindex; intake disabled |
| ჩატი | enabled=false, mode=disabled, testIntakeEnabled=false |
| sitemap | 503/noindex — შენარჩუნებული განზრახ გაშვების ბარიერი |
| SSL | TLS1.3, ვალიდური Let's Encrypt; ვადა2027-01-31-მდე |
| Dokploy `https://host.marte.team` | ბრაუზერში Sign in; authenticated სესია არ დადასტურდა |
| მიმდინარე გარემოს წვდომები | DOKPLOY_API_KEY/URL, SSH agent და SSH config არ არის |

არსებული სამიზნე უცვლელია: პროექტი `assist.ge`/`hAtHi-5mzzlhRONLpsdGW`,
production `qiexmRohcyzhm8aiHSBTS`, website `pUwwUggxlSMtbimkuuNPh`,
Compose `7dFwmynNZPZifsaMys4O0`. ახალი ინფრასტრუქტურა არ შექმნილა.
Current image digest, რეალური build type/command, host capacity, network/volume,
მიმდინარე env და backup-ის ასაკი ავტორიზებული panel/host წვდომის გარეშე უცნობია.

## დამოუკიდებლად შესრულებული და დახურული ნაწილი

- არსებული `deploy.sh`, `compose.yaml`, Node24 `Dockerfile`, releaseSource და
  strict audit შეედარა ერთმანეთს. წყაროს SHA/tree build არგუმენტების გზა არსებობს;
  რეალურ Dokploy-ში მისი გამოყენება არ დადასტურებულა.
- release-ის ორი მიზნობრივი ტესტი PASS: არასწორი SHA და შეცვლილი asset უარყოფილია.
  აუდიტის წესები უცვლელია.
- ინფრასტრუქტურის Compose-ის `config --quiet` PASS, live `up/deploy` არ გაშვებულა.
- არსებული release environment validator უსაფრთხო `INTAKE_MODE=disabled` და
  `INDEXING_ENABLED=false` კონფიგურაციაზე PASS; ეს იყო მხოლოდ ადგილობრივი პროცესი.
- ახალ იზოლირებულ PostgreSQL17 გარბენში staff QA PASS: restart/session,
  lost-response replay/409/new intent, განსხვავებული როლების denial, უცვლელი ისტორია,
  disabled intake/panel, outbox/failure/retry. 30 კლიენტის API გზა PASS;
  ამ ახალ გარბენში **0 browser გზა** — ისინი ახალ UI მტკიცებულებად არ გასაღდეს.
- populated restore-ზე 15 ცხრილი და sequences ემთხვევა; policy/periods/runs-ის
  იგივე run-ის replay ახალ ხარჯს არ ქმნის. წყარო7c4b2ca; გაშვებული runtime5d6e6df.
  მხოლოდ `.invalid` კონტაქტები, fixture AI/receiver, 0 გარე შეტყობინება.

ეს არის ლოკალური disposable PostgreSQL-ის გამძლეობის მტკიცებულება, არა ცოცხალი
ბაზის, მუდმივი ჰოსტინგის volume-ის ან სხვა ჰოსტზე disaster recovery-ის დადასტურება.

## გამოვლენილი CI ბლოკერი და მიზნობრივი შესწორება

[CI47903796599](https://github.com/revaza88/assistpro/actions/runs/47903796599)
გაჩერდა dependency gate-ზე: 5 finding (4 moderate/1 low), high/critical0.
აპლიკაციის ტესტები/build ამ გარბენში გამოტოვებულია, არა წარმატებული.
`npm audit --omit=dev` ცალკე0 იყო; პრობლემა LHCI-ის dev ხელსაწყოებშია.

წყაროები: [glob advisory](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g),
[minimatch advisory](https://github.com/advisories/GHSA-3924-r96c-gp9w).
არ მიღებულა audit-ის შემოთავაზებული ძველ LHCI0.3.3-ზე დამაზიანებელი დაბრუნება.

მიზნობრივი overrides: `@lhci/cli`-ის chrome-launcher0.13.4→1.2.3 და მხოლოდ
მოწყვლადი minimatch11.0.6–11.0.9→11.0.10. ძველი rimraf/glob7 ჯაჭვი ამოღებულია.
LHCI0.16.1, Lighthouse13.6.0, ყველა performance ზღვარი და აპლიკაციის კოდი უცვლელია.
Node24-ზე LHCI-ის რეალური CommonJS utils-ის import და browser discovery PASS:
`Launcher.getInstallations()` შენარჩუნებულია; require(ESM) ამ runtime-ზე მუშაობს.
რეალურ collect/assert თავსებადობას ამავე PR-ის სრული Linux CI ამოწმებს.
შესწორების შემდეგ ლოკალური სრული npm audit0; check PASS;214tests:213pass/1 DB group
skip/0fail; build PASS. შედარდა lockfile-ის20 შეცვლილი path: ყველა მხოლოდ dev-ია.
ადგილობრივი შუალედური build-ის dirty=true სწორად შენარჩუნდა; ის გაყინულ არტეფაქტად
არ ჩაითვალა. CI-ის მიმდინარე შედეგი ნახეთ PR Checks-ში; ძველი success ახალ
commit-ს არ მიეწეროს. გაყინული ადამიანის მიერ ნანახი5d6e6df არტეფაქტი არ შეცვლილა.

## მუდმივი საცავის კონკრეტული საინჟინრო ზღვარი

`server/postgres-test-config.ts` განზრახ კრძალავს production host-ს, public bind-ს,
რეალურ `assistpro` DB-სა და `SUBMISSION_STORAGE=postgres`-ს. `DATABASE_URL` ავტომატურად
არ გამოიყენება. იგივე დაცვის ქვეშაა migration/import/grants; importer მხოლოდ
`.artifacts`/სინთეზურ `.invalid` მონაცემებს იღებს. ეს დაცვები არ მოხსნილა.

უკვე არსებული ინფრასტრუქტურის გამოყენებამდე საჭიროა ცალკე განხილული production
configuration/adapter activation, private network/TLS-ის რეალური არჩევანი,
migrator/runtime იდენტობების გაყოფა, ინდივიდუალური IdP/MFA და მონაცემთა პოლიტიკა.
API/storage/outbox/staff_requests თავიდან არ უნდა შეიქმნას.8 არსებული migration-ის
checksum/transaction lock და runtime-ის შეზღუდული უფლებები შესანარჩუნებელია.

ოპერატორის `verify-assist-infrastructure.sh` რეალურ backup-ს დროებით ბაზაში აღადგენს
და `public` schema-ის ცხრილებს ითვლის. ეს მარტო `assist_intake`-ის 15 ცხრილის
შეჯერებას არ ამტკიცებს; live გამოყენებამდე უნდა დაემატოს შეთანხმებული მონაცემების
ცხრილების/ID/მიკროწამის/sequences/history/outbox-ის შედარება. ამ სკრიპტის live გაშვება
არ შესრულებულა: ის დროებით ბაზას ქმნის/შლის და ცალკე ნებართვას საჭიროებს.

## ზუსტად რა წვდომა და თანხმობა აკლია

| საჭიროება | მინიმალური მოცულობა / შემდეგი მოქმედება |
|---|---|
| არსებული Dokploy-ზე read-only წვდომა | სწორედ ზემოთ მითითებული project/service: Build Type/command/Node; ბოლო deployment logs/source SHA/image digest; env **სახელები**, საიდუმლოების დაფარვით; Compose Raw/network/volume/health |
| არსებული ჰოსტის/DB-ის metadata | არსებული ავტორიზებული operator/session ან scoped წაკითხვის ანგარიში: DB version/schema/migration checksums/roles/volume/ports; უახლესი backup დრო/ზომა/hash და disk capacity. პაროლის/გასაღების ჩატში გადმოტანა არ არის საჭირო |
| კერძო production-like staging-ის შემდეგი ნაბიჯი | ნებართვა არსებული ინფრასტრუქტურის კონკრეტულ ქსელსა და იზოლირებულ staging DB-ზე adapter/migration/IdP ინტეგრაციისთვის; live ბაზა და საჯარო მიღება კვლავ OFF |
| მონაცემები/აღდგენა | მონაცემთა მფლობელი, legacy წყაროს შეთანხმებული ინვენტარი ან ცარიელი გაშვება; retention; off-site ადგილი/დაშიფვრის მფლობელი; მისაღები RPO/RTO და restore პასუხისმგებელი. დღიური იმავე-დისკის dump off-site გარანტია არ არის |
| რეალური ცვლილების ნებართვა | მხოლოდ კონკრეტული diff/image/rollback გეგმის განხილვის შემდეგ — არსებული website-ის Node24/build metadata ცვლილება. ეს ანგარიში ამის შესრულების ნებართვა არ არის |

პირველი პრიორიტეტია **არსებული Dokploy-ის წაკითხვითი წვდომა**. ამის შემდეგ შეიძლება
მინიმალური ფაქტობრივი build diff-ის დასრულება, არა უცნობი build ბრძანების გამოცნობა.

## მინიმალური ცვლილებისა და rollback-ის გეგმა

1. read-only შეინახოს არსებული service/image digest/env-ის დაცული ასლი და deployment
   წყარო; დაიდენტიფიცირდეს რეალური build type. არ შეიცვალოს autodeploy/main.
2. თუ service არსებული Dockerfile-ით შენდება, trusted clean checkout-ის სრული
   `git rev-parse HEAD`/`git rev-parse 'HEAD^{tree}'` და dirty სტატუსი გადაეცეს
   `RELEASE_COMMIT/RELEASE_TREE/RELEASE_DIRTY` build args-ად. გამოიყენეთ არსებული
   `deploy.sh`/compose mapping; dirty წყარო clean-ად არ გამოცხადდეს. სხვა build type-ზე
   ზუსტი mapping პანელის ფაქტობრივი კონფიგურაციის შემდეგ მომზადდეს.
3. ცალკე ნებადართულ private staging-ზე Node24 runtime და strict audit FULL_SHA;
   wrong SHA უნდა ჩავარდეს. intake/chat/staff/integration disabled, indexing=false.
4. ნებადართულ DB staging-ზე8 migration, runtime grant, შეჯერებული test import,
   restart/replay/restore/off-site rehearsal. რეალური მონაცემები მხოლოდ მფლობელის
   ცალკე თანხმობით. test-only importer/ანგარიშები live-ში არ გადაიტანოთ.
5. მხოლოდ ცალკე release ნებართვის შემდეგ website განთავსდეს; ჩავარდნისას იგივე
   service დაბრუნდეს შენახულ მუშა image/env-ზე. volumes/history არ წაიშალოს;
   additive DB schema ჩვეულებრივი app rollback-ისას არ ჩამოიშალოს. მონაცემთა restore
   ცალკე ბაზაში, შეჯერებითა და მფლობელის თანხმობით.

შედეგი: ლოკალური release/storage კონტრაქტი შემოწმებულია; **საჯარო Git provenance
და საწარმოო მუდმივი მიღება ჯერ ვერ დადასტურდა**. მიზეზი ზემოთ ჩამოთვლილი რეალური
წვდომისა და production activation-ის არქონა, არა კერძო ადამიანის მიღების გამეორებაა.

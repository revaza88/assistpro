# კლიენტის მიღების კერძო პილოტი — ახალი შემოწმება

საწყისი a69aaf0. შემოწმებული კოდი/ჰარნესი:
`be7b8f71f0b59776f10c230418a920f1f6a43624`, tree
`a0ca4ddd6c04dec8f75bb366b6c118cd44671448`, release dirty=false.
Windows, Node26.13.1, Chrome158.0.8127.88 headless, PostgreSQL17.12,
production build, numeric-loopback მხოლოდ; 2026-12-02.
სუფთა წყაროს manifest/HTTP აუდიტი ამავე SHA/tree-სა და 11 აქტივს ადასტურებს.
შემდგომი მტკიცებულების commit აპლიკაციის კოდს არ ცვლის.

## რა შეიცვალა

- `migrations/007-intake-lifecycle.sql`: მინიმალური ეტაპი იმავე staff_requests-ზე.
- `server/staff/service.ts`: უფლებები, მოკლე ტრანზაქცია/version, ისტორია,
  განმეორების კონტროლი, გადაწყვეტილებული განაცხადების კონვერსია.
- `server/staff/routes.ts`, `view.ts`: იგივე დაცული POST/CSRF და native ფორმა;
  დამუშავების სტატუსი და კლიენტის ეტაპი ცალ-ცალკეა.
- იზოლირებული migration/grant სკრიპტები, `lifecycle.test.ts`, 30 შემთხვევის
  `client-journey-cases.mjs` და არსებული QA-ში ჩართული `client-journey-checks.mjs`.
- უცვლელია საჯარო დიზაინი, MasterPNG, 72 AI შეფასება, API, კონტაქტის ფორმა,
  კალკულატორის წესები, მრავალენოვანი SEO და production-ის ბარიერები.

პირველი browser გაშვება დაეცა ზუსტი processing-status ტექსტის შემოწმებაზე:
ახალი stage იმავე badge-ში იყო. ისინი ცალკე გამოვყავით; ყველა შესაბამისი
შემოწმება ხელახლა გაიარა. ჩავარდნილი გაშვება წარმატებად არ ჩაითვალა.

## მიღების მატრიცა

ყველა ფაილი ქვემოთ [მტკიცებულებების საქაღალდეში](qa/2026-12-02-client-intake/).

| კრიტერიუმი | ახალი შედეგი | მტკიცებულება / ფარგლები |
|---|---|---|
| check/test/build | PASS;209 ტესტი,208 pass,0 fail,1 DB group skip ჩვეულებრივი npm test-ისას | check.txt,unit.txt,build.txt |
| ცალკე რეალური PostgreSQL რეგრესიები | 12/12,0 skip | postgres-tests.txt |
| არსებული AI შეფასებები | 72/72 fixture;0 გარე გამოძახება/ხარჯი | content.txt; რეალური მოდელის შეფასება არ არის |
| განსხვავებული კლიენტების სცენარები | 30; KA10/EN10/RU10;10 ინდუსტრია,2 მომსახურება თითო შემთხვევაში | client-journeys.json → cases |
| AI პასუხი და წყარო | თითო შემთხვევაში რეალური loopback `/api/chat`, approved PG revision;კონტექსტი შენარჩუნებულია | cases[].source; mode simulation |
| სერვისი/კალკულატორი/ფორმა | 30 browser გზა;ლოკალიზებული service page → calculator → არსებული contact form/consent → წარმატებული receipt | uiJourneys=30; API კონსულტაცია ცალკე გამოძახებით, არა30 დიალოგის ხელით წაკითხვა |
| დეტერმინისტული თანხა | tool result=არსებული calculator result=შენახული demo_estimate; მათ შორის recovery individual | assertions ჰარნესში; isDemo=true |
| შესწორებული აღწერა | ფორმაში მხოლოდ დამტკიცებული summary+selection;სწორ თანამშრომელს ზუსტად იგივე ეჩვენება | თითო case, ჰარნესის work.detail შედარება |
| განმეორება/კონფლიქტი | იგივე key/body→იგივე ID;შეცვლილი body409;ორმაგი მოქმედება ერთ ისტორიას ტოვებს | ჰარნესის HTTP assertions30-ვე შემთხვევაში |
| განზრახ ახალი მოთხოვნა | იგივე contact-ით ახალი key→ცალკე ჩანაწერი | დამატებითი31-ე განზრახვა; პირველ30-ში არ აირია |
| თანამშრომლის წვდომა | ოპერატორი A/B ინაწილებს15/15-ს;სხვა ოპერატორი404;აუდიტორის ცვლილება403 | same real local HTTP sessions; სინთეზური ანგარიშები |
| მიღება/დამუშავება/შედეგი |30 done;18 won/12 lost;60% მხოლოდ გადაწყვეტილებულ განაცხადებში;შუალედების გამოტოვება/უკან დაბრუნება409 | decisionAnalytics;cases;რეალური კონვერსიის მაჩვენებელი არ არის |
| outbox/მიმღები |30 event/receipt;თითო event-ზე1 consumer record | fixtureReceipt=true;რეალური CRM კავშირი=false |
| დაკარგული ACK/გათიშვა/timeout | არსებული გაფართოებული integrationChecks ხელახლა PASS: PG consumer dedup,reopened pool,SKIP LOCKED,lease fencing,retry/dead-letter,kill switch | postgres-result.json → staffPilot.integrations |
| შენახვის ჩავარდნა | outbox INSERT42501 ატომურად აბრუნებს contact-ს უკან | integrationChecks;მონაცემი არ რჩება ნახევრად |
| restart/restore | აპლიკაციის გადატვირთვის შემდეგ იგივეID;ძირითადი13-table restore და დამატებით30 დასრულებული+1 ახალი მოთხოვნის4-table ზუსტი restore | ledgerRestore,restoredTablesExactlyMatch,populatedJourneyRestore |
| თანხმობა/გამორთვა | პირველიUI consent failure0 records;არასრული/თანხმობის გარეშე400;disabled503 და31 უცვლელი;info@assist.ge ჩანს | ჰარნესის HTTP/UI/SQL assertions |
| მობილური/desktop |320/390/768/1440;სამი წარმომადგენლობითი staff detail;200% ტექსტი;გადაცდენა0 | რეალური screenshot PNG-ები;ფიზიკური ტელეფონი არ გამოყენებულა |
| ახალი კონტროლის კლავიატურა |3 ფორმა: native select/Tab/ხილული outline/Enter→303 და შენახული consultation | keyboardStageForms=3;stage-keyboard-320.png |
| axe |3 სკანირება, WCAG2/2.1/2.2 A/AA შერჩეული tags,0 violations | axeScans=3;სრული WCAG სერტიფიცირება/რეალური screen reader არ არის |
| საჯარო ჩატვირთვის აქტივები |11/11 paths/bytes/SHA ემთხვევა f099b6d-ს | public-assets.json;ეს თავისთავად სისწრაფის ქულა არ არის |
| CI Node24 | be7b8f7 PASS:209 tests/72 eval/build/mobile budgets/PG30 API cases/restore/staging identity/negative SHA | [Actions46838230476](https://github.com/revaza88/assistpro/actions/runs/46838230476);CI API-only,0 UI journeys |
| რეალური მიმღები CRM | BLOCKED | API/project/sandbox/scopes/ID-status ownership დაუდასტურებელია;გამოგონილი URL/ადაპტერი არ შექმნილა |
| ადამიანის ახალი დასტური | NOT PERFORMED | syntheticEmployeeAccepted არ ნიშნავს ადამიანის დასტურს;მომხმარებლის ძველი დასტური ისტორიულია |

## წარმადობა — ახალი გაზომვები

საჯარო root, production loopback, Lighthouse13.6.0/Chrome158,
სამ-სამი გაშვება, სტანდარტული mobile simulated throttling/desktop preset.
ყველა run შენარჩუნებულია `lighthouse.json`-ში; წარუმატებელი ნაკრები არ წაშლილა.

| გარემო | Performance მედიანა | TBT მედიანა | LCP მედიანა | CLS | შედეგი |
|---|---:|---:|---:|---:|---|
| Windows mobile |96|221.98ms|925.04ms|0|FAIL TBT≤200 |
| Windows desktop |100|0ms|270.89ms|0|PASS |
| Node24/Linux CI mobile |ქულები ცალკე არ ამოღებულა|≤200 gate PASS|≤2500 gate PASS|≤0.1 gate PASS|CI assert PASS;≥95 უცვლელია |

მობილურის TBT run-ები:221.98/187.61/289.50ms (დროით დალაგება JSON-შია).
მედიანის trace აჩვენებს style/layout529.92ms, script evaluation289.63ms,
parse/compile5.31ms; ხანგრძლივი ამოცანებია254ms/245ms/105ms. ეს არ არის
დადასტურება, რომ მხოლოდ აპლიკაციის JS ან მხოლოდ კომპიუტერის დატვირთვაა მიზეზი.
ახალი საჯარო bundle არ დამატებულა, მაგრამ ადგილობრივი ჩავარდნა ღიად რჩება:
შემდეგი მოქმედებაა იგივე Windows გარემოში baseline/current paired profiling,
ხანგრძლივი rendering task-ის წყაროს დადგენით. ზღვრები არ შესუსტებულა და
განმეორებითი წარმატებული run-ით ეს ნაკრები არ ჩანაცვლებულა.

## ერთი ზუსტი მაგალითი

`journey-ka-1`: request#1, event `4aa4cfc8-33a2-47ba-a318-6a6e4382a96f`,
2026-12-02T08:02:48.094Z (12:02:48.094 თბილისის დროით),retail,
bookkeeping+tax-advice. ერთი შენახული ჩანაწერი,სინთეზური ოპერატორი A,
ერთი fixture consumer receipt. სცენარის განზრახ შედეგი `lost`;
შემდეგ `done/out_of_scope`. ეს არ არის რეალური კლიენტის უარი ან რეალური წერილი.

## დასკვნა და ღია ბარიერები

კერძო fixture ბიზნესგზა დადასტურებულია; რეალური CRM/თანამშრომლის ახალი მიღება
და საჯარო გაშვება დადასტურებული არ არის. ზუსტი API/წვდომის გადაწყვეტილებები
[ინტეგრაციის ჩანაწერშია](CLIENT_INTAKE_INTEGRATION.md).
დამატებით ღიაა Windows mobile TBT,ფიზიკური მოწყობილობა/ადამიანის UAT,
წარმოების IdP/MFA,მონაცემთა/კონტენტის მფლობელობა და შენახვის პოლიტიკა,
off-site აღდგენა,რეალური AI პირობები/ბიუჯეტი და გადადებული hosting provenance.
საჯარო საიტზე ახალი მოთხოვნა,მიგრაცია,merge/deploy,შეტყობინება ან ინდექსაცია
არ შესრულებულა. Main-ის ცვლილება კვლავ ავტომატური deployment-ის რისკია.

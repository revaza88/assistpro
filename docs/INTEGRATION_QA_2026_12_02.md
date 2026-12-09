# ASSIST — ინტეგრაციების ანალიზი და შესრულებული საფუძველი

დაწყება:af4446be90b4eb8505efe0528f7075a8b47cb4fc, იგივე Draft PR10/branch,
სუფთა სამუშაო ხე. main64551e2 უცვლელია. მოთხოვნა პრომპტად/გეგმად ჩაიწერა
[INTEGRATION_BRIEF_GE.md](INTEGRATION_BRIEF_GE.md)-ში და კოდში შესრულდა.
მეთოდების/წყაროების შედარება: [INTEGRATION_ARCHITECTURE.md](INTEGRATION_ARCHITECTURE.md).

## რა დადასტურდა და რა არა

- ძველი208-მდე გაფართოებული საფუძველი თავიდან არ აგვიშენებია: არსებული ოთხი
  consultant function,27 knowledge/108 metadata,72 შეფასება,ფორმა/PG/staff/ბიუჯეტი
  გამოყენებულია. საწყისი200 ტესტი შენარჩუნებულია და8 ახალი დაემატა.
- დაკავშირებული ASSIST ოფისის აპის read-only overview წარმატებით წავიკითხეთ.
  ეს ChatGPT-ის ცალკე connector-ია და საიტის პირდაპირ ინტეგრაციას არ ადასტურებს.
  ოფისის პირადი მარაგები/მონაცემები Git-ში არ გადმოგვიტანია. RS/ბანკი/FINA/წერილები
  არ გამოძახებულა. Smart Office-ის წინა115 ტესტის ანგარიში მხოლოდ სხვა ჩატის
  ბოლო ორ გაცვლაში ვნახეთ, არა დამოუკიდებელი ახალი შემოწმებით.
- კონკრეტული ბიზნესის საოპერაციო სისტემის სახელი/API/auth contract ჯერ
  დასაზუსტებელია. კითხვა გაგზავნილია; პასუხის გარეშე endpoint არ გამოგვიგონია.
  საერთო ინტეგრაციის საფუძველი ამ დამოკიდებულებისგან დამოუკიდებლად განხორციელდა.

## განხორციელება

1. `contracts/inquiry-saved.v1.schema.json` — CloudEvents1.0/JSON Schema,ვერსიაv1,
   eventID+სტაბილური requestID+სფერო/მომსახურებები; კონტაქტის/შეჯამების/მთელი ჩატის
   გარეშე. cross-field ID-ისა და fingerprint-ის დამატებითი runtime შემოწმება.
2. `migrations/006-integration-outbox.sql`, `server/integrations/outbox.ts` — იგივე
   contact transaction-ში durable outbox; replay არ ქმნის მეორეს. ახალი schema
   მხოლოდ იზოლირებულ ბაზებზე გამოიყენეს;001–005 უცვლელია. SKIP LOCKED,random lease,
   fencing,30წმ lease,10–1500ms timeout,მაქს5 ცდა,backoff/dead-letter/kill switch.
   გადაცემა transaction-ის გარეთაა; raw error/PII არ ილოგება.
3. `agent-capabilities.ts` — არსებული ფუნქციების ერთი დაშვებული საზღვარი: მომსახურების
   ძიება,დემო გამოთვლა,რეკომენდაცია,მონახაზი. Search ითხოვს approved-source resolver-ს;
   ვადაგასული/გამოუქვეყნებელი/გადაკეთებული წყარო და ბმული არ ქვეყნდება. lookup-ის
   deadline მოქმედებს. AI ვერ ადასტურებს თავის თანხმობას/უფლებას და ვერ კითხულობს
   შიდა ოფისს/SQL-ს,ვერ აგზავნის წერილს/გადახდას. ახალი endpoint/MCP server არ ჩართულა.
4. `INTEGRATION_MODE=disabled` default;fixture მხოლოდ არსებულ loopback PG/staff
   კონფიგურაციაშია ნებადართული. Producer/worker დამატებით უარყოფენ remote/live DB
   კავშირს. საჯარო რეჟიმსა და უცნობ target-ს ვერ აირჩევს მოდელი. რეალური connector
   არ არის; მხოლოდ fixture-operations ადაპტერი. delivered_fixture არ ნიშნავს რეალურ
   საოპერაციო სისტემაში ან თანამშრომელთან მიღებას.

## ზუსტი ახალი ტესტები

Node24 CI: [run46813171199](https://github.com/revaza88/assistpro/actions/runs/46813171199)
სრულად წარმატებულია —208 ტესტი,72 შეფასება,უცვლელი Lighthouse gates,
ახალი integration flag-ით სრული PG/private restore,რეალური Node24.23.0 staging
image/strict release/negative SHA/clean graph. ეს ცალკეა Windows შედეგისგან;
CI-ის დროებითი merge ref არ ნიშნავს main-ის merge-ს. დეტალი `ci-f099b6d.json`.

სუფთა აპი/harness **f099b6d0757f4aaae2f14aed1165a2e86fb6b4ae**, tree
**1717429d335b52f9193b323feb3aeb00f2d05229**,dirty=false. Windows,Node26.13.1,
Chrome158.0.8127.88 production,PostgreSQL17.12 local Docker. მტკიცებულებები:
[qa/2026-12-02-integrations](qa/2026-12-02-integrations/README.md).

| შემოწმება | ფაქტობრივი შედეგი |
|---|---|
| `npm run check`, `npm test`, `npm run build` |PASS;208 აღრიცხული/207 pass/0 fail/1 DB group skip URL-ის გარეშე |
| არსებული შეფასება |72/72 PASS,0 გარე AI call/ფასი; რეალური მოდელი არ გამოყენებულა |
| სრული ცალკე PG regression |12/12 PASS,0 skip; API/თანხმობა/replay/სრული browser გზა/staff workflow/backup-restore წარმატებულია |
| ინტეგრაციის წყარო→მიმღები |იგივე API-ით შენახული2 დამოუკიდებელი მოთხოვნა→2 event→ცალკე assist_test_operations fixture DB-ში2 receipt; თითო event ერთხელ |
| ტრანზაქციული ჩავარდნა |outbox INSERT უფლების განზრახ გაუქმება: კონკრეტული42501; contact-იც rollback,0 დარჩენილი ჩანაწერი; არა validation error-ის მცდარი წარმატება |
| დაკარგული დადებითი ACK |მიმღები ინახავს,პასუხი იკარგება; ახალი pool/worker იმავე UUID-ს აგზავნის და მიმღებში1 receipt რჩება |
| კონფლიქტი/კონკურენტულობა |იგივე eventID შეცვლილი შინაარსით უარყოფილია;2 worker ერთ pending-ს ერთჯერადად იკავებს |
| ავარია/შეზღუდვები |timeout→retry;მეხუთე ჩავარდნა→dead_letter;არასწორი receipt უარყოფილია;ძველი lease-ს პასუხი ვერ გადაწერს ახალ მდგომარეობას;ვადაგასული lease აღდგა |
| გამორთვა/მონაცემები |disabled worker0 query/call;disabled producer არ ამატებს event-ს;remote/live DB rejected;event-ში არც contact/transcript/raw error |
| წყაროს დამტკიცება |რეალურ fixture PG resolver-ზე ძიება დამტკიცებულ UUID ვერსიას აბრუნებს;გარეშე resolver/expired/შეცვლილი ბმული/timeout უარყოფილია |
| restart/restore |ძველი პროცესის სცენარი და ახალი ledger/outbox შენარჩუნდა;13 ცხრილი/sequence-ები/მოვლენები/receipt/fingerprint ზუსტად ემთხვევა |
| strict HTTP release |აპის რეალურ loopback მისამართზეcommit/tree/dirty=false/11 asset hash PASS; audit არ შესუსტებულა |
| საწყისი UI |წინა85add33-ის11 JS/CSS საწყისი asset-ის paths/hashes/bytes უცვლელია; ძველი Lighthouse100/TBT32 აქ ახალ გაზომვად არ გამეორებულა;CI-ის ზღვარი შენარჩუნებულია |
| production read-only2026-12-02T04:45Z |chat/config200 enabled=false;contact200 intake-mode=disabled,X-Robots=noindex,follow;0 POST;hosting/release provenance არ გამოკვლეულა |

ერთი სატესტო primary მოთხოვნაა **#1**,event
**a994f64e-00f4-493b-9742-3c837e817774**. კონკრეტული UUID ყოველ fixture გაშვებაზე
ახალია. საიტის/staff მიღება, ცალკე PG fixture consumer receipt და რეალური ადამიანის
მიღება სამი სხვადასხვა შედეგია. **რეალურ საოპერაციო სისტემასთან მიღება არ
დადასტურებულა; რეალური შეტყობინება0.** უკვე შეთანხმებული მიმღები მომხმარებელია;
ძველი#1-ის ადამიანური დასტური არ შეგვიცვლია.

პირველი ფართო browser ცდა აღმოჩნდა შეჩერებული QA-ის ძველი მკაცრი „საცალო ვაჭრობა“
მოლოდინით: ვიზიტორი არჩევანს „სხვა“-ზე ასწორებს და საიტი სწორად ინახავდა. ტესტი
ახლა ზუსტად შენახულ სფეროს ადარებს და სრული გზა გაიარა. პირადი protected HTML
შეცდომის ტექსტში აღარ გამოაქვს. სხვა ავტორების სამუშაო არ შეცვლილა.

## როგორ განმეორდეს

1. სუფთა PR checkout,Node24+,ადგილობრივი Docker; `npm ci`.
2. `npm run check`, `npm test`, `npm run build`, `npm run qa:content`.
3. `npm run qa:postgres -- --staff --private-pilot --integrations`.
4. შედეგის `staffPilot.integrations`-ში ნახეთ eventID/fixture receipt/rollback/retry/
   fencing; `ledgerRestore.comparedTables=13`. ღია UI-ის ადამიანურ შეფასებას ეს არ
   ცვლის; credential/dump ფაილები არ გააზიაროთ. დროებითი კონტეინერი იშლება.

## დარჩენილი კონკრეტული დამოკიდებულებები

რეალური target-ის URL/ვერსია/API აღწერა,sandbox,service identity/scopes/tenant,
მოთხოვნისა და საქმის ID/status mapping,მინიმალური მონაცემების გაზიარების თანხმობა,
მფლობელი/retention/receiving semantics და ადამიანის მიღება. ამის შემდეგ უნდა
დაიწეროს კონკრეტული HTTPS/MCP adapter და contract acceptance test. არა პირდაპირი
საერთო DB ან ChatGPT token-ის გადაცემა საიტზე. RS/ბანკი/FINA თითოეულს ცალკე
დადასტურებული API/უფლება სჭირდება. არსებული live IdP/MFA/production adapter/hosting
provenance gate-ები ღიაა. Main merge/deploy/public activation ამ ეტაპზე არ შესრულებულა.

# ASSIST — მზადყოფნის ახალი ეტაპი, 2026-11-30

საწყისი სუფთა PR #10: `a215c4ac7ab5d639ee1c2a8dad32bcefa95f5b4d`.
პანელი/როლები/განაწილება/ისტორია თავიდან არ აგებულა; ახალია გაჩერებადი ინტერაქტიული
სავარჯიშო, ინსტრუქციები, კონტენტის დახურული სამუშაო მოდული და შეფასების ინსტრუმენტი.

## ტექნიკური პასუხისმგებლის მიერ დემოს მომზადება

სუფთა checkout, Node24+ და **არსებული ადგილობრივი Docker** საჭიროა. საიტის ან
ინფრასტრუქტურის ახალი live პროექტი არ იქმნება. ახალ ტერმინალში:

```sh
npm ci
npm run build
npm run demo:staff
```

გენერატორი იყენებს არსებულ PostgreSQL harness-ს, ქმნის მხოლოდ ერთ მისთვის
დროებით local fixture კონტეინერს და ოთხ `.invalid` ანგარიშს. საწყისი მოთხოვნა
ახალია, #1, პასუხისმგებელი A, მომსახურებები bookkeeping/tax-advice. stdout-ში
გამოდის `origin`, `guide`, `accessFile` და30-წუთიანი ვადა; პაროლები არ გამოაქვს.
პაროლები მხოლოდ ignored `demo-access.private.json`-შია; ადმინისტრატორმა მონაწილეს
მხოლოდ შესაბამისი გამოგონილი ანგარიში მიაწოდოს. Windows-ზე0600 POSIX რეჟიმი
NTFS ACL-ს არ უზრუნველყოფს; გამოიყენეთ მხოლოდ თქვენი დაცული ადგილობრივი საქაღალდე.
არ გამოაქვეყნოთ ფაილი/Git/ეკრანის გაზიარება. რეალური credentials აქ არ გამოიყენოთ.

ჯერ `/staff/login`-ზე შედით, შემდეგ გახსენით `guide` ბმული. როლების ფანჯრები
გამოყავით: ჩვეულებრივი/ინკოგნიტო ან განსხვავებული პროფილი. თანამშრომლის
დამოუკიდებელი სავარჯიშო შეიძლება A-ს ანგარიშით დაიწყოს; ერთობლივი სცენარისთვის
ხელმძღვანელმა ჯერ A→B განაწილება შეასრულოს. სხვა როლის გასავლელად ახალი demo run
ჩაატარეთ, თუ მოთხოვნა უკვე მიღებული/დასრულებულია. შეწყვეტა Ctrl+C-ით ან ვადის
ამოწურვით აჩერებს აპსა და შლის მხოლოდ harness-ის საკუთარ კონტეინერს/volumes.
დროებითი ადგილობრივი evidence/fixture ფაილები `.artifacts`-ში რჩება; user review
ცალკე შეინახეთ და აღარ გამოიყენოთ ძველი credentials დემოს დასრულების შემდეგ.
Hard-kill/power loss cleanup-ის გარანტია არ არის: ოპერატორმა მხოლოდ თავისი
`assist.qa=postgres-pilot` fixture უნდა ამოიცნოს, სხვის კონტეინერს არ შეეხოს.

მონაწილეებისთვის ორი დამოუკიდებელი ინსტრუქცია:

- [თანამშრომელი —5–10 წუთი](STAFF_DEMO_EMPLOYEE_GE.md)
- [ხელმძღვანელი —5–10 წუთი](STAFF_DEMO_SUPERVISOR_GE.md)

`human-review.json` იქმნება ცარიელი ველებით/pending. რეალურმა მონაწილემ საკუთარი
დრო/შედეგი/პრობლემა დამოუკიდებლად უნდა შეაფასოს; ოპერატორმა ჩაიწეროს ვინ/რომელი
როლით შეაფასა და შეფასების დრო. ერთმა ადამიანმა თუ ორივე როლი გაიარა, ეს ორი
დამოუკიდებელი ადამიანის დასტურად არ ჩათვალოთ. მანქანურად შეცვლილი სტატუსები ამ
ფაილს არ ავსებს. ამ სესიაში **ახალი ადამიანის შეფასება არ მიღებულა**.

## შესრულებული ახალი შემოწმებები

სუფთა აპლიკაციის commit:
`91b75c8ad178b01961accd6a87602f16b7362409`, tree
`bd6d4f820eb6aaaeeed33a63a82e134da94f1011`.
ადგილობრივი გარემო: Windows, Node26.13.1, Chrome158.0.8127.88 headless,
PostgreSQL17.12, **production build ლოკალურად**, არა public deployment.
ფიზიკური ტელეფონი/ეკრანის წამკითხველი არ გამოყენებულა. Node24 CI ცალკე PR Checks-შია.

| შემოწმება | ახალი შედეგი |
| --- | --- |
| `npm run check` | გაიარა |
| `npm test` |136 აღრიცხული:135 წარმატებული,0 ჩავარდნა,1 DB ჯგუფი URL-ის გარეშე გამოტოვებული |
| `npm run qa:content` |36 არსებული საერთო KA20/EN8/RU8 კითხვა; წყარო/route/კონკრეტული service ID/refusal/demo/budget/hash checks გაიარა; external0/USD0; human review pending |
| კონტენტის უარყოფითი ტესტები | დაკარგული ენა/წყარო, unsafe content, reviewer=owner, hash mismatch, დაუდასტურებელი ფასი და ბიუჯეტის გადაჭარბება უარყოფილია |
| `npm run build` | სუფთა source,45 React prerender+3 localized404 |
| `npm run qa:readiness` | ხელმძღვანელისა და B ოპერატორის სხვადასხვა browser context: guide→assignment→accept→process→done; #1, ხუთი მოვლენა; reload არ ამრავლებს |
| UI |1440/390 guide; დამატებით768 და320px/200% reflow გაიარა; ყველა screenshot ახალია |
| strict release audit | ზუსტი91b75c8 commit/tree,8 JS/CSS ჰეში ემთხვევა |
| demo stop/cleanup |30-წამიან QA fixture-ში timeout და cleanup გაიარა; ადამიანის შეფასება ცალკე დარჩა pending |
| PostgreSQL რეგრესია | ახალი აპლიკაციის78ba10d commit-ზე12/12 და staff API/restore გაიარა; შემდეგი91b75c8 მხოლოდ evaluator-ის/მისი tests-ის ცვლილებაა, staff runtime იგივეა |

ამ ეტაპის დასაწყისში evaluator-მა cleanup/payroll არასწორად შეადარა საერთო
bookkeeping მოლოდინს. აპლიკაციის შერჩევა სწორი იყო; გასწორდა ინსტრუმენტის
კონკრეტული intent expectations და დაემატა რეგრესია. ტესტი არ შესუსტებულა.

[სუფთა UI/release შედეგი](qa/2026-11-30-readiness/result.json),
[unit tests](qa/2026-11-30-readiness/unit-tests.txt),
[PG/API/restore ზუსტი78ba10d შედეგი](qa/2026-11-30-readiness/postgres-78ba10d.json),
[კონტენტის36 პასუხი](qa/2026-11-30-readiness/content-evaluation.json),
[candidate](qa/2026-11-30-readiness/candidate.json),
[სინთეზური approval](qa/2026-11-30-readiness/synthetic-content-approval.json),
[ადამიანის ცარიელი შეფასება](qa/2026-11-30-readiness/human-review-pending.json).

კადრები: [ხელმძღვანელი1440](qa/2026-11-30-readiness/supervisor-guide-1440.png),
[თანამშრომელი390](qa/2026-11-30-readiness/employee-guide-390.png),
[768](qa/2026-11-30-readiness/employee-guide-768.png),
[320/200%](qa/2026-11-30-readiness/employee-guide-320.png),
[დასრულებული #1](qa/2026-11-30-readiness/employee-completed-390.png).

## საჯარო გარემო — მხოლოდ read-only ახალი დაკვირვება

- `GET https://assist.ge/release.json`: commit/tree/dirty კვლავnull.
- `GET /health`: website runtime `v20.19.5` — CI/monitor-ის Node24 ამას არ ცვლის.
- `GET /api/chat/config`: enabledfalse, modedisabled, testIntakeEnabledfalse.
- `GET /contact`:200, `X-Robots-Tag:noindex,follow`, HTMLnoindex და გამორთული ფორმა.
- POST ან სატესტო განაცხადი საჯარო API-ზე **არ გაგზავნილა**. ეს UI/config-ის
  წაკითხვაა; უცნობი deployment commit-ის server-side write behavior არ გამოცდილია.
  ჰოსტინგი, live DB, რეალური accounts/AI/შეტყობინებები არ შეცვლილა.

## ერთი მოკლე გადაწყვეტილებების სია

1. **ადამიანის მიღება:** ვინ გაივლის თანამშრომლის/ხელმძღვანელის სავარჯიშოს და
   დამოუკიდებლად შეაფასებს? ტექნიკური გზა მზადაა, რეალური შეფასება pending.
2. **იდენტობა:** დაამტკიცეთ [authentik/OIDC+MFA გადაწყვეტა](STAFF_IDENTITY_DECISION.md),
   პასუხისმგებელი ადმინისტრატორი, როლები, capacity/ოპერირების ბიუჯეტი. MFA/აღდგენა
   არჩეულ IdP-ზე ჯერ არ განხორციელებულა; ახალი ინფრასტრუქტურა არ შექმნილა.
3. **მონაცემი/backup:** დამტკიცდეს ზუსტი ძველი წყარო/retention/mapping, off-site
   destination/გასაღების მფლობელი და შემოთავაზებული RPO1სთ/RTO4სთ. რეალური
   მონაცემი/destination არ გვაქვს; local restore off-site მტკიცებულება არ არის.
4. **გამოშვება:** ცალკე ნებართვა website-ის Node24/build provenance-ის გასასწორებლად.
   Live commit/tree-ის უცნობობა გაშვების ბლოკერია; strict audit უცვლელია.
5. **რეალური AI:** დასახელებული კონტენტის მფლობელი/KA-EN-RU reviewers, provider-ის
   მონაცემთა პირობები და შემოთავაზებული USD1დღე/USD10თვე ceiling. ახლა budgetUSD0,
   მხოლოდ სიმულაცია; სინთეზური JSON approval რეალური ხელმოწერა ან publish არ არის.

შემდეგი ეტაპების gates: [ერთიანი checklist](RELEASE_READINESS_CHECKLIST.md),
[დახურული კონტენტის ინსტრუმენტი](AI_CONTENT_WORKBENCH.md).
**პროგრამული მზადება დასრულებულია ამ საზღვრებში. რეალური გამოყენება/საჯარო
გაშვება არ დამტკიცებულა. main-ში merge/push ან live deploy არ შესრულებულა.**

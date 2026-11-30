# ASSIST — რეალური პილოტისთვის მომზადების შედეგი

გაგრძელებულია Draft PR10, სუფთა საწყისი8fc659845a8b2358f6697d22b4a71d217090a5ca-დან.
არსებული ჩატი/კალკულატორი/ფორმა/PostgreSQL/რიგი არ გადაკეთებულა. Master V1.2,
ფერები, სლოგანი და მობილური header უცვლელია. ახალი runtime dependency არ დამატებულა.
რეალური AI, ანგარიში, შეტყობინება, live DB/hosting ცვლილება, merge/deploy არ შესრულებულა.

## განხორციელება

| ეტაპი | კონკრეტული ცვლილება | ფაილები |
|---|---|---|
| AI ხარისხი |32 დამატებითი complex/source/contract ტესტი: KA/EN/RU, სხვადასხვა სფერო, ორი მომსახურება, არასაკმარისი აღწერა, ვადაგასული/გამოუქვეყნებელი წყარო, უარი/სპეციალისტი/დემო |`server/chat/complex-evaluation.test.ts` |
| მოდელის კონტრაქტი |მხოლოდ fixture-v1/v2, strict configuration/structured topic,10–1500ms timeout/abort; უარყოფილია უცნობი მოდელი/URL/key/tool action; ფაქტს/ბმულს მოდელი არ წერს |`server/chat/model-contract.ts`, `private-pilot.ts` |
| აღმოჩენილი ხარვეზი |RU „Сколько стоит услуга?“ ახლა სწორად პოულობს დემო შეფასების წყაროს, ფასს არ იგონებს |`server/chat/service.ts` |
| ოპერაციები |backlog, მიღებული/დასრულებული, მიღების გარეშე>24სთ, საშუალო შიდა მიღების/დასრულების წუთები; გუნდის დატვირთვა, პასუხისმგებლის/ვადაგადაცილების ფილტრები; სფერო მკაფიოდ ჩანს ჩანაწერში |`server/staff/service.ts`, `routes.ts`, `view.ts` |
| კონტენტის გადახედვა |დასამტკიცებელი და ვადაგასული/≤7დღეში გასასინჯი რიგები; არსებული წყაროს/ორი ადამიანის/ვერსიის/ვადის კონტროლი შენარჩუნებულია |`server/chat/content-work.ts`, `server/staff/pilot-view.ts` |
| საწყისი JS/hydration |მცირე საერთო წარწერები, მთავარი FAQ-ს ზუსტი ქვეჯგუფი; ქვედა სექციების React hydration საზღვრები; metadata გამოეყო სრულ FAQ/schema-ს; SEO updater მხოლოდ SPA-ზე იტვირთება |`navigation-copy.ts`, `home-faq-copy.ts`, `HomepageFaqSection.tsx`, `home.tsx`, `SeoHead.tsx`, `src/shared/seo-meta.ts` |
| staging |არსებული Node24 Dockerfile; უნიკალური local Compose პროექტი, მხოლოდ loopback პორტი, clean Git მონაცემები, მკაცრი HTTP hash audit და არასწორი commit-ის უარყოფა, cleanup |`compose.private-staging.yaml`, `scripts/private-staging-qa.mjs`, CI |

მუდმივი ბიუჯეტის არსებული დღიური/თვიური რეზერვაცია და აღრიცხვა შენარჩუნებულია.
ახალი ადაპტერი იყენებს იმავე ledger-სა და approved-source resolver-ს; წყაროს გარეშე
სტატიკურ ფაქტზე ჩუმად არ ბრუნდება. fixture თანხები სინთეზურია; რეალური ხარჯი0USD.
27 narrow knowledge/108 კატალოგის ჩანაწერი უცვლელია; სინთეზური approval ადამიანის
ფაქტობრივ/ენობრივ დამტკიცებას არ უდრის. ახალი წყაროს შევსება ცალკე source review/PR,
შემდეგ დამოუკიდებელი სარედაქციო დამტკიცებით ხდება. მთელი საუბარი არ ინახება.

## ზუსტი წყაროები და გარემო

- საბოლოო აპის სუფთა შემოწმება: **85add33cecc57669d63f0a9a4daf9284decca7c9**,
  tree **0908a7673bf0624adb0a92d218757e551af5aad8**,dirty=false.
- საჯარო წარმადობა/მთავარი გვერდის ახალი UI/კონსულტაციის browser შემოწმება:
  სუფთა **ebc3c9bedd03143fab2f0009d73f3ff48362a852**, tree
  **bff5aa7c27169ea54d961844c11f616f5b888fb7**. შემდეგ მხოლოდ დაცული პანელი/QA შეიცვალა;
  public source უცვლელია და85add33-ის11 საწყისი აქტივის path/hash/bytes ზუსტად ემთხვევა.
- Windows, Node26.13.1, Chrome158.0.8127.88, production build, numeric loopback.
  PostgreSQL17.12 მხოლოდ ლოკალურ დროებით fixture-ში. ფიზიკური ტელეფონი,
  ეკრანის წამკითხველი და რეალური თანამშრომლის ახალი დასტური არ გამოყენებულა.
- Node24/Linux CI ცალკე მტკიცებულებაა; checkout დროებითი PR merge ref-ია,
  main-ში გაერთიანება არ მომხდარა. არსებული live release.json წარმომავლობა ღიაა.

## ფაქტობრივი ტესტები

მტკიცებულებები და ახალი კადრები: [qa/2026-11-30-real-pilot-readiness](qa/2026-11-30-real-pilot-readiness/README.md).

| შემოწმება | შედეგი |
|---|---|
|85add33 `npm run check`, `npm test`, `npm run build` |PASS;200 აღრიცხული,199 pass,0 fail,1 DB group skip URL-ის გარეშე; ძველი167 შენარჩუნებულია |
| არსებული AI შეფასებები |72/72 PASS,0 გარე გამოძახება/ფასი; დამატებითი32 ტესტი200-ტესტიან suite-შია, არ არის32 ახალი რეალური მოდელის კითხვა |
| სრული PG/core regression |2f6ea83-ზე ცალკე12/12 PASS,0 skip; ახალი როლების/ანალიტიკის/კონტენტის/ledger/აღდგენის სცენარი ასევე გაიარა; CI უახლეს კოდზეც სრულ PG suite-ს უშვებს |
| საბოლოო staff/API/UI85add33 |PASS; კითხვა→ორი მომსახურება→დემო→შესწორებული აღწერა→თანხმობა→#1→ოპერატორიB→მიღება/დამუშავება/done; შვიდი უცვლელი მოვლენა |
| replay/მუდმივობა |დაკარგული201/retry/restart შემდეგ1 ჩანაწერი; შეცვლილი payload409; განზრახ ახალი მოთხოვნის შემდეგ სულ2 ჩანაწერი; ნომრები შეიძლება არ იყოს მიმდევრობითი |
| ახალი ოპერაციული მაჩვენებლები |ხელოვნური დროებით30წთ შიდა მიღება/120წთ დასრულება; backlog1,>24სთ მიუღებელი1; სხვა ოპერატორს მონაცემი არ ეხსნება; თავდაპირველი timestamps ზუსტად აღდგა |
| backup/restore |12 ცხრილი,sequence-ები,ID-ები/ისტორია,პოლიტიკა/პერიოდები/run counts ემთხვევა; იგივე run-ის replay ახალ ხარჯს არ ქმნის |
| ახალი მთავარი გვერდი |KA/EN/RU×320/390/768/1440=12 შემთხვევა; overflow0, native FAQ კლავიატურით, hydration/console შეცდომა0; SPA სათაური/canonical სწორად განახლდა |
| კონსულტანტის ახალი გადამოწმება |KA/EN/RU: გაურკვევლობა→წყარო/სპეციალისტი→დემო→რედაქტირებადი მონახაზი;320/390/768/1440/200% dialog;Escape focus;0 გარე მოთხოვნა/intake POST/mail action |
| ხელმისაწვდომობა |3 ახალი მთავარი +3 დაცული გვერდის axe სკანი,0 დარღვევა; protected320/390/768/1440 და არსებული detail320/200%; სრული WCAG სერტიფიკაცია არაა |
| HTTP SEO85add33 |45 გვერდი/84 შიდა ბმული PASS; canonical/hreflang/schema/CSP შენარჩუნებულია; noindex/sitemap503 განზრახ |
| strict release85add33 |5411-ზე სრული commit/tree/dirty=false და11 საწყისი აქტივის hash PASS; არ შესუსტებულა |

ახალი fixture-ის #1 მიღების დრო **2026-11-30T14:37:08.218Z**; საბოლოო `done/resolved`.
ეს მხოლოდ გამოგონილი ანგარიშის მიღებაა. ადამიანური დასტური და შეტყობინების
მიწოდება ცალკეა; არცერთი არ გამოგვიგონია. ძველი მომხმარებლის მიერ მიღებული#1
ისტორიულად შენარჩუნებულია და ამ fixture-ს არ ჩაენაცვლა.

## ადგილობრივი სისწრაფე — ყველა გაშვება შენახულია

იგივე Chrome/Lighthouse simulated mobile, რიგრიგობით A1/B1/A2/B2/A3/B3, თითოეული
ცივი პროფილით; ერთდროული build/QA არ გაშვებულა. საწყისი8fc6598 და საბოლოო საჯარო
კოდიebc3c9b. რეალური field INP არ გვაქვს.

| სამჯერადი მედიანა | საწყისი | საბოლოო | სამიზნე |
|---|---:|---:|---:|
| Performance |94|100|≥95 |
| TBT |277.13ms|32ms|≤200ms |
| LCP |976.75ms|979.93ms|≤2500ms |
| CLS |0|0|≤0.1 |
| საწყისი JS გადაცემა |125394bytes|117311bytes|−8083bytes /6.45% |
| მთავარი ნაკადის მუშაობა |2033.23ms|962.09ms|გაზომილი შემცირება |

ახალი TBT-ის ცალკეული შედეგებია302.5/30/32ms — ნელი გაშვება არ ამოგვიგდია.
წინასწარ, მხოლოდ წარწერების/მოკლე FAQ-ის2f6ea83 ცვლილების3+3 შედარება იყო:
baseline100/TBT43.5ms, new100/TBT77ms,JS120092bytes. იმავე საწყისი კოდის მედიანა
ორ სერიაში43.5→277.13ms შეიცვალა, ამიტომ გარემოს ცვალებადობა რეალურია და
ისტორიული239.43ms-ის მთელ განსხვავებას მხოლოდ კოდს ვერ მივაწერთ.

კოდში დადასტურებული მიზეზია shared import-ის გამო სრული ფორმის/კალკულატორის
ტექსტის და FAQ/schema-ს საწყის გრაფში მოხვედრა. ეს კავშირები მოიხსნა და byte
შემცირება გაზომილია; hydration საზღვრები დიდ traversal-ს ყოფს. ზუსტი დროითი წილი
გარემოსა და თითო ცვლილებას შორის იზოლირებული არაა. არ არის Lighthouse-სთვის
სპეციალური გზა, ხელოვნური დაგვიანება ან საწყისი HTML-დან შინაარსის ამოღება.
Native disclosures/ბმულები აქტიურია; lazy metadata-ს მარცხზე robots fail-closed რჩება.
გზამკვლევი: [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance),
`conditional-async-dependencies`/`break-up-long-tasks`; პაკეტი აპში არ დამატებულა.

## staging-ის რეალური შემოწმება და შეზღუდვა

ადგილობრივმა სრული image build მცდელობამ6GB Windows ჰოსტზე ხელმისაწვდომი RAM
დაახლოებით10MB-მდე შეამცირა. ის შევაჩერეთ; პარალელური180-გვერდიანი browser მცდელობა
არ დასრულებულა და წარმატებად არ ითვლება. დაემატა≥1GiB ხელმისაწვდომი RAM guard,
ბილდის timeout და256MB/128pids runtime ზღვარი; ახალი მიზნობრივი12 შემთხვევა შემდეგ
გაიარა. ძველი runtime image არ გამოგვიყენებია — lock hash არ ემთხვეოდა.

სრული clean Node24 image build/runtime/HTTP audit დამოუკიდებლად **CI-ში შესრულდა**:
[run46440293846](https://github.com/revaza88/assistpro/actions/runs/46440293846),
branch358c1cd, actual temporary merge source **c016ea8af79f0a1dcca3672237d08f9524de0370**,
tree **2ed8cba76ef9d4096b7567e7991c0f2e19aaec7e**,Node24.22.3,11asset hashes,
wrong commit rejected. Git-ის გარეშე Docker build-ში რეალური commit/tree args გადაიცა.
ეს deployed Assist.ge-ის წარმომავლობის მტკიცებულება არაა. უახლესი head-ის CI-ის
მდგომარეობა PR-ში ცალკეა განახლებული; ძველი წარმატება ახალ head-ს არ მიეწერება.
აპის საბოლოო85add33-ის [CI46441604615](https://github.com/revaza88/assistpro/actions/runs/46441604615)
ასევე სრულად წარმატებულია:200 ტესტი/72 შეფასება/build/უცვლელი Lighthouse
ზღვრები/სრული PostgreSQL/private restore/დემო cleanup/ახალი Node24 staging image,
strict HTTP audit/negative SHA/საწყისი გრაფის კონტროლი/clean build identity.
რეალური temporary-merge commit/tree/node მითითებულია `ci-85add33.json`-ში.

შუალედური CI ჩავარდნები არ დამალულა: internal-only bridge-ს ჰოსტიდან HTTP ვერ
უკავშირდებოდა; შემდეგ shallow checkout-ში `HEAD^` არ არსებობდა. პირველი გასწორდა
ცალკე bridge+მხოლოდ127.0.0.1 port-ით, მეორე — მიმდინარე Git commit object-იდან
რეალური parent SHA-ს წაკითხვით. არც audit/threshold შესუსტებულა. Docker networking
მითითება: [ოფიციალური დოკუმენტაცია](https://docs.docker.com/compose/how-tos/networking).

## შემდეგი ადამიანის გადაწყვეტილებები

ერთგვერდიანი gate-ები: [REAL_PILOT_GATES_GE.md](REAL_PILOT_GATES_GE.md).
ხუთი რეალისტური სცენარი და შეუვსებელი მიღების ფორმა:
[PILOT_HUMAN_ACCEPTANCE_GE.md](PILOT_HUMAN_ACCEPTANCE_GE.md).
განმეორებადი კონფიგურაცია/migration/rollback/backup:
[PRIVATE_STAGING.md](PRIVATE_STAGING.md), [DOKPLOY_PRIVATE_RELEASE_PLAN.md](DOKPLOY_PRIVATE_RELEASE_PLAN.md).

მიმღებად მომხმარებელი უკვე შეთანხმებულია; ხელახლა დანიშვნა არ გვჭირდება.
დასამტკიცებელია რეალურ IdP იდენტობასთან მიბმა/როლები, კონტენტის მფლობელი და დამოუკიდებელი
KA/EN/RU დამმტკიცებელი; IdP/MFA/recovery/revocation პასუხისმგებელი; retention,
შეჯერებული იმპორტი/off-site დანიშნულება/გასაღების მცველი და RPO/RTO; მხოლოდ რეალური
მოდელის შემდგომი ეტაპისთვის — მოდელი/მონაცემთა პირობები/ფასის ვერსია/დღიური და
თვიური ბიუჯეტი. ხუთი სცენარისა და ფიზიკური ტელეფონის დასტური ადამიანმა უნდა შეავსოს.

რეალური IdP/MFA და production adapter/PG wiring ჯერ ცალკე ინჟინერული gate-ია,
მხოლოდ თანხმობით თავისით არ ჩაირთვება. Live release provenance გადადებული ბლოკერია.
რეკომენდაცია: **კერძო ადამიანური მიღების ეტაპზე გადასვლა; საჯარო გაშვება ჯერ არა.**

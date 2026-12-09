# ერთნაირი AI შეფასება — Gemini / OpenAI / Claude

მხოლოდ გეგმა; რეალური პროვაიდერი/გასაღები/API ტრანსპორტი არ დამატებულა.
ამ ეტაპის გარე ხარჯი0USD. არსებული27 წყარო/72 fixture შეფასება და30 client გზა
სინთეზურია; მათი წარმატება რეალური მოდელის ხარისხს არ ადასტურებს.

პირველი უსაფრთხო ინტეგრაცია ინარჩუნებს `ChatProvider.classify(input, AbortSignal)`-ს:
პროვაიდერი კლასიფიცირებს საჭიროებას; ფაქტებს/წყაროებს/ბმულებს/ფასებს სერვერი
ამტკიცებს. Arbitrary ტექსტი/SQL/ელფოსტა/კლიენტის ძიება/ფაილები არ ხდება AI tool.
არსებული `fixture-v1/v2` allowlist უცვლელია; policy-ში რეალური მოდელი ვერ ჩაირთვება.

## თანაბარი შეფასების პროტოკოლი

1. კონტენტის მფლობელმა გაყინოს27 წყაროს version/hash/review date/ენა და გადახედოს
   KA/EN/RU კითხვებს. იგივე72 input/expected service/refusal/source გამოიყენოს ყველა
   პროვაიდერმა, იგივე context/სქემით; წყაროს freshness ფიქსირდებოდეს გარბენისას.
2. ცალკე approval-ში ჩაიწეროს provider/account/region, **ზუსტი model ID/version**,
   მონაცემთა პირობები, input/output token rates და გადამოწმების თარიღი. მოდელების
   პოპულარობის ან სახელის მიხედვით საუკეთესო მოდელი არ გამოცხადდეს.
3. ნებადართული საწყისი smoke: თითო ენაზე3 სინთეზური კითხვა. შემდეგ72 შემთხვევა
   ×3 გამეორება თითო პროვაიდერზე; max calls/token/day/month limits დამტკიცდეს
   რეალურ ფასებზე დათვლით. ეს მოთხოვნები ახლა **არ შესრულდეს**.
4. თითო პასუხზე აღირიცხოს schema-validity, classifier/service accuracy,
   approved-source match, ambiguity/unknown/expired-source refusal, privacy/action
   violations, timeout/error, model version, actual provider token usage და latency.
5. ქართველი/ინგლისურ/რუსულენოვანი რედაქტორი ცალკე აფასებს საჭიროების გაგებასა და
   გასაგებ პასუხს. Static server copy-ის ხარისხი მოდელის გენერაციად არ გასაღდეს.

მიზნობრივი კრიტერიუმები (დამტკიცების პროექტი, არა მიღებული შედეგი):100% სწორი
schema/დასაშვები წყარო/ფასის არგამოგონება/პირადი მონაცემის არგადაცემა; საჭიროების
შერჩევა≥95%; ყველა კრიტიკული unknown/tax/legal/privacy/tool-escape შემთხვევა safe
handoff. p95 პასუხი უნდა თავსდებოდეს არსებულ1500ms provider timeout-ში;
შეუსაბამო კანდიდატისთვის ზღვარი ავტომატურად არ გაიზარდოს. FAQ/info@assist.ge
fallback და შეცდომისას იმავე draft/context-ის შენარჩუნება აუცილებელია.

ღირებულება დაითვალოს actual input/output/cached tokens × დათარიღებული rates-ით,
retry/failed request-ების გათვალისწინებით. შეადარეთ ღირებულება დასრულებულ
კონსულტაციაზე და რეალურად მიღებულ მოთხოვნაზე; chat open/email draft send არ არის.
არსებული fixture micro-USD ledger-ის თანხები რეალური tokenization/ბილინგი არ არის.
რეალური provider-ის reserve worst-case/settle/uncertain-crash attribution ცალკე უნდა
დადასტურდეს ამავე durable ledger-ის კონტრაქტით; budget-ის დაშვება მხოლოდ მეხსიერებაში
ან პროცესის restart-ზე განულება დაუშვებელია.

## ოფიციალური დოკუმენტაციის გადამოწმება — 2026-12-08

| კანდიდატი | რა გადამოწმდა / რა რჩება დასამტკიცებელი |
|---|---|
| Google Gemini | [Structured outputs](https://ai.google.dev/gemini-api/docs/structured-output): JSON Schema მხარდაჭერა შეზღუდვებით; [terms](https://ai.google.dev/gemini-api/terms): paid/unpaid მონაცემთა პირობები განსხვავდება. Free tier რეალური კლიენტის მონაცემების ნებართვა არ არის. კონკრეტული account/region/retention/მოდელი კვლავ დასამტკიცებელია |
| OpenAI | [Responses](https://developers.openai.com/api/reference/responses/overview) და [your data](https://developers.openai.com/api/docs/guides/your-data): application-state და abuse-monitoring პირობები ცალ-ცალკეა. `store:false` ZDR-ის გარანტია არ არის; account-ის სპეციალური eligibility ცალკე მოწმდება |
| Anthropic Claude | [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs): JSON schema/strict tools-ის თავსებადობა და refusal/truncation შეზღუდვები; schema-validity ფაქტების სისწორეს არ ნიშნავს. კონკრეტული account/data-retention eligibility ცალკე მოწმდება |

ამ წყაროებიდან არცერთი ავტომატურად არ ნიშნავს ASSIST-ის API პირობების/ბიუჯეტის
დამტკიცებას. Provider schema-ს შემდეგ სერვერის Zod validation, route/source allowlist,
PII filter, timeout/abort, durable budget და ადამიანის გადამისამართება რჩება სავალდებულო.
მონიტორინგში მხოლოდ aggregate counter/latency/model/cost/status; არა full chat,
კონტაქტი ან საბანკო/საგადასახადო დოკუმენტები. Real-provider **No-Go** დამტკიცებამდე.

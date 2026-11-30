// Exact reviewed subset. Parity with full FAQ is regression-tested.
const items = {
  "ka": [
    [
      "multiple",
      "შეიძლება რამდენიმე მომსახურება ერთად ავირჩიო?",
      "კი. შეგიძლიათ მონიშნოთ ნებისმიერი კომბინაცია. საქმიანობის სფერო არჩევანს არ ზღუდავს და სავალდებულო პაკეტები არ არსებობს."
    ],
    [
      "price",
      "კალკულატორი საბოლოო ფასს აჩვენებს?",
      "არა. კალკულატორის თანხები და კოეფიციენტები დემოა — ეს არ არის მოქმედი ტარიფი ან კომერციული შეთავაზება. რეალური ფასი საქმიანობის, მოცულობის, პერიოდებისა და საჭირო სამუშაოს მიხედვით ცალკე თანხმდება."
    ],
    [
      "scope",
      "რა შედის მომსახურებაში?",
      "დაწყებამდე თანხმდება სამუშაოს მოცულობა, შედეგის ფორმა, პერიოდულობა და პასუხისმგებლობები. აღრიცხვის აღდგენა ან სხვა სპეციალური პროექტი ცალკე განიხილება."
    ]
  ],
  "en": [
    [
      "multiple",
      "Can I choose several services together?",
      "Yes. Choose any combination. Your industry does not restrict services, and no fixed package is required."
    ],
    [
      "price",
      "Does the calculator show a final price?",
      "No. The amounts and coefficients are a demo, not an active tariff or commercial offer. Actual pricing is agreed separately based on your activity, volume, periods and required work."
    ],
    [
      "scope",
      "What is included in the service?",
      "Scope, deliverables, frequency and responsibilities are agreed before work begins. Historical cleanup and special projects are discussed separately."
    ]
  ],
  "ru": [
    [
      "multiple",
      "Можно выбрать несколько услуг?",
      "Да. Выберите любое сочетание. Отрасль не ограничивает услуги; обязательных пакетов нет."
    ],
    [
      "price",
      "Калькулятор показывает окончательную цену?",
      "Нет. Суммы и коэффициенты демонстрационные; это не действующий тариф и не коммерческое предложение. Реальная цена согласуется отдельно с учётом деятельности, объёма, периодов и задач."
    ],
    [
      "scope",
      "Что входит в услугу?",
      "До начала работ согласуются объём, результат, периодичность и ответственность. Восстановление учёта и специальные проекты обсуждаются отдельно."
    ]
  ]
} as const;
export const homeFaqItems=(language:string)=>items[language.startsWith("en")?"en":language.startsWith("ru")?"ru":"ka"];

// Single approved service metadata source; homepage does not import unrelated routes.
import {siteLanguages,type SiteLanguage} from './localization';
export const serviceTitles:Record<string,[string,string,string]>={
  "/services/accounting": [
    "ბუღალტრული აუთსორსინგი",
    "Outsourced accounting",
    "Бухгалтерский аутсорсинг"
  ],
  "/services/tax": [
    "საგადასახადო კონსულტაცია",
    "Tax consultation in Georgia",
    "Налоговые консультации в Грузии"
  ],
  "/services/legal": [
    "იურიდიული მომსახურება",
    "Legal services",
    "Юридические услуги"
  ],
  "/services/business": [
    "რეგისტრაცია და ბიზნეს ასისტი",
    "Registration and business assistance",
    "Регистрация и бизнес-поддержка"
  ],
  "/services/audit": [
    "აუდიტი და ანგარიშგება",
    "Audit and reporting",
    "Аудит и отчётность"
  ],
  "/services/hr": [
    "HR მომსახურება",
    "HR services",
    "HR-услуги"
  ]
};
export const serviceDescriptions:Record<string,[string,string,string]>={
  "/services/accounting": [
    "ბუღალტრული აუთსორსინგი ბიზნესისთვის: დოკუმენტების აღრიცხვა, ხელფასებისა და ანგარიშგების მხარდაჭერა. გაეცანით სამუშაოს ფარგლებსა და ფასის განმსაზღვრელ ფაქტორებს.",
    "Outsourced bookkeeping and accounting support for businesses in Georgia. Understand document handling, payroll support, reporting scope and what affects a quote.",
    "Бухгалтерский аутсорсинг для бизнеса в Грузии: учёт документов, поддержка расчёта зарплаты и отчётности. Узнайте состав работ и факторы стоимости."
  ],
  "/services/tax": [
    "საგადასახადო კონსულტაცია ბიზნესისთვის: კონკრეტული საკითხის განხილვა, დეკლარაციების მხარდაჭერა და რისკების შეფასება. შეათანხმეთ სამუშაოს მოცულობა.",
    "Tax consultation for business questions in Georgia: review a specific issue, discuss declaration support and clarify the scope before an engagement.",
    "Налоговые консультации по вопросам бизнеса в Грузии: разбор ситуации, поддержка деклараций и оценка рисков. Состав работ согласуется заранее."
  ],
  "/services/legal": [
    "ასისტის ბიზნესის იურიდიული მხარდაჭერის მიმართულება: გაეცანით აღწერას, შეარჩიეთ საჭირო მომსახურებები და მოგვიყევით კონკრეტული საკითხის შესახებ.",
    "Explore ASSIST business legal support. Describe the issue and agree the relevant work and scope before starting an engagement.",
    "Юридическая поддержка бизнеса от ASSIST: опишите вопрос и согласуйте подходящий состав работ до начала сотрудничества."
  ],
  "/services/business": [
    "კომპანიის რეგისტრაციისა და ბიზნესის ყოველდღიური მხარდაჭერის მიმართულებები. საჭირო პროცედურები და სამუშაოს ფარგლები კონკრეტული მოთხოვნით განისაზღვრება.",
    "Business registration and day-to-day support from ASSIST. Discuss the relevant procedures and scope for your particular business request.",
    "Регистрация компании и текущая поддержка бизнеса от ASSIST. Необходимые процедуры и объём работ уточняются по конкретному запросу."
  ],
  "/services/audit": [
    "აუდიტისა და ფინანსური ანგარიშგების მხარდაჭერა: განსაზღვრეთ შემოწმების მიზანი, განსახილველი დოკუმენტები და საჭირო შედეგი თანამშრომლობის დაწყებამდე.",
    "Audit and financial reporting support: define the purpose, documents and required deliverable before agreeing the engagement and checking relevant authority.",
    "Поддержка аудита и финансовой отчётности: определите цель проверки, документы и ожидаемый результат до согласования работ и полномочий исполнителя."
  ],
  "/services/hr": [
    "ასისტის HR მომსახურება: თანამშრომლების შერჩევის, საკადრო პროცესებისა და გუნდის მხარდაჭერის მიმართულებები. გაეცანით თანამშრომლობის შესაძლებლობებს.",
    "ASSIST HR support covers recruitment and personnel processes. Explore the service direction and discuss your team’s requirements.",
    "HR-поддержка ASSIST: подбор сотрудников и кадровые процессы. Ознакомьтесь с направлением и обсудите потребности вашей команды."
  ]
};
export function serviceOverviewMeta(path:string,language:string){
 const lang:SiteLanguage=language.startsWith('en')?'en':language.startsWith('ru')?'ru':'ka';
 const i=siteLanguages.indexOf(lang);
 if(!Object.hasOwn(serviceTitles,path))throw Error('Unknown service metadata');
 return {label:serviceTitles[path][i],description:serviceDescriptions[path][i]};
}

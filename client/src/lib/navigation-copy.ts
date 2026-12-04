// Small shared labels; detailed form/calculator copy stays on its lazy route.
const labels = {
  "ka": {
    "industries": "ინდუსტრიები",
    "faq": "ხშირი კითხვები",
    "quote": "მიიღე შეთავაზება",
    "allFaq": "ყველა კითხვის ნახვა",
    "nav": "შეაფასე ღირებულება"
  },
  "en": {
    "industries": "Industries",
    "faq": "FAQ",
    "quote": "Request a quote",
    "allFaq": "View all questions",
    "nav": "Estimate the cost"
  },
  "ru": {
    "industries": "Отрасли",
    "faq": "Вопросы и ответы",
    "quote": "Получить предложение",
    "allFaq": "Все вопросы",
    "nav": "Оценить стоимость"
  }
};
export const navigationCopy=(language:string)=>labels[language.startsWith("en")?"en":language.startsWith("ru")?"ru":"ka"];

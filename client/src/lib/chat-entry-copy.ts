// Only launcher/hero copy belongs to the initial graph. Full chat copy is lazy.
const entries = {
  ka: {
    title: "ჰკითხე ასისტს",
    start: "არ იცით, საიდან დაიწყოთ?",
    startNote:
      "აღწერეთ საჭიროება. დაგეხმარებით შესაბამისი მიმართულებისა და შემდეგი ნაბიჯის პოვნაში.",
  },
  en: {
    title: "Ask ASSIST",
    start: "Not sure where to start?",
    startNote:
      "Describe your needs. Find the relevant service and your next step.",
  },
  ru: {
    title: "Спросить ASSIST",
    start: "Не знаете, с чего начать?",
    startNote: "Опишите задачу. Найдите подходящую услугу и следующий шаг.",
  },
};
export const chatEntryCopy = (language: string) =>
  entries[
    language.startsWith("en") ? "en" : language.startsWith("ru") ? "ru" : "ka"
  ];

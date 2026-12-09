// Synthetic only: ten different industries/workloads in each supported language.
export const journeyCases=['ka','en','ru'].flatMap((language,l)=>[
 ['retail',['bookkeeping','tax-advice'],'trade'],
 ['education',['bookkeeping','payroll'],'service'],
 ['medical',['bookkeeping','financial-reporting'],'service'],
 ['logistics',['bookkeeping','filings'],'service'],
 ['wholesale',['bookkeeping','tax-review'],'trade'],
 ['distribution',['bookkeeping','management-reporting'],'trade'],
 ['manufacturing',['bookkeeping','financial-audit'],'manufacturing'],
 ['hotels',['bookkeeping','hr'],'hospitality'],
 ['startups',['bookkeeping','business'],'service'],
 ['service',['bookkeeping','legal'],'service'],
].map(([industry,services,calculatorIndustry],i)=>({
 key:`journey-${language}-${i+1}`,language,industry,services,
 question:[`მიმდინარე ბუღალტერია მჭირდება`, `I need ongoing bookkeeping`, `Нужен текущий бухгалтерский учёт`][l],
 summary:[`გამოგონილი მოთხოვნა: მიმდინარე აღრიცხვა და შერჩეული დამატებითი მომსახურება.`, `Synthetic request: ongoing bookkeeping and the selected additional service.`, `Вымышленная заявка: текущий учёт и выбранная дополнительная услуга.`][l],
 calculator:{industry:calculatorIndustry,documents:20+i*41,employees:i+1,vat:i%2===0,type:i===9?'recovery':'monthly'},
 outcome:i%3===0?'lost':'won',
})));

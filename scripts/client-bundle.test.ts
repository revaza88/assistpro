import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { clientContentFiles } from './tailwind-content';
import i18n, { changeSiteLanguage } from '../client/src/lib/i18n';
import {navigationCopy} from '../client/src/lib/navigation-copy';
import {requestCopy} from '../client/src/lib/request-copy';
import {calculatorCopy} from '../client/src/lib/calculator-copy';
import {homeFaqItems} from '../client/src/lib/home-faq-copy';
import {faqItems} from '../client/src/lib/faq-copy';
import {serviceOverviewMeta,serviceTitles} from '../src/shared/service-metadata';
import {pageSeo} from '../src/shared/seo-meta';

test('small eager action labels and home FAQ match full reviewed lazy-route copy in all locales',()=>{
 for(const l of ['ka','en','ru']){
  const {nav,...actions}=navigationCopy(l),full=requestCopy(l);
  assert.equal(nav,calculatorCopy(l).nav);
  for(const key of Object.keys(actions) as (keyof typeof actions)[])assert.equal(actions[key],full[key]);
  assert.deepEqual(homeFaqItems(l),faqItems(l).filter(([id])=>['multiple','price','scope'].includes(id)));
 }
});

test('homepage service metadata stays identical to canonical localized SEO without loading unrelated routes',()=>{
 assert.equal(Object.keys(serviceTitles).length,6);
 for(const path of Object.keys(serviceTitles))for(const language of ['ka','en','ru']){
  const full=pageSeo(path,language);assert.deepEqual(serviceOverviewMeta(path,language),{label:full.label,description:full.description});
 }
 assert.throws(()=>serviceOverviewMeta('/contact','ka'),/Unknown service/);
});

test('eager Georgian bootstrap reuses the initialized dictionary without a language-change event',async()=>{
 assert.equal(i18n.language,'ka');assert.equal(i18n.isInitialized,true);
 let changes=0;const changed=()=>{changes++;};i18n.on('languageChanged',changed);
 try{await changeSiteLanguage('ka');assert.equal(changes,0);}finally{i18n.off('languageChanged',changed);}
});

test('optional translations load on demand and match the reviewed dictionaries', async () => {
  assert.equal(i18n.hasResourceBundle('en', 'translation'), false);
  assert.equal(i18n.hasResourceBundle('ru', 'translation'), false);
  // Reviewed copy: responsibility is agreed before work begins, matching FAQ.
  // Keep dictionary fingerprints strict after the bounded KA/EN/RU correction.
  const expected = {
    ka: '1b3e7ae4d7ba423ef09816ee99e8ea1b020cc2c5fe82a206ee8ea57f127dd6c1',
    en: '6656bb10c73faeb51ab1d56fd7dc20840d0aba136f8d0544754a605e625a842a',
    ru: '4edd430ba2d12ceea54f105d3e9305a610f81480ebd619ae54ce5aed28c2ff4d',
  };
  for (const language of ['ka', 'en', 'ru'] as const) {
    await changeSiteLanguage(language);
    assert.equal(i18n.language, language);
    const { serviceSearch, ...legacy } = i18n.getResourceBundle(language, 'translation');
    assert.equal(createHash('sha256').update(JSON.stringify(legacy)).digest('hex'), expected[language]);
    assert.ok(serviceSearch.accounting.faq.length >= 3);
  }
  await changeSiteLanguage('ka');
});

test('public translations have matching keys and no editorial team placeholder', async () => {
  const paths = (value: unknown, prefix = ''): string[] => value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) => paths(child, prefix + '.' + key)).sort()
    : [prefix];
  const baseline = paths(i18n.getResourceBundle('ka', 'translation'));
  for (const language of ['ka', 'en', 'ru'] as const) {
    await changeSiteLanguage(language);
    const dictionary = i18n.getResourceBundle(language, 'translation');
    assert.deepEqual(paths(dictionary), baseline, language + ' translation key parity');
    assert.doesNotMatch(dictionary.about.ourTeamText, /ვიზუალი მზად|ჩანართი გუნდის|brief insert|visual is ready|краткая вставка|визуальные материалы/i);
  }
  await changeSiteLanguage('ka');
});

test('initial and repeated active-language requests do not reload resources or broadcast language changes', async()=>{
  try {
    for(const language of ['ka','en','ru'] as const){
      await changeSiteLanguage(language);
      let changes=0;const changed=()=>{changes++;};i18n.on('languageChanged',changed);
      try{await changeSiteLanguage(language);await changeSiteLanguage(language);assert.equal(changes,0,language+' redundant language changes');}
      finally{i18n.off('languageChanged',changed);}
    }
  }finally{await changeSiteLanguage('ka');}
});

test('Tailwind follows lazy routes and shared controls, excluding unreachable prototypes', () => {
  const files = clientContentFiles().map(file => file.replaceAll('\\', '/'));
  for (const file of ['pages/calculator.tsx', 'pages/services/accounting.tsx', 'pages/contact.tsx', 'components/ui/button.tsx', 'lib/locales/en.ts', 'lib/locales/ru.ts']) {
    assert.ok(files.some(path => path.endsWith(file)), file);
  }
  for (const file of ['components/BlogTeaserSection.tsx', 'components/ui/chart.tsx', 'components/ui/dropdown-menu.tsx']) {
    assert.ok(!files.some(path => path.endsWith(file)), file);
  }
});

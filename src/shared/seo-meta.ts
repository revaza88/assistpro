// Lightweight shared page metadata; structured data and full FAQ are separate.
import {seoDescriptions} from './seo-descriptions';
import {localizedPath,siteLanguages,splitLocalePath,type SiteLanguage} from './localization';
const titles: Record<string, [string, string, string]> = {
  '/': ['ბუღალტერია და ბიზნესის მხარდაჭერა', 'Accounting and business support', 'Бухгалтерия и поддержка бизнеса'],
  '/services': ['მომსახურებები', 'Services', 'Услуги'],
  '/services/accounting': ['ბუღალტრული აუთსორსინგი', 'Outsourced accounting', 'Бухгалтерский аутсорсинг'],
  '/services/tax': ['საგადასახადო კონსულტაცია', 'Tax consultation in Georgia', 'Налоговые консультации в Грузии'],
  '/services/legal': ['იურიდიული მომსახურება', 'Legal services', 'Юридические услуги'],
  '/services/business': ['რეგისტრაცია და ბიზნეს ასისტი', 'Registration and business assistance', 'Регистрация и бизнес-поддержка'],
  '/services/audit': ['აუდიტი და ანგარიშგება', 'Audit and reporting', 'Аудит и отчётность'],
  '/services/hr': ['HR მომსახურება', 'HR services', 'HR-услуги'],
  '/industries': ['ინდუსტრიისა და მომსახურებების არჩევა', 'Choose your industry and services', 'Выбор отрасли и услуг'],
  '/calculator': ['ფასის დემო კალკულატორი', 'Demo cost calculator', 'Демо-калькулятор стоимости'],
  '/contact': ['კონტაქტი და მოკლე მოთხოვნა', 'Contact and inquiry', 'Контакты и запрос'],
  '/faq': ['ხშირი კითხვები', 'Frequently asked questions', 'Частые вопросы'],
  '/about': ['ჩვენ შესახებ', 'About us', 'О нас'],
  '/team': ['გუნდის შესახებ', 'About the team', 'О команде'],
  '/career': ['კარიერა', 'Careers', 'Карьера'],
};

export const publicPaths = Object.keys(titles);
export const localizedPublicPaths = siteLanguages.flatMap(language => publicPaths.map(path => localizedPath(path, language)));
export const prerenderPaths = [...localizedPublicPaths, ...siteLanguages.map(language => localizedPath('/404', language))];
export const isPublicPath = (path: string) => Object.hasOwn(titles, splitLocalePath(path).path);
const excluded = ['/contact','/team','/career','/industries','/calculator'];
export const sitemapPaths = localizedPublicPaths.filter(path => !excluded.includes(splitLocalePath(path).path));
export function pageSeo(path: string, language?: string) {
  const parsed = splitLocalePath(path), requested = language ?? parsed.language;
  const lang: SiteLanguage = requested.startsWith('en') ? 'en' : requested.startsWith('ru') ? 'ru' : 'ka';
  const index = siteLanguages.indexOf(lang), label = titles[parsed.path]?.[index] ?? ['გვერდი ვერ მოიძებნა','Page not found','Страница не найдена'][index];
  return { lang, label, title: label + ' | ' + ['ასისტი','ASSIST','АССИСТ'][index], description: seoDescriptions[parsed.path]?.[index] ?? ['მოთხოვნილი გვერდი ვერ მოიძებნა. დაბრუნდით ასისტის მთავარ გვერდზე.','The requested page could not be found. Return to the ASSIST home page.','Страница не найдена. Вернитесь на главную страницу ASSIST.'][index], indexable: isPublicPath(path) && !excluded.includes(parsed.path), canonicalPath: localizedPath(parsed.path, lang) };
}
export function siteOrigin(value?: string): string | null {
  if (!value) return null;
  const url = new URL(value);
  if (!['https:','http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('SITE_URL must be an HTTP(S) origin without path, credentials, query or fragment');
  return url.origin;
}
export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]!);
export function languageAlternates(path: string, origin: string) {
  if (!isPublicPath(path)) return '';
  return [...siteLanguages.map(lang => '<link rel="alternate" hreflang="' + lang + '" href="' + escapeHtml(origin + localizedPath(path, lang)) + '" />'), '<link rel="alternate" hreflang="x-default" href="' + escapeHtml(origin + localizedPath(path, 'ka')) + '" />'].join('\n');
}
export const serviceEditorialRevision='2026-11-30';

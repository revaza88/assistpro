import {brandLogo} from './brand';
import {company} from './company';
import {localizedPath,siteLanguages,splitLocalePath} from './localization';
import {faqItems} from '../../client/src/lib/faq-copy';
import {isPublicPath,pageSeo,escapeHtml,languageAlternates,serviceEditorialRevision} from './seo-meta';
export * from './seo-meta';
export function structuredData(path: string, origin: string, language?: string) {
  if (!isPublicPath(path)) return null;
  const meta = pageSeo(path, language), base = splitLocalePath(path).path, url = origin + meta.canonicalPath;
  const organization = { '@type':'Organization', '@id':origin+'/#organization', name:'ASSIST — ასისტი', legalName:company.legalName, taxID:company.identificationCode, url:origin+'/', email:company.email, address:{ '@type':'PostalAddress', streetAddress:company.address, addressLocality:'თბილისი', addressCountry:'GE' }, logo:{ '@type':'ImageObject', url:origin+brandLogo.src, width:brandLogo.width, height:brandLogo.height } };
  const graph: Record<string, unknown>[] = [organization];
  if(base==='/faq') {
    const items=faqItems(meta.lang);
    graph.push({'@type':'FAQPage','@id':url+'#faq',url,inLanguage:meta.lang,publisher:{'@id':origin+'/#organization'},mainEntity:items.map(([,question,answer])=>({'@type':'Question',name:question,acceptedAnswer:{'@type':'Answer',text:answer}}))});
  }
  if (base.startsWith('/services/')) {
    const home = ['მთავარი','Home','Главная'][siteLanguages.indexOf(meta.lang)];
    graph.push({ '@type':'BreadcrumbList', '@id':url+'#breadcrumb', itemListElement:[{ '@type':'ListItem', position:1, name:home, item:origin+localizedPath('/',meta.lang) },{ '@type':'ListItem', position:2, name:pageSeo('/services',meta.lang).label, item:origin+localizedPath('/services',meta.lang) },{ '@type':'ListItem', position:3, name:meta.label, item:url }] });
    if (['/services/accounting','/services/tax','/services/audit'].includes(base)) graph.push({ '@type':'Service', '@id':url+'#service', name:meta.label, description:meta.description, url, provider:{ '@id':origin+'/#organization' }, mainEntityOfPage:url });
    if (['/services/accounting','/services/tax','/services/audit'].includes(base)) graph.push({'@type':'WebPage','@id':url+'#webpage',url,name:meta.label,inLanguage:meta.lang,dateModified:serviceEditorialRevision,author:{'@id':origin+'/#organization'},publisher:{'@id':origin+'/#organization'},mainEntity:{'@id':url+'#service'}});
  }
  return { '@context':'https://schema.org', '@graph':graph };
}
export function seoHead(path: string, origin: string | null, indexing: boolean, query = false, nonce = ''): string {
  const meta = pageSeo(path), robots = indexing && meta.indexable && !query ? 'index,follow' : 'noindex,follow';
  const url = origin && isPublicPath(path) ? origin + meta.canonicalPath : null;
  const data = origin && !query ? structuredData(path, origin) : null;
  return '<title>'+escapeHtml(meta.title)+'</title>\n'
    + '<meta name="description" content="'+escapeHtml(meta.description)+'" />\n<meta name="robots" content="'+robots+'" />\n'
    + '<meta name="site-indexing" content="'+indexing+'" />\n<meta name="site-origin" content="'+escapeHtml(origin??'')+'" />\n'
    + '<meta property="og:title" content="'+escapeHtml(meta.title)+'" />\n<meta property="og:description" content="'+escapeHtml(meta.description)+'" />\n<meta property="og:type" content="website" />\n<meta property="og:site_name" content="ASSIST — ასისტი" />\n<meta property="og:locale" content="'+({ka:'ka_GE',en:'en_US',ru:'ru_RU'}[meta.lang])+'" />\n<meta name="twitter:card" content="summary" />\n'
    + (origin ? '<meta property="og:image" content="'+escapeHtml(origin+brandLogo.src)+'" />\n<meta property="og:image:width" content="'+brandLogo.width+'" />\n<meta property="og:image:height" content="'+brandLogo.height+'" />\n<meta property="og:image:alt" content="'+brandLogo.alt+'" />\n<meta name="twitter:image" content="'+escapeHtml(origin+brandLogo.src)+'" />\n<meta name="twitter:image:alt" content="'+brandLogo.alt+'" />\n' : '')
    + (url ? '<link rel="canonical" href="'+escapeHtml(url)+'" /><meta property="og:url" content="'+escapeHtml(url)+'" />\n'+languageAlternates(meta.canonicalPath,origin!) : '')
    + (data ? '\n<script type="application/ld+json" data-site-schema nonce="'+escapeHtml(nonce)+'">'+JSON.stringify(data).replaceAll('<','\u003c')+'</script>' : '');
}

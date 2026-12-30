'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const SEO=require('../scripts/seo-manager.cjs');

const SITE=SEO.ORIGIN;
test('shared primary navigation stays available at mobile widths',()=>{
 const css=fs.readFileSync(path.join(__dirname,'..','site.css'),'utf8');
 const mobile=css.match(/@media\(max-width:900px\)\{([\s\S]*?)\}\s*@media/)?.[1];
 assert.ok(mobile,'shared stylesheet defines a mobile layout');
 assert.match(mobile,/\.site-nav\{[^}]*flex-wrap:wrap/,'header can wrap its navigation');
 assert.match(mobile,/\.nav-links\{[^}]*display:flex[^}]*flex-basis:100%/,'primary links occupy a visible row');
 assert.match(mobile,/\.nav-links a\{[^}]*min-height:44px/,'mobile links provide usable touch targets');
 assert.doesNotMatch(css,/\.nav-links\s*\{[^}]*display\s*:\s*none/,'no breakpoint hides the primary links');
});
test('public scanner explanations describe positive rounded results without an unavailable value mode',()=>{
 for(const page of ['index.html','about.html','faq.html']){
  const html=fs.readFileSync(path.join(__dirname,'..',page),'utf8');
  assert.match(html,/theoretical quoted-price arbitrage with positive profit and ROI after stake rounding/,page);
  assert.doesNotMatch(html,/value comparisons|value rows|What does VALUE mean|guaranteed-return condition/i,page);
 }
 const faq=fs.readFileSync(path.join(__dirname,'..','faq.html'),'utf8');
 assert.match(faq,/sampled fixtures or with your current filters/);
 assert.match(faq,/Missing or rate-limited feeds can also reduce coverage/);
 assert.match(faq,/Positive quoted returns do not guarantee profit/);
});
test('pricing page exposes its main heading at level one',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','pricing.html'),'utf8');
 const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
 assert.ok(main,'pricing page has a main landmark');
 assert.equal((main.match(/<h1\b/g)||[]).length,1,'one main heading is available to heading navigation');
 assert.match(main,/<h1\b[^>]*>Simple access while Top Notch Arb is in beta<\/h1>/);
});
test('market guide describes current scanner coverage without advertising unavailable markets',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','how-it-works.html'),'utf8');
 const section=html.match(/<h2>Moneyline, spreads and totals<\/h2><p>(.*?)<\/p>/)?.[1];
 assert.ok(section,'guide retains its market coverage explanation');
 assert.match(section,/pre-match match-winner or moneyline markets only/);
 assert.match(section,/Spreads, handicaps and totals are not yet connected/);
 assert.match(section,/full-time soccer.*home, draw and away outcomes/);
 assert.doesNotMatch(section,/as well as supported spread and totals opportunities/);
});
test('homepage market coverage matches the connected match-winner scanner',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const marketStat=html.match(/<div class="hero-stat"><span>Markets<\/span><strong>(.*?)<\/strong><\/div>/)?.[1];
 assert.equal(marketStat,'Match winner','homepage must not advertise multiple connected market types');
 const scanner=fs.readFileSync(path.join(__dirname,'..','scanner.html'),'utf8');
 assert.match(scanner,/<option value="spreads" disabled>/);
 assert.match(scanner,/<option value="totals" disabled>/);
});
function testSite(fn){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arb-seo-'));
 function page(name,title,desc=true,canonical=true,robots=''){
  let html='<!doctype html><html><head><title>'+title+'</title>';
  if(desc)html+='<meta name="description" content="Useful factual guidance about sports odds and balanced wagers.">';
  if(canonical)html+='<link rel="canonical" href="'+SITE+(name==='index.html'?'/':'/'+name)+'">';
  if(robots)html+='<meta name="robots" content="'+robots+'">';
  fs.writeFileSync(path.join(dir,name),html+'</head><body><h1>'+title+'</h1></body></html>');
 }
 try{return fn({dir,page})}finally{fs.rmSync(dir,{recursive:true,force:true})}
}
test('SEO generator lists only existing canonical indexable pages',()=>testSite(({dir,page})=>{
 page('index.html','Homepage');page('scanner.html','Scanner');page('bookmakers.html','Bookmakers');
 page('account.html','Account');page('login.html','Login');page('404.html','404');
 page('hidden.html','Hidden',true,true,'noindex');
 const report=SEO.run('--apply',dir,true);
 assert.deepEqual(report.pagesIncluded,['index.html','scanner.html','bookmakers.html']);
 const map=fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8');
 assert.match(map,/<loc>https:\/\/arb-scanner-app\.vercel\.app\/bookmakers\.html<\/loc>/);
 assert.doesNotMatch(map,/account\.html|login\.html|404\.html|hidden\.html|<lastmod>/);
 assert.equal((map.match(/<url>/g)||[]).length,3);
 assert.equal(SEO.run('--check',dir).status,'clean');
 assert.equal(SEO.run('--apply',dir,true).changed.length,0);
}));
test('SEO generator detects bad canonical and never promotes fake URLs',()=>testSite(({dir,page})=>{
 page('index.html','Home');
 page('bad.html','Incorrect canonical',true,false);
 const report=SEO.run('--audit',dir,false);
 assert.equal(report.pagesIncluded.length,1);
 assert.equal(report.recommendations[0].reason,'missing-canonical');
 assert.deepEqual(report.changed.sort(),['robots.txt','sitemap.xml']);
}));
test('SEO audit does not modify any files until apply',()=>testSite(({dir,page})=>{
 page('scanner.html','Scanner');
 const audit=SEO.run('--audit',dir,false);
 assert.equal(audit.changed.length,2);
 assert.equal(fs.existsSync(path.join(dir,'sitemap.xml')),false);
 assert.equal(SEO.run('--check',dir,false).status,'out-of-date');
}));
test('real website metadata produces useful sitemap including bookmaker connections',()=>{
 const r=SEO.analyze();
 assert.ok(r.included.includes('index.html'));
 assert.ok(r.included.includes('scanner.html'));
 assert.ok(r.included.includes('bookmakers.html'));
 assert.ok(!r.included.includes('account.html'));
 assert.ok(!r.included.includes('login.html'));
 assert.deepEqual(r.warnings,[],'fix factual page metadata rather than silently excluding intended pages');
});

test('404 recovery navigation identifies Top Notch Arb and retains working destinations',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','404.html'),'utf8');
 assert.match(html,/<title>Page Not Found \| Top Notch Arb<\/title>/);
 assert.match(html,/<a class="site-brand" href="\/"><span class="site-logo">TNA<\/span>Top Notch Arb<\/a>/);
 assert.match(html,/<a[^>]*href="\/">Back to Top Notch Arb<\/a>/);
 assert.match(html,/<a[^>]*href="\/scanner\.html">Open Scanner<\/a>/);
 assert.match(html,/<meta name="robots" content="noindex">/);
 assert.doesNotMatch(html,/Kaka Arb/);
 for(const page of ['index.html','scanner.html']){
  assert.ok(fs.existsSync(path.join(__dirname,'..',page)),page+' recovery destination exists');
 }
});

test('homepage keyboard navigation starts with a skip link to the focusable main landmark',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 assert.match(html,/<body>\s*<a class="site-skip-link" href="#main-content">Skip to main content<\/a>\s*<header\b/);
 assert.match(html,/<main id="main-content" tabindex="-1">/);
});

test('scanner primary navigation identifies the current page',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','scanner.html'),'utf8');
 const nav=html.match(/<nav class="site-nav"[^>]*>[\s\S]*?<\/nav>/)?.[0];
 assert.match(nav,/<a\b(?=[^>]*href="\/scanner\.html")(?=[^>]*aria-current="page")[^>]*>/);
});

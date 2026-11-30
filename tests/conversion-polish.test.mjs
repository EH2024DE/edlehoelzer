import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {formatReviewDate,reviewDateLabel} from '../scripts/review-content.mjs';

test('review dates are localized, including month-only and observed relative Google dates',()=>{
  assert.equal(formatReviewDate('2026-11-09',false),'09.11.2026');
  assert.equal(formatReviewDate('2026-11',false),'November 2026');
  assert.equal(formatReviewDate('2026-11-09',true),'09/11/2026');
  assert.equal(reviewDateLabel({dateLabel:'vor einem Monat',observedAt:'2026-11-09'},false),'vor einem Monat · Anzeige 09.11.2026');
});
test('new-design purchase clicks have one canonical event and policy links are excluded',()=>{
  const source=fs.readFileSync(new URL('../main.js',import.meta.url),'utf8');
  const start=source.indexOf('function initConversionTracking()'),end=source.indexOf('\nfunction ',start+1);
  const listeners=[],events=[];
  const context={window:{location:{pathname:'/produkte/example/',href:'https://edlehoelzer.de/produkte/example/'},EdleAnalytics:{track:(...args)=>events.push(args)}},document:{body:{classList:{contains:()=>true}},addEventListener:(type,cb)=>listeners.push(cb),querySelectorAll:()=>[]},URL};
  vm.runInNewContext(source.slice(start,end)+'\ninitConversionTracking();',context);
  function click({policy=false,placement=null,hero=false,card=false}={}){
    const href=hero?'/produkte.html#produktfinder':card?'/produkte/example/':'https://www.etsy.com/listing/123';
    const link={href,textContent:'Action',getAttribute:name=>name==='href'?href:name==='data-conversion-location'?placement:null,hasAttribute:name=>name==='data-etsy-policy'?policy:name==='data-etsy-link'&&!hero&&!card,closest:s=>s==='.hero__actions'?hero:s==='.homepageProductGrid .productCard'?card:s==='.productPreview__earlyPurchase'?!placement&&!hero&&!card:false};
    listeners[0]({target:{closest:()=>link}});
  }
  click();click({placement:'sticky'});click({policy:true});click({hero:true});click({card:true});
  assert.equal(events.filter(e=>e[0]==='etsy_checkout_click').length,2);
  assert.deepEqual(events.filter(e=>e[0]==='etsy_checkout_click').map(e=>e[1].placement),['main','sticky']);
  assert.equal(events.filter(e=>e[0]==='homepage_hero_click').length,1);
  assert.equal(events.filter(e=>e[0]==='homepage_product_open').length,1);
});

test('purchase enquiry preserves the product and selection in a localized mailto draft',()=>{
  const source=fs.readFileSync(new URL('../main.js',import.meta.url),'utf8');
  const start=source.indexOf('function purchaseInquiryMailto(');
  const end=source.indexOf('\ndocument.documentElement.classList',start);
  const mailto=vm.runInNewContext(source.slice(start,end)+'\npurchaseInquiryMailto');
  const de=new URL(mailto('Nussbaum & Stockbuche','https://edlehoelzer.de/produkte/beispiel/',
    ['Saftrille: Becken vorne rechts','Gravur'],false,'included'));
  assert.equal(de.pathname,'info@edlehoelzer.de');
  assert.equal(de.searchParams.get('subject'),'Kaufangebot: Nussbaum & Stockbuche');
  assert.match(de.searchParams.get('body'),/^Liebes Edle Hölzer Team,\r\n\r\nkönnt ihr/);
  assert.match(de.searchParams.get('body'),/Ausführung: Saftrille: Becken vorne rechts, Gravur/);
  assert.match(de.searchParams.get('body'),/Pflegebalsam: bereits enthalten/);
  for(const [status,label] of [['optional','Ja / Nein'],['selected','Ja']]){
    const body=new URL(mailto('Brett','https://edlehoelzer.de/',[],false,status)).searchParams.get('body');
    assert.ok(body.split('\r\n').includes('Pflegebalsam dazu? '+label));
  }
  assert.match(de.searchParams.get('body'),/\r\n\r\nArtikel und Ausführung\r\nProdukt:/);
  assert.match(de.searchParams.get('body'),/\r\n\r\nKontakt und Lieferanschrift\r\nVor- und Nachname: \r\nStraße und Hausnummer: \r\nPLZ und Ort: \r\nLand: /);
  const en=new URL(mailto('Care balm','https://edlehoelzer.de/en/produkte/beispiel/',[],true,'none'));
  assert.match(en.searchParams.get('body'),/purchase quote.*including shipping/);
  assert.match(en.searchParams.get('body'),/\r\n\r\nItem and selection\r\nProduct:/);
  assert.match(en.searchParams.get('body'),/\r\n\r\nContact and delivery address\r\nFull name: \r\nStreet and house number: \r\nPostcode and city: \r\nCountry: /);
  assert.doesNotMatch(en.searchParams.get('body'),/Selection:|Add care balm/);
});

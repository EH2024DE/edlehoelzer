import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parse} from 'parse5';
import {root,walk,attr,text} from '../scripts/audit-design-system.mjs';
import {allReviews,originalText} from '../scripts/review-content.mjs';
const reviews=allReviews();
test('all review records have unique public identifiers and no customer account identifiers',()=>{
  assert.equal(reviews.length,52);assert.equal(new Set(reviews.map(r=>r.id)).size,reviews.length);
  assert.equal(reviews.filter(r=>r.source==='Etsy').length,49);assert.equal(reviews.filter(r=>r.source==='Google Maps').length,3);
  for(const review of reviews)assert.ok(!review.reviewerName.includes('Etsy-Kundin'),'all author names are verified');
  assert.equal(reviews.find(r=>r.id==='google-review-nidya').reviewerName,'Nidya');
  const names=JSON.parse(fs.readFileSync(path.join(root,'data/review-author-names.json'),'utf8')).names;
  for(const review of reviews.filter(r=>r.source==='Etsy'))assert.equal(review.reviewerName,names[review.id]);
  for(const review of reviews){assert.ok(review.text.trim());assert.equal(review.needsReview,false);for(const key of ['buyer_user_id','transaction_id','email','address'])assert.equal(review[key],undefined);}
});
for(const [file,route] of [['bewertungen/index.html','/bewertungen/'],['en/reviews/index.html','/en/reviews/']])test(file+' contains all published review text and indexable metadata',()=>{
  const nodes=walk(parse(fs.readFileSync(path.join(root,file),'utf8')));
  const cards=nodes.filter(n=>attr(n,'data-review-id'));assert.equal(cards.length,reviews.length);
  for(const review of reviews)assert.equal(text(walk(cards.find(n=>attr(n,'data-review-id')===review.id)).find(n=>n.tagName==='blockquote')),originalText(review));
  assert.equal(nodes.filter(n=>n.tagName==='h1').length,1);
  assert.equal(attr(nodes.find(n=>n.tagName==='link'&&attr(n,'rel')==='canonical'),'href'),'https://edlehoelzer.de'+route);
  assert.ok(fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').includes('https://edlehoelzer.de'+route));
  const schema=nodes.filter(n=>n.tagName==='script'&&attr(n,'type')==='application/ld+json').map(text).join('');
  assert.ok(!schema.includes('AggregateRating'),'no self-serving organization rating rich-result markup');
  assert.ok(nodes.some(n=>n.tagName==='header'&&attr(n,'class')==='topbar'));
  assert.ok(nodes.some(n=>n.tagName==='footer'));
});

test('Marion’s source, date and excerpt match the scraper and both archive anchors',()=>{
  const review=reviews.find(r=>r.id==='etsy-review-marion-20261217-4471048251');
  assert.equal(review.listingId,'4471048251');
  assert.equal(review.rating,5);
  assert.equal(review.date,'2026-12-17');
  assert.equal(review.excerpt,true);
  assert.match(review.sourceUrl,/etsy\.com\/de\/shop\/EdleHoelzervonKoc#reviews$/);
  for(const [product,archive,route] of [
    ['produkte/teigschaber-holz/index.html','bewertungen/index.html','/bewertungen/'],
    ['en/produkte/teigschaber-holz/index.html','en/reviews/index.html','/en/reviews/']
  ]){
    const productPage=walk(parse(fs.readFileSync(path.join(root,product),'utf8')));
    assert.equal(productPage.filter(n=>attr(n,'href')===route+'#'+review.id).length,1);
    const archivePage=walk(parse(fs.readFileSync(path.join(root,archive),'utf8')));
    const card=archivePage.find(n=>attr(n,'data-review-id')===review.id);
    assert.ok(card);
    const cardNodes=walk(card);
    assert.equal(text(cardNodes.find(n=>n.tagName==='blockquote')),review.text);
    assert.equal(attr(cardNodes.find(n=>n.tagName==='blockquote'),'lang'),'en');
    assert.match(text(card),/Auszug|Excerpt/);
    assert.ok(cardNodes.some(n=>attr(n,'href')===review.sourceUrl));
  }
});

test('December 18–22 reviews are in both archives and on their exact product pages',()=>{
  const expected=[
    ['etsy-review-oliver-20261222-4471048251','4471048251','teigschaber-holz','de'],
    ['etsy-review-jonas-20261220-1818046728','1818046728','laerche-stirnholzbrett','de'],
    ['etsy-review-jonas-20261220-4297451235','4297451235','stirnholzbrett-eiche-esche-buche','de'],
    ['etsy-review-caroline-20261218-4471048251','4471048251','teigschaber-holz','nl'],
    ['etsy-review-michael-20261218-1874454440','1874454440','schneidebretthalter-holz','de']
  ];
  for(const [id,listing,slug,lang] of expected){
    const review=reviews.find(r=>r.id===id);
    assert.equal(review.listingId,listing);
    assert.equal(review.lang,lang);
    for(const [prefix,archive] of [['','/bewertungen/'],['en/','/en/reviews/']]){
      const product=walk(parse(fs.readFileSync(path.join(root,prefix+'produkte/'+slug+'/index.html'),'utf8')));
      assert.equal(product.filter(n=>attr(n,'href')===archive+'#'+id).length,1);
      const page=walk(parse(fs.readFileSync(path.join(root,archive.slice(1),'index.html'),'utf8')));
      const card=page.find(n=>attr(n,'data-review-id')===id);
      assert.ok(card);
      assert.equal(attr(walk(card).find(n=>n.tagName==='blockquote'),'lang'),lang);
    }
  }
});

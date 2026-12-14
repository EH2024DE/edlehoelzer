const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('only the single-scraper product shows approved Etsy review excerpts',()=>{
  const listingId='4471048251';
  const products=JSON.parse(read('products.json')).products;
  const reviews=JSON.parse(read('data/reviews-all.json'));
  for(const [lang,archive,heading] of [
    ['', 'bewertungen/', 'Bewertungen zu diesem Teigschaber'],
    ['en/', 'en/reviews/', 'Reviews for this dough scraper']
  ]){
    const archiveHtml=read(archive+'index.html');
    for(const product of products.filter(p=>!p.canonicalProductId)){
      const html=read(lang+product.productPath.slice(1)+'index.html');
      const ids=[...html.matchAll(/#(etsy-review-[a-f0-9]+)/g)].map(m=>m[1]);
      if(String(product.listingId)!==listingId){
        assert(!html.includes('productReviews__items'),product.productPath);
        continue;
      }
      assert(html.includes(heading));
      assert.equal(ids.length,3);
      assert.equal(new Set(ids).size,3);
      for(const id of ids){
        assert(reviews.some(r=>r.id===id&&r.needsReview===false&&r.source==='Etsy'&&String(r.listingId)===listingId));
        assert(archiveHtml.includes('id="'+id+'"'));
      }
    }
  }
});

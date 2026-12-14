const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('only the pilot product pages show reviews for their exact Etsy listing',()=>{
  const counts=new Map([['4471048251',3],['4470469056',3],['1881802291',2],['1818046728',1],['4389604739',1],['1874454440',2]]);
  const products=JSON.parse(read('products.json')).products;
  const reviews=JSON.parse(read('data/reviews-all.json'));
  for(const [lang,archive,heading] of [
    ['', 'bewertungen/', 'Bewertungen zu diesem Produkt'],
    ['en/', 'en/reviews/', 'Reviews for this product']
  ]){
    const archiveHtml=read(archive+'index.html');
    for(const product of products.filter(p=>!p.canonicalProductId)){
      const html=read(lang+product.productPath.slice(1)+'index.html');
      const ids=[...html.matchAll(/#(etsy-review-[a-f0-9]+)/g)].map(m=>m[1]);
      const count=counts.get(String(product.listingId));
      if(!count){
        assert(!html.includes('productReviews__items'),product.productPath);
        continue;
      }
      assert(html.includes(heading));
      assert.equal(ids.length,count);
      assert.equal(new Set(ids).size,count);
      for(const id of ids){
        assert(reviews.some(r=>r.id===id&&r.needsReview===false&&r.source==='Etsy'&&String(r.listingId)===String(product.listingId)));
        assert(archiveHtml.includes('id="'+id+'"'));
      }
      if(String(product.listingId)==='1818046728') assert(html.includes('<blockquote lang="en">'));
    }
  }
});

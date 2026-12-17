const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { applyStatus } = require('../scripts/apply-etsy-status-snapshot.cjs');
const root = path.resolve(__dirname, '..');
const products = require('../products.json').products;
const checkedAt = '2026-11-25T14:23:55.110Z';

test('only confirmed sold_out changes a board into visible sold inspiration', () => {
  const p = { category: 'board', active: true, priceOrder: 159.99, productPath: '/stable/' };
  applyStatus(p, { status: 200, state: 'sold_out', quantity: 0 }, checkedAt);
  assert.equal(p.availabilityStatus, 'sold');
  assert.equal(p.visibility, 'inspiration');
  assert.equal(p.inspirationOnly, true);
  assert.equal(p.active, false);
  assert.equal(p.directListingUrlVerified, false);
  assert.equal(p.priceOrder, 159.99);
  assert.equal(p.productPath, '/stable/');
});
test('missing, unauthorized and ambiguous listings are never assumed sold', () => {
  for (const result of [undefined, { status: 404 }, { status: 401 }, { status: 200, state: 'inactive', quantity: 0 }]) {
    const p = { active: true, availabilityStatus: 'available', stock: 1 };
    applyStatus(p, result, checkedAt);
    assert.deepEqual(p, { active: true, availabilityStatus: 'available', stock: 1 });
  }
});
test('active listing does not silently revive sold individual variants', () => {
  const p = { active: false, availabilityStatus: 'sold', variants: [{ availabilityStatus: 'sold' }] };
  const before = JSON.stringify(p);
  applyStatus(p, { status: 200, state: 'active', quantity: 2 }, checkedAt);
  assert.equal(JSON.stringify(p), before);
});
test('the sold walnut and oak boards remain selectable in the actual catalogue predicate', () => {
  const source = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
  const start = source.indexOf('  function isGridProduct(product) {');
  const end = source.indexOf('  function isComparableProduct(product) {', start);
  const isGridProduct = vm.runInNewContext(source.slice(start, end) + '\nisGridProduct', {
    availabilityStatus: p => p.availabilityStatus, isAvailableProduct: () => false
  });
  for (const id of ['1850610674', '1774262638']) {
    const p = products.find(p => p.listingId === id);
    assert.equal(p.availabilityStatus, 'sold');
    assert.equal(p.stock, 0);
    assert.equal(isGridProduct(p), true, id);
    for (const prefix of ['', '/en']) {
      const html = fs.readFileSync(path.join(root, prefix + p.productPath, 'index.html'), 'utf8');
      assert.match(html, prefix ? /Sold · One-of-a-kind inspiration/ : /Verkauft · Ein Unikat als Inspiration/);
      const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
      assert.equal(schema.offers, undefined);
    }
  }
  const archived = products.find(p => p.listingId === '4297451235');
  assert.equal(isGridProduct(archived), false);
  for (const [prefix, label, request] of [
    ['', 'Aktuell ausverkauft', '/schneidebrett-nach-mass/?nachfertigung=' + archived.id + '#anfrage'],
    ['/en', 'Currently sold out', '/en/custom-cutting-board/?nachfertigung=' + archived.id + '#enquiry']
  ]) {
    const html = fs.readFileSync(path.join(root, prefix + archived.productPath, 'index.html'), 'utf8');
    assert.ok(html.includes(label));
    assert.ok(html.includes('href="' + request + '"'));
    assert.doesNotMatch(html, /"offers":|etsy\.com\/listing\/4297451235/);
  }
});

test('Buche and Kambala is unavailable, not sold, and links to a model-specific enquiry', () => {
  const product = products.find(p => p.listingId === '1783351692');
  assert.equal(product.availabilityStatus, 'unavailable');
  assert.equal(product.stock, null);
  assert.equal(product.active, false);
  assert.equal(product.soldReason, undefined);
  for (const [prefix, status, form] of [
    ['', 'Aktuell nicht verfügbar', '/schneidebrett-nach-mass/'],
    ['/en', 'Currently unavailable', '/en/custom-cutting-board/']
  ]) {
    const html = fs.readFileSync(path.join(root, prefix + product.productPath, 'index.html'), 'utf8');
    assert.ok(html.includes(status));
    assert.ok(html.includes(form + '?nachfertigung=' + encodeURIComponent(product.id)));
    assert.doesNotMatch(html, /"offers":|https:\/\/www\.etsy\.com\/de\/listing\/1783351692/);
  }
});

test('only the remaining compact-board design is buyable; sold designs can be enquired about', () => {
  const p = products.find(p => p.listingId === '4599650982');
  assert.equal(p.active, true);
  assert.equal(p.stock, 1);
  assert.equal(p.inspirationOnly, false);
  assert.equal(p.priceOrder, 59.99);
  const available = p.variants.filter(v => v.availabilityStatus === 'available');
  assert.deepEqual(available.map(v => v.id), ['oak-plum']);
  available.forEach(v => { assert.equal(v.stock, 1); assert.equal(v.priceOrder, 59.99); });
  const source = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
  const start = source.indexOf('  function purchaseVariant(product) {');
  const end = source.indexOf('  function purchaseVariantSummary(product) {', start);
  let chosen;
  const select = vm.runInNewContext(source.slice(start, end) + '\npurchaseVariant', {
    purchaseSelection: () => ({ woodVariant: chosen })
  });
  assert.equal(select(p).id, 'oak-plum');
  chosen = 'oak-walnut-beech';
  assert.equal(select(p).id, 'oak-plum', 'a sold historical selection must not become the purchase default');
  chosen = 'oak-walnut-beech-2';
  assert.equal(select(p).id, 'oak-plum', 'sold design 2 must not become the purchase selection');
  for (const prefix of ['', '/en']) {
    const html = fs.readFileSync(path.join(root, prefix + p.productPath, 'index.html'), 'utf8');
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
    assert.deepEqual(schema.hasVariant.filter(v => v.offers).map(v => v.sku),
      available.map(v => p.id + '-' + v.id));
    schema.hasVariant.filter(v => v.offers).forEach(v => assert.equal(v.offers.price, 59.99));
    assert.match(html, /variante=oak-walnut-beech-2#(?:anfrage|enquiry)/);
    assert.doesNotMatch(html, /variante=oak-plum#(?:anfrage|enquiry)/);
  }
});


test('sold-board enquiry links preserve detail pages, variants and historical prices without purchase offers', () => {
  const product = products.find(p => p.listingId === '4598989614');
  assert.equal(product.stock, 0);
  assert.equal(product.active, false);
  assert.equal(product.visibility, 'inspiration');
  assert.deepEqual(product.variants.map(v => [v.id,v.availabilityStatus,v.priceOrder]), [
    ['plain','sold',284.99], ['groove','sold',299.99]
  ]);
  const eligible = products.filter(p => p.category === 'board' && !p.canonicalProductId &&
    ['sold','unavailable'].includes(p.availabilityStatus));
  for (const p of eligible) {
    for (const [prefix, route, mark, cta] of [
      ['', '/schneidebrett-nach-mass/', '#anfrage', 'Nachfertigung anfragen'],
      ['/en', '/en/custom-cutting-board/', '#enquiry', 'Request a new build']
    ]) {
      const file = fs.readFileSync(path.join(root,prefix + p.productPath,'index.html'),'utf8');
      assert.ok(file.includes('href="' + route + '?nachfertigung=' + encodeURIComponent(p.id) + mark + '"'), p.id);
      assert.ok(file.includes(cta), p.id);
      assert.doesNotMatch(file, /"offers":|Buy on Etsy|Auf Etsy konfigurieren und kaufen/);
    }
  }
  for (const prefix of ['', '/en']) {
    const file = fs.readFileSync(path.join(root,prefix + product.productPath,'index.html'),'utf8');
    assert.match(file, /nachfertigung=etsy-4598989614&amp;variante=groove/);
    assert.match(file, /nachfertigung=etsy-4598989614&amp;variante=plain/);
  }
  const main = fs.readFileSync(path.join(root,'main.js'),'utf8');
  const from = main.indexOf('function boardRecreationUrl(');
  const to = main.indexOf('document.documentElement.classList',from);
  const url = vm.runInNewContext(main.slice(from,to) + '\nboardRecreationUrl');
  assert.equal(url(product,true,'groove'), '/en/custom-cutting-board/?nachfertigung=etsy-4598989614&variante=groove#enquiry');
  assert.equal(url({ ...product, availabilityStatus:'available' }, false), '');
  const snapshot = require('../data/inventory-public-snapshot.json');
  assert.equal(snapshot.quantities['4598989614'],0);
});

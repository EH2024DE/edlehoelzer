const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const cost = vm.runInNewContext(source.slice(0, source.indexOf('document.documentElement.classList')) + '\nEdleLongTermCost');
const products = require('../products.json').products;
const product = id => products.find(p => p.listingId === id);
const calculate = (p, price, variant = null, en = false) => cost.calculate(p, variant, price, 'EUR', en, true);

test('follows the approved compact rounding and uses decimal cents and never shows positive costs as zero', () => {
  const board = product('1824089235'), scraper = product('4471048251');
  for (const [price, expected] of [[150,'2,1'],[200,'2,7'],[300,'4,1'],[400,'5,5'],[500,'6,8'],[750,'10,3'],[1000,'13,7']])
    assert.equal(calculate(board, price).dailyText, expected+' Cent pro Tag');
  for (const [price, expected] of [[20,'0,5'],[30,'0,8'],[40,'1,1'],[50,'1,4'],[60,'1,6']])
    assert.equal(calculate(scraper, price).dailyText, expected+' Cent pro Tag');
  assert.equal(calculate(board, .01).dailyText, 'Weniger als 0,01 Cent pro Tag');
  assert.equal(calculate(scraper, 26.99, null, true).dailyText, '0.7 cents per day');
  assert.match(calculate(board, 210.99).equation, /Einstiegspreis: 210,99\s€ ÷ \(20 × 365 Tage\) ≈ 2,9 Cent pro Tag/);
});

test('accepts eligible stock and excludes unavailable, quote-only, unmapped and invalid inputs', () => {
  const board = product('1824089235');
  for (const id of ['1824089235','4522496017','4381023266','4471048251','4470469056','4549962555'])
    assert.ok(calculate(product(id), product(id).priceOrder), id);
  for (const id of ['1841836619','4484195050','1874454440','1881802291','1838851839','4440690649','4598989614','1803930088'])
    assert.equal(calculate(product(id), product(id).priceOrder), null, id);
  for (const invalid of [null, undefined, '40', NaN, 0, -4, Infinity]) assert.equal(calculate(board, invalid), null);
  assert.equal(calculate({...board, priceLabel: 'Preis auf Anfrage'}, 210.99), null);
  assert.equal(calculate({...board, stock: 0}, 210.99), null);
  assert.equal(calculate({...board, woodCut: 'other'}, 210.99), null);
  assert.equal(cost.calculate(board, null, 210.99, 'USD', true, true), null);
});

test('uses the selected available variant and configuration total; suppresses other variants', () => {
  const board = product('4417507555');
  const [beech, tropical, oak] = board.variants;
  assert.equal(calculate(board, beech.priceOrder, beech).dailyText, '3,5 Cent pro Tag');
  assert.equal(calculate(board, tropical.priceOrder, tropical).dailyText, '3,8 Cent pro Tag');
  assert.equal(calculate(board, tropical.priceOrder + 15, tropical).dailyText, '4,0 Cent pro Tag');
  assert.equal(calculate(board, oak.priceOrder, oak), null);
  assert.equal(calculate(board, beech.priceOrder, {...beech, stock: 0}), null);
  assert.equal(calculate(board, board.priceOrder), null);
  const larch = product('1818046728');
  assert.equal(larch.variants.length,7);
  for (const piece of larch.variants) {
    assert.equal(calculate(larch,piece.priceOrder,piece).dailyText,piece.priceOrder === 119.7 ? '1,6 Cent pro Tag' : '1,7 Cent pro Tag');
    assert.equal(calculate(larch,piece.priceOrder,{...piece,stock:0}),null);
  }
  const small = product('4599650982'), sold = small.variants.find(v => v.availabilityStatus === 'sold');
  assert.equal(calculate(small, sold.priceOrder, sold), null);
});

test('renders a localized native dialog, never a second offer', () => {
  const html = cost.render(calculate(product('1824089235'), 210.99), false);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /<dialog[^>]+aria-labelledby="product-cost-title"/);
  assert.match(html, /keine Haltbarkeitsgarantie/);
  assert.match(html, /Keine Ratenzahlung/);
  assert.doesNotMatch(html, /schema\.org|itemprop|checkout|https?:/);
  assert.equal(cost.render(null, false), '');
});

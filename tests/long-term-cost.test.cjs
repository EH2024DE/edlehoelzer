const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');

test('product price is the only price perspective in static and dynamic detail rendering', () => {
  const source = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
  const staticRenderer = fs.readFileSync(path.join(root, 'scripts/product-audit-refinement.mjs'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'assets/css/design-system.css'), 'utf8');
  for (const text of [source, staticRenderer, css]) {
    assert.doesNotMatch(text, /EdleLongTermCost|purchaseLongTermCost|data-long-term-cost|productCostDialog|data-product-cost-open|Cent pro Tag|cents per day/);
  }
  assert.match(source, /<strong data-purchase-price>/);
  assert.match(source, /element.textContent = purchasePriceText\(product\)/);
});

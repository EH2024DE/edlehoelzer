const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.PRODUCT_URL || 'http://127.0.0.1:8168';
const product = {
  id: 'etsy-4598989614', listingId: '4598989614', category: 'board', availabilityStatus: 'sold',
  productPath: '/produkte/erbstueck-stirnholzbrett-eiche/', displayName: 'Archivbrett Eiche',
  displayNameEn: 'Archived oak board', material: 'Eiche', materialEn: 'Oak', sizeLabel: '41,5 × 39,8 cm',
  variants: [{ id: 'plain', name: 'Ohne Saftrille', nameEn: 'Without juice groove' },
    { id: 'groove', name: 'Mit Saftrille', nameEn: 'With juice groove' }]
};
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
    const errors = [];
    let payload;
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/products.json', route => route.fulfill({ json: { products: [product,
      { ...product, id: 'available', availabilityStatus: 'available' }] } }));
    await page.route('https://formspree.io/**', async route => {
      payload = route.request().postData();
      await route.fulfill({ json: { ok: true }, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    for (const [pathname, hash, language] of [['/schneidebrett-nach-mass/', '#anfrage', 'de'], ['/en/custom-cutting-board/', '#enquiry', 'en']]) {
      await page.goto(base + pathname + '?nachfertigung=etsy-4598989614&variante=groove' + hash);
      const opts = page.locator('[data-remake-options]');
      await opts.waitFor();
      const consent = page.locator('[data-consent-necessary]').first();
      if (await consent.isVisible()) await consent.click();
      const input = s => page.locator('[data-board-inquiry] [name="' + s + '"]');
      const reference = await input('reference').inputValue();
      assert.match(reference, /4598989614/);
      assert.ok(reference.includes('https://edlehoelzer.de' + (language === 'en' ? '/en' : '') + product.productPath));
      assert.equal(await input('remake_variant').inputValue(), language === 'en' ? 'With juice groove' : 'Mit Saftrille');
      assert.equal(await input('remake_groove').inputValue(), 'yes');
      assert.ok(await input('remake_reservoir').isVisible());
      await input('remake_reservoir').selectOption('front-right');
      await input('remake_groove').selectOption('no');
      assert.ok(await input('remake_reservoir').isDisabled());
      assert.equal(await input('remake_reservoir').inputValue(), '');
      await input('remake_groove').selectOption('yes');
      await input('remake_reservoir').selectOption('front-left');
      await input('remake_engraving').selectOption('yes');
      await input('remake_engraving_text').fill('Test');
      await input('remake_feet').selectOption('yes');
      assert.equal(await input('remake_quantity').inputValue(), '1');
      await input('remake_quantity').fill('0');
      assert.equal(await input('remake_quantity').evaluate(el => el.checkValidity()), false);
      await input('remake_quantity').fill('2');
      await input('remake_shipping_area').fill('Germany, 35460');
      assert.equal(await input('remake_rush').evaluate(el => el.required), false);
      await input('remake_lead_time').selectOption('under-3-weeks');
      assert.equal(await input('remake_rush').evaluate(el => el.checkValidity()), false);
      assert.ok(await page.locator('[data-remake-priority-note]').isVisible());
      await input('remake_lead_time').selectOption('3-4-weeks');
      assert.equal(await input('remake_rush').evaluate(el => el.checkValidity()), true);
      const early = await page.evaluate(() => {
        const d = new Date(); d.setDate(d.getDate() + 10);
        return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
      });
      await input('remake_deadline').fill(early);
      assert.equal(await input('remake_rush').evaluate(el => el.checkValidity()), false);
      await input('remake_lead_time').selectOption('under-3-weeks');
      await input('remake_rush').check();
      assert.equal(await input('remake_rush').evaluate(el => el.checkValidity()), true);
      await input('remake_notes').fill('Test notes');
      await input('email').fill('fixture@example.test');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.locator('[data-board-inquiry] [type=submit]').click();
      await page.waitForFunction(() => /Danke|Thank you/.test(document.querySelector('[data-board-inquiry] [role=status]').textContent));
      for (const [key, value] of Object.entries({ reference: '4598989614', remake_match: 'same',
        remake_groove: 'yes', remake_reservoir:'front-left', remake_engraving_text:'Test',
        remake_feet:'yes', remake_quantity:'2', remake_shipping_area:'Germany, 35460', remake_deadline:early, remake_lead_time:'under-3-weeks',
        remake_rush:'check-priority', remake_notes:'Test notes' })) {
        const field = payload.match(new RegExp('name="' + key + '"[\\r\\n]+([^\\r\\n]*)'))?.[1];
        assert.ok(field?.includes(value), key + ': ' + field);
      }
      await page.goto(base + pathname + '?nachfertigung=etsy-4598989614&variante=unknown' + hash);
      await opts.waitFor();
      assert.equal(await input('remake_variant').inputValue(), '');
      assert.equal(await input('remake_groove').inputValue(), '');
      assert.ok(await input('remake_reservoir').isDisabled());
      const legacyLink = page.locator('[data-inquiry-example]').first();
      await legacyLink.click();
      assert.equal(await opts.count(), 0);
      assert.equal(await input('reference').inputValue(), await legacyLink.getAttribute('data-inquiry-example'));
      await page.goto(base + pathname + '?nachfertigung=available' + hash);
      await page.locator('[data-reference-note]').filter({hasText: /konnte nicht geladen|could not be loaded/}).waitFor();
      assert.equal(await opts.count(), 0);
      await page.goto(base + pathname + hash);
      assert.equal(await opts.count(), 0);
      assert.equal(await input('reference').inputValue(), '');
    }
    assert.deepEqual(errors, []);
    console.log('Both locales: reference, variant, conditional fields, Formspree payload, unknown and ordinary flow verified.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

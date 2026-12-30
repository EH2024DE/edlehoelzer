const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.PRODUCT_URL || 'http://127.0.0.1:8184';

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const [prefix, width, height] of [['', 390, 844], ['/en', 1440, 900]]) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 600, isMobile: width < 600 });
      await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', err => pageErrors.push(err.message));
      const url = origin + prefix + '/produkte/eiche-stirnholzbrett-xxl/';
      const initial = await (await page.request.get(url)).text();
      assert.ok(initial.includes('"price":210.99'), 'primary structured price unchanged');
      assert.doesNotMatch(initial, /data-long-term-cost|productCostDialog|data-product-cost-open/);
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.locator('[data-purchase-price]').waitFor();
      assert.match(await page.locator('[data-purchase-price]').innerText(), /210[,.]99/);
      assert.equal(await page.locator('[data-long-term-cost]').count(), 0);
      assert.deepEqual(pageErrors, []);
      await context.close();
    }

    const page = await browser.newPage();
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    await page.goto(origin + '/produkte/stirnholz-schneidebrett-mit-griffen/');
    const choice = page.locator('[data-consent-necessary]').first();
    if (await choice.isVisible()) await choice.click();
    const variant = page.locator('[data-purchase-variant]');
    await variant.waitFor();
    assert.equal(await page.locator('[data-long-term-cost]').count(), 0);
    await variant.selectOption('tropical');
    assert.match(await page.locator('[data-purchase-price]').innerText(), /274,99/);
    assert.equal(await page.locator('[data-long-term-cost]').count(), 0);
    await page.locator('[data-purchase-option="juiceGroove"]').check();
    assert.match(await page.locator('[data-purchase-price]').innerText(), /289,99/);
    assert.equal(await page.locator('[data-long-term-cost]').count(), 0);
    await variant.selectOption('oak');
    assert.equal(await page.locator('[data-long-term-cost]').count(), 0, 'made-to-order variant is not current stock');
    await variant.selectOption('beech');
    assert.equal(await page.locator('[data-long-term-cost]').count(), 0);
    for (const product of ['schneidebretthalter-holz','erbstueck-stirnholzbrett-eiche']) {
      await page.goto(origin + '/produkte/' + product + '/');
      await page.locator('[data-product-package]').waitFor();
      assert.equal(await page.locator('[data-long-term-cost]').count(), 0, product);
    }
    for (const prefix of ['', '/en']) {
      await page.goto(origin + prefix + '/produkte/laerche-stirnholzbrett/');
      await page.locator('[data-purchase-price]').waitFor();
      assert.equal(await page.locator('[data-purchase-variant]').count(),0);
      assert.match(await page.locator('[data-purchase-price]').innerText(),/119[,.]70/);
      assert.equal(await page.locator('[data-long-term-cost]').count(), 0);
      const overview=page.locator('[data-etsy-stock-overview]');
      assert.match(await overview.innerText(),/7 (?:Bretter auf Lager|boards in stock)/);
      await overview.locator('summary').click();
      assert.equal(await overview.locator('li:visible').count(),7);
      const thumbUrls=await page.locator('[data-preview-media][data-preview-type="image"]').evaluateAll(els=>els.map(el=>el.getAttribute('data-preview-src')));
      assert.deepEqual(thumbUrls.slice(-7).map(url=>url.match(/\/(\d+)\/il_/)[1]),['9036929930','9084750107','9036929912','9036929886','9036929862','9036929826','9084749863']);
      assert.match(await page.locator('img[data-preview-main]').first().getAttribute('src'),/7993195989/);
      const stockPhotos = page.locator('[data-preview-media][data-stock-caption]');
      const caption = page.locator('[data-stock-photo-caption]');
      const list = overview.locator('li');
      assert.equal(await stockPhotos.count(), 7);
      assert.equal(await caption.innerText(), '');
      for (let index = 0; index < 7; index++) {
        const thumb = stockPhotos.nth(index);
        const facts = await list.nth(index).locator('span').allTextContents();
        assert.equal(await thumb.getAttribute('aria-label'), facts.join(' · '));
        assert.equal(await thumb.locator('.productPreview__stockNumber').innerText(), String(index + 1));
        await thumb.click();
        assert.equal(await caption.innerText(), facts.join(' · '));
        assert.equal(await page.locator('img[data-preview-main]').first().getAttribute('src'), await thumb.getAttribute('data-preview-src'));
        assert.equal(await list.nth(index).locator('span').evaluateAll(nodes => new Set(nodes.map(n => Math.round(n.getBoundingClientRect().top))).size), 1);
      }
      await page.locator('[data-preview-media]').first().click();
      assert.equal(await caption.innerText(), '');
      assert.match(await page.getByRole('link',{name:/Exemplar auf Etsy auswählen|Choose your board on Etsy/}).getAttribute('href'),/1818046728/);
    }
    console.log('Price-only DE mobile and EN desktop, variant and option updates passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

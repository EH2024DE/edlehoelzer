const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.PRODUCT_URL || 'http://127.0.0.1:8184';

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const [prefix, width, height, expectedDaily, expectedPeriod] of [
      ['', 390, 844, '2,9 Cent pro Tag', /angenommenen 20 Jahren/],
      ['/en', 1440, 900, '2.9 cents per day', /assuming 20 years/]
    ]) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 600, isMobile: width < 600 });
      await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', err => pageErrors.push(err.message));
      const url = origin + prefix + '/produkte/eiche-stirnholzbrett-xxl/';
      const initial = await (await page.request.get(url)).text();
      assert.ok(initial.includes(expectedDaily), 'eligible single-price detail renders on first paint');
      assert.ok(initial.includes('"price":210.99'), 'primary structured price unchanged');
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.locator('[data-purchase-price]').waitFor();
      const choice = page.locator('[data-consent-necessary]').first();
      if (await choice.isVisible()) await choice.click();
      const trigger = page.locator('[data-product-cost-open]');
      const dialog = page.locator('.productCostDialog');
      const price = page.locator('[data-purchase-price]');
      assert.equal(await trigger.count(), 1);
      assert.match(await trigger.innerText(), new RegExp(expectedDaily.replace('.', '\\.')));
      assert.match(await price.innerText(), /210[,.]99/);
      await trigger.scrollIntoViewIfNeeded();
      const position = () => price.evaluate(node => ({ x: node.getBoundingClientRect().x, y: node.getBoundingClientRect().y, scroll: window.scrollY }));
      const before = await position();
      if (width < 600) await trigger.tap();
      else await trigger.press('Enter');
      await dialog.waitFor({ state: 'visible' });
      assert.match(await dialog.innerText(), expectedPeriod);
      assert.deepEqual(await position(), before, 'opening does not move the price or document scroll');
      assert.equal(await page.locator('[data-product-cost-close]').evaluate(el => el === document.activeElement), true);
      if (width < 600) await page.locator('[data-product-cost-close]').tap();
      else await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
      await trigger.click();
      await dialog.waitFor({ state: 'visible' });
      const bounds = await dialog.boundingBox();
      await page.mouse.click(5, bounds.y > 10 ? 5 : height - 5);
      await dialog.waitFor({ state: 'hidden' });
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
    assert.match(await page.locator('[data-product-cost-line]').innerText(), /3,5 Cent pro Tag/);
    await variant.selectOption('tropical');
    assert.match(await page.locator('[data-purchase-price]').innerText(), /274,99/);
    assert.match(await page.locator('[data-product-cost-line]').innerText(), /3,8 Cent pro Tag/);
    await page.locator('[data-purchase-option="juiceGroove"]').check();
    assert.match(await page.locator('[data-purchase-price]').innerText(), /289,99/);
    assert.match(await page.locator('[data-product-cost-line]').innerText(), /4,0 Cent pro Tag/);
    await variant.selectOption('oak');
    assert.equal(await page.locator('[data-long-term-cost]').count(), 0, 'made-to-order variant is not current stock');
    await variant.selectOption('beech');
    assert.match(await page.locator('[data-product-cost-line]').innerText(), /3,7 Cent pro Tag/);
    for (const product of ['schneidebretthalter-holz','erbstueck-stirnholzbrett-eiche']) {
      await page.goto(origin + '/produkte/' + product + '/');
      await page.locator('[data-product-package]').waitFor();
      assert.equal(await page.locator('[data-long-term-cost]').count(), 0, product);
    }
    for (const prefix of ['', '/en']) {
      await page.goto(origin + prefix + '/produkte/laerche-stirnholzbrett/');
      const options = page.locator('[data-purchase-variant]');
      await options.waitFor();
      assert.equal(await options.locator('option:not(:disabled)').count(),7);
      assert.match(await page.locator('[data-purchase-price]').innerText(),/119[,.]70/);
      assert.match(await page.locator('[data-purchase-variant-summary]').innerText(),/134[,.]70/);
      await options.selectOption('stock-7565192194');
      assert.match(await page.locator('[data-purchase-price]').innerText(),/125[,.]70/);
      assert.match(await page.locator('[data-product-cost-line]').innerText(),/1[,.]7/);
      assert.match(await page.locator('[data-purchase-variant-summary]').innerText(),/139[,.]70/);
      assert.match(await page.locator('img[data-preview-main]').first().getAttribute('src'),/9036929930/);
    }
    console.log('Daily-cost DE mobile and EN desktop, no jump, keyboard/touch, focus, backdrop, variant and option updates passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

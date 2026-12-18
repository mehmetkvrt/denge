const { chromium } = require('playwright'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
let simulateRelease = false;
const server = require('node:http').createServer((req, res) => {
  const path = req.url === '/' ? 'index.html' : req.url.slice(1);
  if (!/^(src\/)?[\w.-]+$/.test(path) || !fs.existsSync(path) || !fs.statSync(path).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader(
    'Content-Type',
    {
      js: 'application/javascript',
      css: 'text/css',
      html: 'text/html',
      png: 'image/png',
      webmanifest: 'application/manifest+json',
      svg: 'image/svg+xml',
    }[path.split('.').pop()] || 'text/plain',
  );
  if (simulateRelease && path === 'version.js') return res.end("const VERSION = 'test-release';");
  res.end(fs.readFileSync(path));
});
server.listen(0, '127.0.0.1', async () => {
  let browser;
  try {
    browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e);
      console.log(e);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text());
    });
    page.setDefaultTimeout(4000);
    const url = 'http://127.0.0.1:' + server.address().port;
    const click = (s) => page.locator(s).first().click();
    await page.goto(url);
    await page.waitForFunction(() => ready && !blocked);
    await page.waitForTimeout(250);
    console.log(
      await page
        .locator('body')
        .innerText()
        .then((s) => s.slice(0, 350)),
    );
    for (const name of ['activities', 'store', 'todo', 'stats', 'home']) {
      await click('[data-tab="' + name + '"]');
      await page.waitForTimeout(350);
      assert.equal(await page.locator('.page.active').getAttribute('data-page'), name);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      if (['home', 'activities'].includes(name))
        await page.screenshot({
          path: require('path').join(require('os').tmpdir(), 'rise-' + name + '.png'),
        });
    }
    await click('[data-tab="todo"]');
    await click('#todoList [data-todo-done]');
    assert.equal(await page.evaluate(() => balanceNow()), 25);
    await click('[data-tab="activities"]');
    await click('[data-record="journal"]');
    await click('#commitRecord');
    assert.equal(await page.evaluate(() => balanceNow()), 25);
    await page.keyboard.press('Escape');
    await click('[data-record="book"]');
    await page.fill('#recordQty', '1.20');
    await click('#commitRecord');
    assert.equal(await page.evaluate(() => balanceNow()), 185);
    await page.waitForTimeout(500);
    await page.evaluate(() => localStorage.setItem(DB_KEY, '{'));
    await page.reload();
    await page.waitForFunction(() => ready && !blocked);
    assert.equal(await page.evaluate(() => balanceNow()), 185);
    await click('[data-goto="history"]');
    await click('#allFeed [data-log-edit]');
    await page.fill('#logEditQuantity', '10');
    await click('#saveLogEdit');
    assert.equal(await page.evaluate(() => balanceNow()), 45);
    await click('#settingsBtn');
    await page.selectOption('#debtMode', 'strict');
    await page.check('#dark');
    await click('#prefs button');
    await click('[data-tab="store"]');
    await click('[data-record="game"]');
    await page.fill('#recordQty', '10');
    await click('#commitRecord');
    assert.equal(await page.evaluate(() => balanceNow()), 45);
    await page.keyboard.press('Escape');
    await click('[data-tab="home"]');
    await page.waitForTimeout(550);
    await page.reload();
    await page.waitForFunction(() => ready && !blocked);
    assert.equal(await page.evaluate(() => balanceNow()), 45);
    await page.screenshot({ path: require('path').join(require('os').tmpdir(), 'rise-dark.png') });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await click('#settingsBtn');
    simulateRelease = true;
    await click('#checkUpdates');
    await page.waitForSelector('#updateNotice:not([hidden])', { timeout: 12000 });
    await Promise.all([page.waitForEvent('load'), click('#reloadApp')]);
    await page.waitForFunction(() => ready && !blocked && APP_VERSION === 'test-release');
    assert.equal(await page.evaluate(() => balanceNow()), 45);
    assert.equal(await page.isVisible('#updateNotice'), false);
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => ready && !blocked);
    assert.equal(await page.evaluate(() => balanceNow()), 45);
    await context.setOffline(false);
    await click('[data-tab="activities"]');
    await click('#addActivityBtn');
    await page.fill('#activityName', 'Deneme');
    await page.fill('#activityPrice', '3');
    await page.check('#activityFavorite');
    await click('#saveActivity');
    assert.equal(await page.evaluate(() => state.activities.length), 5);
    await click('[data-tab="home"]');
    assert.equal(await page.locator('#page-home .digest, #dailySummary').count(), 0);
    await page.evaluate(() => warning('Yerel kopya yüklendi'));
    await click('#saveStatus .dismiss-warning');
    assert.equal(await page.locator('#saveStatus').isVisible(), false);
    await click('[data-tab="todo"]');
    await click('#dayReview summary');
    await click('[data-avoid]');
    await click('#closeDay');
    await click('[data-tab="home"]');
    await page.waitForTimeout(550);
    const second = await context.newPage();
    await second.goto(url);
    await second.waitForFunction(() => ready && !blocked);
    assert.equal(await second.evaluate(() => state.activities.length), 5);
    await page.evaluate(() => {
      selectedActivity = state.activities[0];
      commit(5);
    });
    await second.waitForFunction(() => blocked);
    await second.close();
    await page.waitForTimeout(600);
    await page.evaluate(async () => {
      localStorage.removeItem(DB_KEY);
      const tx = db.transaction('state', 'readwrite');
      tx.objectStore('state').put({ hash: 0, json: 'bad' }, 'meta');
      await new Promise((resolve) => (tx.oncomplete = resolve));
    });
    await page.reload();
    await page.waitForFunction(() => ready && !blocked);
    assert.equal(await page.evaluate(() => balanceNow()), 45);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: require('path').join(require('os').tmpdir(), 'rise-wide.png') });
    await page.evaluate(() => {
      state.priceMode = 'confirm';
      for (const a of state.activities) a.createdAt = Date.now() - 10 * 86400000;
      state.activities[0].price = 2;
      state.activityReviews = {};
      selectedActivity = state.activities[0];
      commit(1);
      reviewPrices(true);
    });
    await page.waitForSelector('[data-proposal]');
    await page.uncheck('[data-proposal="0"]');
    await click('#acceptPriceChanges');
    assert.equal(await page.evaluate(() => state.activities[0].price), 2);
    const legacy = await browser.newContext({ serviceWorkers: 'block' });
    const old = await legacy.newPage();
    await old.addInitScript(() =>
      localStorage.setItem(
        'denge-economy-v1',
        JSON.stringify({
          activities: [],
          logs: [
            {
              category: 'good',
              type: 'minute',
              name: 'Eski',
              activityId: 'old',
              timestamp: 1700000000000,
              amount: '12',
              quantity: '6',
            },
          ],
        }),
      ),
    );
    await old.goto(url);
    await old.waitForFunction(() => ready && !blocked);
    assert.equal(await old.evaluate(() => balanceNow()), 12);
    await legacy.close();
    assert.equal(errors.length, 0);
    console.log('browser smoke passed');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});

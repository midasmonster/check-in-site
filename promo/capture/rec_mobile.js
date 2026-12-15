const R = require('./recorder');
(async () => {
  const { browser, page } = await R.setup({ mobile:true });
  await page.goto('https://shotbymason.com/christmas', { waitUntil:'networkidle' });
  await page.mouse.move(195, 500);
  await page.waitForTimeout(800);
  await R.record(page, 'clips/mobile_christmas.mp4', async (mark) => {
    mark('top'); await page.waitForTimeout(2500);
    for (const d of ['21','22','23','24','25']) {
      await R.wheelTo(page, page.getByText(`DOOR ${d} · ${d} DECEMBER`).first(), 0.22);
      mark('door'+d); await page.waitForTimeout(700);
    }
    await R.wheelTo(page, page.getByText('HOW TO ENTER').first(), 0.14);
    mark('howto'); await page.waitForTimeout(1500);
    await R.wheelTo(page, page.getByText('Create your account').first(), 0.45);
    mark('howto_cards'); await page.waitForTimeout(2200);
    mark('howto_end');
  });
  // Separate clip: tap ENTER FOR FREE from the hero and fill the real sign-up form (never submitted).
  await page.mouse.wheel(0,-20000); await page.waitForTimeout(1500);
  const main = page.locator('main').getByText(/ENTER FOR FREE/i).first();
  await R.wheelTo(page, main, 0.62); await page.waitForTimeout(600);
  await R.record(page, 'clips/mobile_signup.mp4', async (mark) => {
    mark('hero'); await page.waitForTimeout(1200);
    mark('tap_enter'); await R.tap(page, main);
    await page.waitForURL(/auth/, { waitUntil:'commit', timeout: 15000 });
    await page.waitForTimeout(2600);
    mark('signup_page');
    const email = page.locator('#auth-email');
    await R.wheelTo(page, email, 0.45); await page.waitForTimeout(300);
    await R.tap(page, email); await page.waitForTimeout(350);
    mark('type_email'); await R.humanType(page, 'yourname@example.com', 75);
    await page.waitForTimeout(400);
    const terms = page.locator('main input[type=checkbox]').first();
    mark('tap_terms'); await R.tap(page, terms); await page.waitForTimeout(600);
    const pw = page.locator('main input[type=password]').nth(0);
    await R.wheelTo(page, pw, 0.4); await R.tap(page, pw); await page.waitForTimeout(250);
    mark('type_pw'); await R.humanType(page, 'Frosty-Tinsel-Sleigh-2026', 55);
    await page.waitForTimeout(900);
    const pw2 = page.locator('main input[type=password]').nth(1);
    await R.wheelTo(page, pw2, 0.45); await R.tap(page, pw2); await page.waitForTimeout(250);
    mark('type_pw2'); await R.humanType(page, 'Frosty-Tinsel-Sleigh-2026', 45);
    await page.waitForTimeout(600);
    const create = page.getByRole('button',{name:'Create account'});
    await R.wheelTo(page, create, 0.55);
    mark('create_btn'); await page.waitForTimeout(1800);
    mark('end');
  });
  await browser.close();
})();

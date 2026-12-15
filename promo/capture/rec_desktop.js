const R = require('./recorder');
(async () => {
  const { browser, page } = await R.setup({ mobile:false });
  await page.goto('https://shotbymason.com/', { waitUntil:'networkidle' });
  await page.mouse.move(1150,650); R.setCur(1150,650);
  await page.waitForTimeout(1200);
  const enter = page.locator('a[href="/christmas"]').last();
  const yEnter = await enter.evaluate(el=>el.getBoundingClientRect().top+scrollY);
  console.log('enter btn y', yEnter);
  await R.record(page, 'clips/desktop_home_to_christmas.mp4', async (mark) => {
    mark('home');
    await page.waitForTimeout(2200);
    await R.moveTo(page, 700, 470, 900);
    await page.waitForTimeout(300);
    mark('scroll_home');
    await R.wheelTo(page, enter, 0.55);
    await page.waitForTimeout(400);
    await R.wheelTo(page, enter, 0.55);
    await page.waitForTimeout(400);
    await R.moveToEl(page, enter, 900);
    mark('hover_enter');
    await page.waitForTimeout(450);
    mark('click_enter');
    await R.click(page);
    await page.waitForURL(/christmas/, { timeout: 8000, waitUntil:'commit' });
    await page.waitForLoadState('networkidle');
    mark('christmas_loaded');
    await page.waitForTimeout(2600);
    await R.moveTo(page, 720, 560, 900);
    await page.waitForTimeout(800);
    mark('scroll_doors');
    const doors = page.getByText('ONE DOOR A DAY').first();
    await R.wheelTo(page, doors, 0.14);
    await page.waitForTimeout(700);
    mark('doors');
    for (const d of ['21','22','23','24','25']) {
      const card = page.getByText(`DOOR ${d} · ${d} DECEMBER`).first();
      if (await card.count()) { await R.moveToEl(page, card, 550); await page.waitForTimeout(350); }
    }
    mark('doors_end');
    await page.waitForTimeout(900);
  });
  await browser.close();
})();

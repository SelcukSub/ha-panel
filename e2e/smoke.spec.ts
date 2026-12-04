import { test, expect } from '@playwright/test';

const ROUTES = [
  ['home', ''],
  ['room-living', '#/room/living'],
  ['lights', '#/lights'],
  ['climate', '#/climate'],
  ['security', '#/security'],
  ['devices', '#/devices'],
  ['cameras', '#/cameras'],
  ['system', '#/system'],
  ['energy', '#/energy'],
  ['rooms', '#/rooms'],
] as const;

for (const [name, hash] of ROUTES) {
  test(`renders ${name} at 1280x800 without overflow`, async ({ page }) => {
    await page.goto(`/fixture.html${hash}`);
    await expect(page.getByTestId('app-shell')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > 1280 || document.documentElement.scrollHeight > 800,
    );
    expect(overflow).toBe(false);
    await page.screenshot({ path: `e2e/screenshots/${name}.png` });
  });
}

for (const [name, hash] of ROUTES) {
  test(`touch targets on ${name} are at least 44px`, async ({ page }) => {
    await page.goto(`/fixture.html${hash}`);
    await expect(page.getByTestId('app-shell')).toBeVisible();
    const small = await page.locator('button, a[href]').evaluateAll((els) =>
      els.map((e) => ({ label: e.getAttribute('aria-label') ?? e.textContent?.trim(), h: e.getBoundingClientRect().height }))
        .filter((x) => x.h > 0 && x.h < 44));
    expect(small).toEqual([]);
  });
}

test('pressing a round button darkens it in place without scaling', async ({ page }) => {
  await page.goto('/fixture.html');
  const btn = page.getByRole('button', { name: / lights$/ }).first();
  const box = (await btn.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const style = await btn.evaluate((el) => ({ transform: getComputedStyle(el).transform, shadow: getComputedStyle(el).boxShadow }));
  await page.mouse.move(0, 0);
  await page.mouse.up();
  expect(style.transform).toBe('none');
  expect(style.shadow).toContain('inset');
});

test('utility text colours win over base button styles', async ({ page }) => {
  await page.goto('/fixture.html#/devices');
  const color = await page.getByRole('button', { name: 'Clean the whole home' }).evaluate((el) => getComputedStyle(el).color);
  expect(color).toBe('rgb(42, 31, 18)');
});

test('a missing bundle triggers one cache-busting reload, not a loop', async ({ page }) => {
  let hits = 0;
  await page.route('**/src/dev/fixtureMain.tsx*', (route) => { hits++; return route.abort(); });
  await page.goto('/fixture.html#/lights');
  await page.waitForURL(/\?v=\d+#\/lights$/);
  await page.waitForTimeout(1500);
  expect(hits).toBe(2);
});

test('room names sit on one line and on the same baseline in every card row', async ({ page }) => {
  await page.goto('/fixture.html');
  const boxes = await page.locator('article a[href^="#/room/"]').evaluateAll((els) =>
    els.map((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), height: Math.round(r.height) }; }));
  expect(boxes.length).toBeGreaterThanOrEqual(6);
  for (let i = 0; i < boxes.length; i += 3) {
    expect(new Set(boxes.slice(i, i + 3).map((b) => b.top)).size).toBe(1);
  }
  for (const b of boxes) expect(b.height).toBeLessThanOrEqual(44);
});

test('screensaver appears after 3 idle minutes and a tap returns to the same screen', async ({ page }) => {
  await page.clock.install();
  await page.goto('/fixture.html#/lights');
  await expect(page.getByTestId('app-shell')).toBeVisible();
  await page.clock.fastForward('03:01');
  const saver = page.getByRole('dialog', { name: 'Screensaver' });
  await expect(saver).toBeVisible();
  await page.screenshot({ path: 'e2e/screenshots/screensaver.png' });
  await saver.click();
  await expect(saver).toBeHidden();
  await expect(page).toHaveURL(/#\/lights$/);
});

test('switching screens does not animate opacity (WebView paints it white)', async ({ page }) => {
  await page.goto('/fixture.html');
  await page.getByRole('link', { name: 'Lights' }).click();
  const opacities = await page.locator('[data-testid="app-shell"] *').evaluateAll((els) =>
    els.map((e) => getComputedStyle(e).opacity).filter((o) => o !== '1' && o !== '0.4' && o !== '0.55'));
  expect(opacities).toEqual([]);
});

test('long-pressing a room card opens quick controls', async ({ page }) => {
  await page.goto('/fixture.html');
  const card = page.getByRole('article', { name: 'Living room' });
  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 120);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.up();
  const sheet = page.getByRole('dialog', { name: 'Living room' });
  await expect(sheet).toBeVisible();
  await expect(page).not.toHaveURL(/room/);
  const sb = (await sheet.boundingBox())!;
  // Centred on screen, not docked to the bottom.
  expect(Math.abs(sb.y + sb.height / 2 - 400)).toBeLessThan(8);
  await page.screenshot({ path: 'e2e/screenshots/quick-sheet.png' });
});

test('no room name is cut off', async ({ page }) => {
  await page.goto('/fixture.html');
  const clipped = await page.locator('article a[href^="#/room/"] span').evaluateAll((els) =>
    els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  expect(clipped).toEqual([]);
});

test('shopping list opens from home without crowding the left column', async ({ page }) => {
  await page.goto('/fixture.html');
  const tile = page.getByRole('button', { name: /Shopping list/ });
  const energy = page.getByText('Power now');
  const [t, en] = [await tile.boundingBox(), await energy.boundingBox()];
  expect(t!.y + t!.height).toBeLessThanOrEqual(en!.y);
  await tile.click();
  const sheet = page.getByRole('dialog', { name: 'Shopping list' });
  await expect(sheet.getByRole('listitem')).toHaveCount(4);
  const small = await sheet.locator('button, input').evaluateAll((els) =>
    els.map((e) => e.getBoundingClientRect().height).filter((h) => h > 0 && h < 44));
  expect(small).toEqual([]);
  await page.screenshot({ path: 'e2e/screenshots/shopping.png' });
});

test('plug timer choices fit in the plug row', async ({ page }) => {
  await page.goto('/fixture.html#/devices');
  const timer = page.getByRole('button', { name: /timer$/ }).first();
  await timer.click();
  for (const label of ['30 min', '1 h', '2 h']) {
    const b = await page.getByRole('button', { name: label }).boundingBox();
    expect(b!.height).toBeGreaterThanOrEqual(44);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > 1280);
  expect(overflow).toBe(false);
  await page.screenshot({ path: 'e2e/screenshots/plug-timer.png' });
});

test('weather chip opens the forecast sheet inside the screen', async ({ page }) => {
  await page.goto('/fixture.html');
  await page.getByRole('navigation', { name: 'Home status' }).getByRole('button').first().click();
  const sheet = page.getByRole('dialog', { name: 'Weather' });
  await expect(sheet.getByRole('listitem').first()).toBeVisible();
  const box = await sheet.boundingBox();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(800);
  await page.screenshot({ path: 'e2e/screenshots/weather.png' });
});

test('tapping a climate trend shows the value at that hour', async ({ page }) => {
  await page.goto('/fixture.html#/climate');
  await page.getByRole('tab', { name: 'Last 24 hours' }).click();
  const chart = page.getByRole('img', { name: /^Temperature, Last 24 hours/ });
  await expect(chart).toBeVisible();
  const readout = page.getByTestId('trend-readout').first();
  await expect(readout).toContainText('low');
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(readout).toHaveText(/^\d{2}:\d{2} · \d+\.\d°$/);
  await page.mouse.up();
});

for (const tab of ['Remote', 'Radio'] as const) {
  test(`tv ${tab} sheet fits the screen with 44px targets`, async ({ page }) => {
    await page.goto('/fixture.html#/devices');
    await page.getByRole('button', { name: tab, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Living room TV' });
    await expect(dialog).toBeVisible();
    const box = (await dialog.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(800);
    const small = await dialog.locator('button').evaluateAll((els) =>
      els.map((e) => ({ label: e.getAttribute('aria-label') ?? e.textContent?.trim(), h: e.getBoundingClientRect().height }))
        .filter((x) => x.h > 0 && x.h < 44));
    expect(small).toEqual([]);
    // Android WebView paints translucent fixed layers over black; sheets must stay absolute inside the shell.
    const fixed = await page.evaluate(() => [...document.querySelectorAll('*')].filter((el) => getComputedStyle(el).position === 'fixed').length);
    expect(fixed).toBe(0);
    await expect(page.getByTestId('app-shell').getByRole('dialog', { name: 'Living room TV' })).toBeVisible();
    await page.screenshot({ path: `e2e/screenshots/tv-${tab === 'Remote' ? 'remote' : 'radio'}.png` });
  });
}

test('system shows every phone notification row inside its card', async ({ page }) => {
  await page.goto('/fixture.html#/system');
  const section = page.getByRole('region', { name: 'Phone notifications' });
  const card = (await section.boundingBox())!;
  const switches = section.getByRole('switch');
  await expect(switches).toHaveCount(5);
  for (const box of await switches.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom))) {
    expect(box).toBeLessThanOrEqual(card.y + card.height);
  }
  await expect(page.getByRole('region', { name: 'Automations' }).getByText('Panel notification', { exact: false })).toHaveCount(0);
});

for (const room of ['Living room', 'Kitchen', 'Bedroom'] as const) {
  test(`climate tabs of ${room} fit the room card at 1280x800`, async ({ page }) => {
    await page.goto('/fixture.html#/climate');
    await page.getByRole('list', { name: 'Rooms' }).getByRole('button', { name: new RegExp(`^${room}`) }).click();
    const card = page.getByRole('region', { name: room });
    const tabs = card.getByRole('tab');
    const names = await tabs.allTextContents();
    expect(names[0]).toBe('Schedule');
    for (const name of names) {
      await card.getByRole('tab', { name }).click();
      const fit = await card.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const inside = [...el.querySelectorAll('button, [role="img"], p, span')].every((c) => {
          const r = c.getBoundingClientRect();
          return r.width === 0 || (r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5 && r.left >= box.left - 0.5 && r.right <= box.right + 0.5);
        });
        return { inside, scrolls: el.scrollHeight > el.clientHeight + 1, bottom: box.bottom };
      });
      expect(fit, `${room} / ${name}`).toEqual({ inside: true, scrolls: false, bottom: expect.any(Number) });
      expect(fit.bottom).toBeLessThanOrEqual(800);
      await page.screenshot({ path: `e2e/screenshots/climate-${room.replace(/\W/g, '')}-${name.replace(/\W/g, '')}.png` });
    }
  });
}

test('the heating program shows the next switch and offers no auto mode', async ({ page }) => {
  await page.goto('/fixture.html#/climate');
  await page.getByRole('list', { name: 'Rooms' }).getByRole('button', { name: /^Living room/ }).click();
  await expect(page.getByText('Day schedule now · night schedule at 22:00 (18.0°)')).toBeVisible();
  await page.getByRole('tab', { name: 'Radiators' }).click();
  await expect(page.getByRole('radio', { name: 'Auto' })).toHaveCount(0);
  await expect(page.getByText('A manual target holds until the next schedule switch.')).toBeVisible();
});

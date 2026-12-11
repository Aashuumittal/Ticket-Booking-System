import { chromium } from 'playwright';

const OUT = '/home/claude/ticket-booking/docs/screenshots';
const BASE = 'http://127.0.0.1:5173';

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

async function signIn(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: 'load' });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForSelector('h1', { timeout: 15000 });
  await page.waitForTimeout(700);
}

const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR:', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE ERROR:', m.text()));

// --- User flow -----------------------------------------------------------
await signIn(page, 'demo.viewer@example.com', 'demo-password-1');

// Book two tickets for a known event
await page.locator('article', { hasText: 'City Derby Final' }).getByRole('button', { name: /book tickets/i }).click();
await page.waitForTimeout(400);
await page.locator('dialog button[aria-label="One ticket more"]').click();
await page.locator('dialog').getByRole('button', { name: /confirm/i }).click();
await page.waitForTimeout(1200);
console.log('after booking, toast:', await page.locator('[role="status"]').innerText().catch(() => 'none'));

await page.getByRole('link', { name: 'My bookings' }).first().click();
await page.waitForSelector('article', { timeout: 10000 });
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/10-my-bookings-desktop.png` });
console.log('bookings listed:', await page.locator('article h3').allInnerTexts());

// Cancel confirmation dialog
await page.getByRole('button', { name: /cancel booking/i }).first().click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/11-cancel-dialog-desktop.png` });
await page.locator('dialog').getByRole('button', { name: /^cancel booking$/i }).click();
await page.waitForTimeout(1200);
console.log('after cancel, status badges:', await page.locator('article span').filter({ hasText: /confirmed|cancelled/ }).allInnerTexts());
await page.screenshot({ path: `${OUT}/12-bookings-after-cancel-desktop.png` });

// --- Admin flow ----------------------------------------------------------
const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2 });
const admin = await adminCtx.newPage();
admin.on('pageerror', (e) => console.log('ADMIN PAGE ERROR:', e.message));
await signIn(admin, 'admin@example.com', 'admin-password-1');
await admin.getByRole('link', { name: 'Manage' }).first().click();
await admin.waitForSelector('article', { timeout: 10000 });
await admin.waitForTimeout(700);
await admin.screenshot({ path: `${OUT}/13-admin-events-desktop.png` });
console.log('admin sees events:', (await admin.locator('article h2').allInnerTexts()).length);

// New event form
await admin.getByRole('button', { name: /new event/i }).first().click();
await admin.waitForTimeout(500);
await admin.screenshot({ path: `${OUT}/14-admin-new-event-desktop.png` });

// Actually create one
const code = `EVT-UI-${Date.now().toString().slice(-6)}`;
await admin.fill('dialog input[placeholder="EVT-ROCK-01"]', code);
await admin.fill('dialog input[placeholder="Midnight Echo Live"]', 'Jazz in the Park');
await admin.fill('dialog input[placeholder="City Arena"]', 'Botanical Gardens');
await admin.fill('dialog input[placeholder="1499"]', '799');
await admin.fill('dialog input[placeholder="200"]', '150');
await admin.locator('dialog').getByRole('button', { name: /create event/i }).click();
await admin.waitForTimeout(1500);
console.log('created event visible:', await admin.locator('article', { hasText: 'Jazz in the Park' }).count());

// Add seats to it
await admin.locator('article', { hasText: 'Jazz in the Park' }).getByRole('button', { name: /add seats/i }).click();
await admin.waitForTimeout(400);
await admin.locator('dialog').getByRole('button', { name: /add seats/i }).click();
await admin.waitForTimeout(1500);
console.log('seats after add:', await admin.locator('article', { hasText: 'Jazz in the Park' }).locator('dd').nth(1).innerText());

// Try deleting an event that has bookings -> expect a refusal
await admin.locator('article', { hasText: 'City Derby Final' }).getByRole('button', { name: /delete/i }).click();
await admin.waitForTimeout(400);
await admin.locator('dialog').getByRole('button', { name: /delete event/i }).click();
await admin.waitForTimeout(1500);
console.log('delete-with-bookings message:', await admin.locator('[role="alert"]').last().innerText().catch(() => 'none'));
await admin.screenshot({ path: `${OUT}/15-admin-delete-refused-desktop.png` });

// --- Mobile --------------------------------------------------------------
const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const m = await mobileCtx.newPage();
await signIn(m, 'demo.viewer@example.com', 'demo-password-1');
await m.goto(`${BASE}/bookings`, { waitUntil: 'load' });
await m.waitForTimeout(1200);
await m.screenshot({ path: `${OUT}/16-my-bookings-mobile.png` });

const mAdminCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const mAdmin = await mAdminCtx.newPage();
await signIn(mAdmin, 'admin@example.com', 'admin-password-1');
await mAdmin.goto(`${BASE}/admin`, { waitUntil: 'load' });
await mAdmin.waitForTimeout(1200);
await mAdmin.screenshot({ path: `${OUT}/17-admin-mobile.png` });

await browser.close();
console.log('done');

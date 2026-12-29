// Homepage animation, the summary cards, and what people see with animation turned off.
import { click, has, sleep, start } from './helpers.mjs';
const { url, dir, open, check, step, done } = await start('motion');
const p = await open(1300, 850); const front = () => p.$eval('.fan-in [aria-hidden=false]', (e) => e.src);

await step('invoice stack', async () => {
  await p.goto(url); await p.waitForSelector('.fan-in [aria-hidden=false]'); const a = await front(); await sleep(3700); await p.screenshot({ path: `${dir}/moving.png` }); check('stack moves by itself', a !== await front());
  await p.click('.fan-in [aria-hidden=false]'); await p.mouse.move(5, 5); const b = await front(); await sleep(3900); check('clicking a sheet stops it', b === await front());
});
await step('invoice story', async () => {
  const go = (i) => p.evaluate((k) => { const s = document.querySelector('.live'); const pin = document.querySelector('.lv-pin'); scrollTo({ top: s.offsetTop - 65 + ((k + 0.5) / 4) * (s.offsetHeight - pin.offsetHeight), behavior: 'instant' }); }, i);
  const at = (t) => p.waitForFunction((x) => document.querySelector('.lv-paper').dataset.t === x, { timeout: 15000 }, t); const read = () => p.evaluate(() => `${document.querySelector('.lv-total .num').textContent} ${'paid' in document.querySelector('.lv-paid').dataset}`); const seen = [];
  await go(0); await p.waitForFunction(() => 'on' in document.querySelector('.lv-menu').dataset); check('the saved clients open in a list', true);
  for (const [i, t] of [[0, '3.4'], [1, '7.0'], [2, '9.2'], [3, '12.4'], [0, '3.4']]) { await go(i); await at(t); seen.push(await read()); }
  check('the invoice is made as you scroll, and unmade going back', seen.join(' | ') === '₹0.00 false | ₹1,74,200.00 false | ₹2,02,280.00 false | ₹2,02,280.00 true | ₹0.00 false', seen.join(' | '));
  await p.evaluate(() => document.querySelectorAll('.live li button')[2].click()); await p.waitForFunction(() => 'now' in document.querySelectorAll('.live li')[2].dataset); check('a step can be clicked', true);
});
await step('themes', async () => {
  await click(p, 'Ember', '.th-grid button'); await p.waitForFunction(() => document.querySelector('.th-stage .th-new').src.endsWith('ember.webp') && document.querySelector('.th-stage .th-new').naturalWidth > 0); await p.evaluate(() => document.querySelector('.th-now a').click()); await p.waitForFunction(() => document.querySelector('.form')); check('a theme opens in the editor', p.url().includes('design=ember'));
});
await step('summary cards', async () => {
  await p.goto(`${url}#/docs/invoice`); await click(p, 'Try it with sample data'); await has(p, 'Owed to you'); await sleep(1200);
  const t = await p.$$eval('.stat', (l) => l.map((e) => e.innerText.replace(/\n/g, ' '))); check('cards settle on the exact totals', t[0].includes('94,518.00') && t[3].includes('5,376.00'), t.join(' | '));
  await p.evaluate(() => document.querySelectorAll('.stat')[1].click()); await sleep(150); check('the Late card filters the list', (await p.$$('tbody tr')).length === 3);
});
await step('animation turned off', async () => {
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.goto(url); await p.reload(); await p.waitForSelector('.fan-in [aria-hidden=false]'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  check('nothing stays hidden', await p.evaluate(() => [...document.querySelectorAll('[data-rv]')].every((e) => getComputedStyle(e).opacity === '1'))); check('the finished invoice shows without scrolling', await p.evaluate(() => !!document.querySelector('.live.still .lv-paid[data-paid]') && document.querySelector('.lv-total .num').textContent === '₹2,02,280.00')); const still = await front(); await sleep(3900); check('no autoplay', still === await front()); await sleep(200); await p.screenshot({ path: `${dir}/dark.png`, fullPage: true });
});
await done();

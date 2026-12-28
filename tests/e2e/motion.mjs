// Homepage animation, the summary cards, and what people see with animation turned off.
import { click, has, sleep, start } from './helpers.mjs';
const { url, dir, open, check, step, done } = await start('motion');
const p = await open(1300, 850); const front = () => p.$eval('.p0', (e) => e.src);

await step('invoice stack', async () => {
  await p.goto(url); await p.waitForSelector('.p0'); const a = await front(); await sleep(3700); await p.screenshot({ path: `${dir}/moving.png` }); check('stack moves by itself', a !== await front());
  await p.click('.pp'); await p.mouse.move(5, 5); const b = await front(); await sleep(3900); check('pause holds it', b === await front());
});
await step('summary cards', async () => {
  await p.goto(`${url}#/docs/invoice`); await click(p, 'Try it with sample data'); await has(p, 'Owed to you'); await sleep(1200);
  const t = await p.$$eval('.stat', (l) => l.map((e) => e.innerText.replace(/\n/g, ' '))); check('cards settle on the exact totals', t[0].includes('94,518.00') && t[3].includes('5,376.00'), t.join(' | '));
  await p.evaluate(() => document.querySelectorAll('.stat')[1].click()); await sleep(150); check('the Late card filters the list', (await p.$$('tbody tr')).length === 3);
});
await step('animation turned off', async () => {
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.goto(url); await p.reload(); await p.waitForSelector('.p0'); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  check('nothing stays hidden', await p.evaluate(() => [...document.querySelectorAll('[data-rv]')].every((e) => getComputedStyle(e).opacity === '1'))); check('no autoplay', !!(await p.$('[aria-label="Play the slideshow"]'))); await sleep(200); await p.screenshot({ path: `${dir}/dark.png`, fullPage: true });
});
await done();

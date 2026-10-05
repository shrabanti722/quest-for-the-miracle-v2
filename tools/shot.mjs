#!/usr/bin/env node
/**
 * shot.mjs - scripted screenshots of the game in headless system Chrome (playwright-core).
 *
 * Start your own dev server first (each agent uses its own port):
 *     npx vite --port 5190 --strictPort
 * Then:
 *     node tools/shot.mjs --port 5190 --scene forest --steps "right:2500,wait:4000,key:e,shot:chime,left:500,shot:back"
 *
 * Options
 *   --port <n>         dev server port (default 5190)
 *   --scene <world>    forest|lake|mountain|valley|sky|clearing (adds ?scene=)
 *   --params "<qs>"    extra query string, e.g. "solved=forest-chime&debug=1" (fresh=1 is always added
 *                      unless --keep-save is given)
 *   --keep-save        do not add fresh=1 (test Continue / checkpoints)
 *   --no-begin         do not press Begin (screenshot the start screen)
 *   --size <WxH>       viewport in CSS px (default 1280x720)
 *   --scale <n>        device scale factor (default 1)
 *   --reduced          emulate prefers-reduced-motion: reduce
 *   --touch            a touch phone (hasTouch + isMobile: tap-to-walk and the labelled action button);
 *                      a portrait --size (e.g. 390x844) shows the game turned 90° (rotated view)
 *   --out <dir>        output folder (default shots/, gitignored); files are <out>/<prefix><name>.png
 *   --prefix <p>       filename prefix (default "<scene>-")
 *   --steps "<list>"   comma-separated steps (run in order):
 *       right:<ms> left:<ms> up:<ms> down:<ms>   hold a direction key
 *       key:<k>        press a key (e, space, escape, p, tab, enter, shift+tab, ...)
 *       wait:<ms>      wait
 *       shot:<name>    save a screenshot
 *       walk:<x>[:<y>] auto-walk the traveller to world x (and y) (WorldScene.autoWalkTo), waits for arrival
 *       click:<x>:<y>  click at CSS px
 *       tap:<x>:<y>    touch tap at CSS px (use with --touch)
 *       tapsel:<css>   touch tap the centre of the first element matching <css> (e.g. #touch-act)
 *       tapw:<x>:<y>   touch tap on the world point (x, y) (design px; converted with the camera);
 *                      x may be relative to the traveller, e.g. "tapw:+500:600"
 *       text:<label>   click the visible button named <label> (topmost exact match, else substring)
 *       reload[:<url query>]  reload the page (optionally with a new query, e.g. "reload:debug=0"
 *                      to drop fresh=1); localStorage is kept, so this tests Continue / checkpoints
 *       begin[:<label>] press the start screen's primary button (or the button with that label)
 *       bg:<ms>        simulate the tab going to the background for <ms>, then returning
 *       js:<code>      evaluate code in the page (escape commas as \\, e.g. "js:f(1\\,2)")
 *       log:<expr>     print the value of a page expression (same escaping)
 *       until:<expr>   wait (up to 90 s) until a page expression is truthy, e.g.
 *                      "until:__quest.scene()?.world==='lake'" (same escaping)
 *       choice         show a test ending choice (__quest.test.choice())
 *       time:<label>   print the seconds since Begin with a label
 *
 * Prints console errors / page errors at the end; exit code 2 if there were any.
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function args() {
  const a = process.argv.slice(2);
  const o = { port: 5190, scene: '', params: '', steps: '', out: 'shots', size: '1280x720', scale: 1, prefix: null };
  for (let i = 0; i < a.length; i++) {
    const k = a[i];
    const v = () => a[++i];
    if (k === '--port') o.port = Number(v());
    else if (k === '--scene') o.scene = v();
    else if (k === '--params') o.params = v();
    else if (k === '--steps') o.steps = v();
    else if (k === '--out') o.out = v();
    else if (k === '--size') o.size = v();
    else if (k === '--scale') o.scale = Number(v());
    else if (k === '--prefix') o.prefix = v();
    else if (k === '--keep-save') o.keepSave = true;
    else if (k === '--no-begin') o.noBegin = true;
    else if (k === '--reduced') o.reduced = true;
    else if (k === '--touch') o.touch = true;
    else throw new Error(`unknown option ${k}`);
  }
  return o;
}

const KEYS = {
  right: 'ArrowRight', left: 'ArrowLeft', up: 'ArrowUp', down: 'ArrowDown',
  e: 'KeyE', space: 'Space', escape: 'Escape', esc: 'Escape', p: 'KeyP', tab: 'Tab', enter: 'Enter',
};
const keyName = (k) => k.split('+').map((p) => KEYS[p.toLowerCase()] ?? (p.length === 1 ? p : p[0].toUpperCase() + p.slice(1))).join('+');

async function main() {
  const o = args();
  const [w, h] = o.size.split('x').map(Number);
  const qs = new URLSearchParams(o.params);
  if (o.scene) qs.set('scene', o.scene);
  if (!o.keepSave) qs.set('fresh', '1');
  const url = `http://localhost:${o.port}/?${qs.toString()}`;
  const prefix = o.prefix ?? (o.scene ? `${o.scene}-` : '');
  fs.mkdirSync(o.out, { recursive: true });

  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: o.scale, reducedMotion: o.reduced ? 'reduce' : 'no-preference', hasTouch: !!o.touch, isMobile: !!o.touch });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  console.log(`→ ${url}`);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  // the start button becomes enabled once the first world has loaded
  await page.waitForSelector('#start [data-start-primary]:not([disabled])', { timeout: 30000 });
  const begin = async (label) => {
    await page.waitForSelector('#start [data-start-primary]:not([disabled])', { timeout: 30000 });
    if (label) await page.locator('#start button', { hasText: label }).first().click();
    else await page.click('#start [data-start-primary]');
    // the chapter has begun: `entered` is set on entry even when the scene keeps input
    // locked (e.g. a clearing restored mid-invitation), so don't wait for input alone
    await page.waitForFunction(
      () => {
        const s = window.__quest?.scene();
        return !!s?.ready && !window.__quest.overlay.startVisible && (s.entered || s.inputState?.enabled);
      },
      null,
      { timeout: 30000 },
    );
    await page.waitForTimeout(900);
  };
  if (!o.noBegin) await begin();
  const t0 = Date.now();

  for (const raw of o.steps.split(/(?<!\\),/).map((s) => s.trim().replace(/\\,/g, ',')).filter(Boolean)) {
    const i = raw.indexOf(':');
    const cmd = i < 0 ? raw : raw.slice(0, i);
    const arg = i < 0 ? '' : raw.slice(i + 1);
    switch (cmd) {
      case 'right':
      case 'left':
      case 'up':
      case 'down':
        await page.keyboard.down(KEYS[cmd]);
        await page.waitForTimeout(Number(arg) || 500);
        await page.keyboard.up(KEYS[cmd]);
        break;
      case 'key':
        await page.keyboard.press(keyName(arg));
        break;
      case 'wait':
        await page.waitForTimeout(Number(arg) || 500);
        break;
      case 'shot': {
        const file = path.join(o.out, `${prefix}${arg || Date.now()}.png`);
        await page.screenshot({ path: file });
        console.log(`  shot ${file}`);
        break;
      }
      case 'walk': {
        const [x, y] = arg.split(':').map(Number);
        await page.evaluate(([x, y]) => window.__quest.scene().autoWalkTo(x, Number.isFinite(y) ? y : undefined), [x, y]);
        break;
      }
      case 'click': {
        const [x, y] = arg.split(':').map(Number);
        await page.mouse.click(x, y);
        break;
      }
      case 'tap': {
        const [x, y] = arg.split(':').map(Number);
        await page.touchscreen.tap(x, y);
        break;
      }
      case 'tapsel': {
        const b = await page.locator(arg).first().boundingBox();
        if (!b) throw new Error(`tapsel: no box for ${arg}`);
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        break;
      }
      case 'tapw': {
        const [xs, ys] = arg.split(':');
        const rel = /^[+-]/.test(xs);
        const p = await page.evaluate(([x, y, rel]) => {
          const s = window.__quest.scene();
          // app-local → page px (the app frame is turned 90° on a portrait phone)
          const a = s.rig.worldToScreen(rel ? s.player.x + x : x, y, s.game.canvas);
          return window.__quest.viewport.toClient(a.x, a.y);
        }, [Number(xs), Number(ys), rel]);
        await page.touchscreen.tap(p.x, p.y);
        break;
      }
      case 'text':
        // exact accessible name first, then a substring match
        if (await page.getByRole('button', { name: arg, exact: true }).locator('visible=true').count())
          await page.getByRole('button', { name: arg, exact: true }).locator('visible=true').last().click();
        else await page.locator('#ui button:visible', { hasText: arg }).first().click();
        break;
      case 'bg':
        await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await page.waitForTimeout(Number(arg) || 500);
        await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
          document.dispatchEvent(new Event('visibilitychange'));
        });
        break;
      case 'js':
        await page.evaluate(`void (${arg})`); // fire and forget (use walk: or wait: to wait)
        break;
      case 'reload':
        if (arg) await page.goto(`http://localhost:${o.port}/?${arg}`, { waitUntil: 'domcontentloaded' });
        else await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#start [data-start-primary]:not([disabled])', { timeout: 30000 });
        break;
      case 'begin':
        await begin(arg);
        break;
      case 'choice':
        await page.evaluate(() => window.__quest.test.choice());
        break;
      case 'until':
        await page.waitForFunction(arg, null, { timeout: 90000, polling: 200 });
        break;
      case 'time':
        console.log(`  t=${((Date.now() - t0) / 1000).toFixed(1)}s ${arg}`);
        break;
      case 'log':
        console.log(`  ${arg} =`, JSON.stringify(await page.evaluate(arg)));
        break;
      default:
        throw new Error(`unknown step ${raw}`);
    }
  }

  await browser.close();
  if (errors.length) {
    console.log(`\n${errors.length} error(s):`);
    for (const e of errors) console.log(`  ${e}`);
    process.exit(2);
  }
  console.log('no console errors');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

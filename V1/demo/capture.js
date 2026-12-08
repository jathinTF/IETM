// Drives a separate full-size Chrome (Puppeteer) through every page of the IETM
// app and saves full-window screenshots into demo/hd/.
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const BASE = 'http://localhost:5173';
const PUB = 'cmqlv2pom000u77o8k6agzuh6';
const outDir = path.join(__dirname, 'hd');
fs.mkdirSync(outDir, { recursive: true });

const VW = 1280;
const VH = 720;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: 1 },
    args: [`--window-size=${VW + 16},${VH + 140}`, '--disable-infobars'],
  });
  const page = (await browser.pages())[0] || (await browser.newPage());
  await page.setViewport({ width: VW, height: VH, deviceScaleFactor: 1 });

  const shot = async (name) => {
    await page.screenshot({ path: path.join(outDir, name) });
    console.log('  shot', name);
  };
  const waitText = (text, ms = 12000) =>
    page
      .waitForFunction((t) => document.body && document.body.innerText.includes(t), { timeout: ms }, text)
      .catch(() => console.log('  (timeout waiting for)', text));
  const clickText = (sel, text) =>
    page.evaluate(
      (sel, text) => {
        const els = [...document.querySelectorAll(sel)];
        let el = els.find((e) => e.textContent.trim() === text);
        if (!el) el = els.find((e) => e.textContent.includes(text));
        if (!el) return false;
        el.click();
        return true;
      },
      sel,
      text,
    );
  const clickCard = (text) =>
    page.evaluate((text) => {
      const t = [...document.querySelectorAll('div.truncate, div')].find(
        (e) => e.textContent.trim() === text,
      );
      let card = t;
      while (card && !(card.className && String(card.className).includes('cursor-pointer')))
        card = card.parentElement;
      if (!card) return false;
      card.scrollIntoView({ block: 'center' });
      card.click();
      return true;
    }, text);

  // ---- LOGIN ----
  console.log('login');
  await page.goto(BASE + '/', { waitUntil: 'networkidle2' });
  await sleep(1000);
  const hasLogin = await page.evaluate(() =>
    document.body.innerText.includes('Sign in'),
  );
  if (hasLogin) {
    await clickText('button', 'Sign in');
    await sleep(2500);
  }
  await waitText('Good afternoon');
  await sleep(1500);

  // ---- DASHBOARD ----
  console.log('dashboard');
  await page.goto(BASE + '/', { waitUntil: 'networkidle2' });
  await waitText('Good afternoon');
  await sleep(1800);
  await shot('dashboard.png');

  // ---- PUBLICATIONS ----
  console.log('publications');
  await page.goto(BASE + '/publications', { waitUntil: 'networkidle2' });
  await waitText('Browse your technical manual library');
  await sleep(1200);
  await shot('publications.png');

  // ---- READER (content) ----
  console.log('reader');
  await page.goto(BASE + '/publications/' + PUB, { waitUntil: 'networkidle2' });
  await waitText('Introduction & Safety');
  await sleep(1500);
  await shot('reader.png');

  // ---- READER next ----
  console.log('reader next');
  await clickText('button', 'Next');
  await sleep(1200);
  await shot('reader_next.png');

  // ---- MANUALS ----
  console.log('manuals');
  await clickText('button', 'Manuals');
  await sleep(2500);
  await shot('manuals.png');

  // ---- DRAWINGS 2D ----
  console.log('drawings 2d');
  await clickText('button', 'Drawings');
  await sleep(1000);
  await clickText('button', 'Hydraulic Subsystem Schematic');
  await sleep(1500);
  await shot('drawings2d.png');

  // ---- 3D MODEL ----
  console.log('3d model');
  await clickText('button', 'Suit Assembly');
  await sleep(6500);
  await shot('model3d.png');

  // ---- VIDEOS ----
  console.log('videos');
  await clickText('button', 'Videos');
  await sleep(2000);
  await shot('videos.png');

  // ---- GLOSSARY ----
  console.log('glossary');
  await clickText('button', 'Glossary');
  await sleep(1500);
  await shot('glossary.png');

  // ---- SEARCH ----
  console.log('search');
  await page.goto(BASE + '/search?q=hydraulic', { waitUntil: 'networkidle2' });
  await waitText('results for');
  await sleep(1200);
  await shot('search.png');

  // ---- PARTS CATALOG ----
  console.log('parts');
  await page.goto(BASE + '/parts', { waitUntil: 'networkidle2' });
  await waitText('Illustrated parts catalog');
  await sleep(1400);
  await shot('parts.png');

  // ---- PART DRAWER ----
  console.log('part drawer');
  await page.evaluate(() => {
    const inp = document.querySelector('input[placeholder*="part number"]');
    if (inp) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, 'impeller');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  await sleep(1200);
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('tr')].find((r) => r.textContent.includes('TFX-HYD-IMP'));
    if (row) row.click();
  });
  await sleep(1400);
  await shot('part_drawer.png');

  // ---- MEDIA LIBRARY ----
  console.log('media');
  await page.goto(BASE + '/media', { waitUntil: 'networkidle2' });
  await waitText('Media Library');
  await sleep(1500);
  await shot('media.png');

  // ---- PUMP EXPLODED VIEW (inspector overview) ----
  console.log('pump overview');
  await clickCard('Pump Exploded View');
  await sleep(1800);
  await shot('pump_overview.png');

  // ---- PUMP part selected (description on right) ----
  console.log('pump part');
  await page.evaluate(() => {
    const pins = [...document.querySelectorAll('button')].filter(
      (b) => b.offsetParent && /^[0-9]$/.test(b.textContent.trim()),
    );
    const p3 = pins.find((b) => b.textContent.trim() === '3');
    if (p3) p3.click();
  });
  await sleep(1200);
  await shot('pump_part.png');

  await browser.close();
  console.log('DONE captures');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

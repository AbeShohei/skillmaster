'use strict';
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3535';
const VIDEO_DIR = path.join(__dirname, '.demo-tmp');
const FINAL_DIR = path.join(process.env.HOME, 'Downloads', 'スクショ');
const OUTPUT_NAME = 'skillmaster-demo.mp4';
const VIEWPORT = { width: 1440, height: 900 };

fs.mkdirSync(VIDEO_DIR, { recursive: true });
fs.mkdirSync(FINAL_DIR, { recursive: true });

async function injectCursor(page) {
  await page.evaluate(() => {
    if (document.getElementById('demo-cursor')) return;
    const cursor = document.createElement('div');
    cursor.id = 'demo-cursor';
    cursor.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M5 3L19 12L12 13L9 20L5 3Z" fill="white" stroke="black" stroke-width="1.5" stroke-linejoin="round"/>
    </svg>`;
    cursor.style.cssText = `
      position: fixed; z-index: 999999; pointer-events: none;
      width: 24px; height: 24px;
      transition: left 0.08s, top 0.08s;
      filter: drop-shadow(1px 1px 2px rgba(0,0,0,0.5));
      left: 0px; top: 0px;
    `;
    document.body.appendChild(cursor);
    document.addEventListener('mousemove', (e) => {
      cursor.style.left = e.clientX + 'px';
      cursor.style.top = e.clientY + 'px';
    });
  });
}

async function injectSubtitleBar(page) {
  await page.evaluate(() => {
    if (document.getElementById('demo-subtitle')) return;
    const bar = document.createElement('div');
    bar.id = 'demo-subtitle';
    bar.style.cssText = `
      position: fixed; bottom: 0; left: 0; right: 0; z-index: 999998;
      text-align: center; padding: 14px 24px;
      background: rgba(0, 0, 0, 0.78);
      color: white; font-family: -apple-system, "Hiragino Sans", "Noto Sans JP", sans-serif;
      font-size: 17px; font-weight: 500; letter-spacing: 0.3px;
      transition: opacity 0.3s;
      pointer-events: none;
      backdrop-filter: blur(8px);
    `;
    bar.textContent = '';
    bar.style.opacity = '0';
    document.body.appendChild(bar);
  });
}

async function showSubtitle(page, text) {
  await page.evaluate((t) => {
    const bar = document.getElementById('demo-subtitle');
    if (!bar) return;
    if (t) {
      bar.textContent = t;
      bar.style.opacity = '1';
    } else {
      bar.style.opacity = '0';
    }
  }, text);
  if (text) await page.waitForTimeout(400);
}

async function injectAll(page) {
  await injectCursor(page);
  await injectSubtitleBar(page);
}

async function moveAndClick(page, locator, label, opts = {}) {
  const { postClickDelay = 800 } = opts;
  const el = typeof locator === 'string' ? page.locator(locator).first() : locator;
  const visible = await el.isVisible().catch(() => false);
  if (!visible) {
    console.error(`WARN moveAndClick skipped (${label})`);
    return false;
  }
  try {
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const box = await el.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 });
      await page.waitForTimeout(350);
    }
    await el.click();
  } catch (e) {
    console.error(`WARN moveAndClick failed (${label}): ${e.message}`);
    return false;
  }
  await page.waitForTimeout(postClickDelay);
  return true;
}

async function moveTo(page, locator) {
  const el = typeof locator === 'string' ? page.locator(locator).first() : locator;
  if (!(await el.isVisible().catch(() => false))) return;
  try {
    const box = await el.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
    }
  } catch {}
}

async function panElements(page, selector, max = 5, dwell = 600) {
  const els = await page.locator(selector).all();
  for (let i = 0; i < Math.min(els.length, max); i++) {
    try {
      const box = await els[i].boundingBox();
      if (box && box.y > 0 && box.y < VIEWPORT.height - 80) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
        await page.waitForTimeout(dwell);
      }
    } catch {}
  }
}

async function smoothScroll(page, top, durationHint = 1200) {
  await page.evaluate((t) => window.scrollTo({ top: t, behavior: 'smooth' }), top);
  await page.waitForTimeout(durationHint);
}

async function navigate(page, urlPath) {
  await page.goto(BASE_URL + urlPath, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  await injectAll(page);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    recordVideo: { dir: VIDEO_DIR, size: VIEWPORT },
    viewport: VIEWPORT,
  });
  const page = await context.newPage();

  try {
    // ============ 1. Overview ============
    await navigate(page, '/');
    await showSubtitle(page, 'SkillMaster — Claude Code 活動分析ダッシュボード');
    await page.mouse.move(VIEWPORT.width / 2, 200, { steps: 10 });
    await page.waitForTimeout(1500);
    await showSubtitle(page, '~/.claude を完全ローカルで索引化');
    await panElements(page, '.card', 5, 500);
    await showSubtitle(page, '159 Skills / 64 Agents / 81 Commands を一望');
    await page.waitForTimeout(1200);
    await smoothScroll(page, 400, 900);
    await showSubtitle(page, 'Top Sub-Agents — Explore 1854回、Plan 589回');
    await panElements(page, '.card .h-1\\.5', 4, 400);
    await page.waitForTimeout(800);
    await smoothScroll(page, 0, 700);

    // ============ 2. Inventory ============
    await showSubtitle(page, 'Inventory — インストール済みの全資産');
    await moveAndClick(page, 'aside a[href="/inventory"]', 'nav inventory', { postClickDelay: 1200 });
    await injectAll(page);
    await page.waitForTimeout(800);
    await showSubtitle(page, '検索・タブ・フィルタで素早く到達');
    await panElements(page, '.card', 4, 450);
    await page.waitForTimeout(800);
    // Click first skill card
    await showSubtitle(page, 'クリックで SKILL.md の中身を表示');
    await moveAndClick(page, 'main ul li a.card', 'first skill card', { postClickDelay: 1500 });
    await injectAll(page);
    await page.waitForTimeout(1200);
    await smoothScroll(page, 300, 800);
    await page.waitForTimeout(800);
    await smoothScroll(page, 0, 500);

    // ============ 3. Projects ============
    await showSubtitle(page, 'Projects — 全プロジェクト横断ビュー');
    await moveAndClick(page, 'aside a[href="/projects"]', 'nav projects', { postClickDelay: 1200 });
    await injectAll(page);
    await page.waitForTimeout(900);
    await panElements(page, 'tbody tr', 4, 400);
    // Drill into first project
    await showSubtitle(page, 'プロジェクトに入ってセッション履歴を確認');
    await moveAndClick(page, 'tbody tr a', 'first project link', { postClickDelay: 1500 });
    await injectAll(page);
    await page.waitForTimeout(1000);

    // ============ 4. Trends ============
    await showSubtitle(page, 'Trends — 30日のトレンド');
    await moveAndClick(page, 'aside a[href="/trends"]', 'nav trends', { postClickDelay: 1200 });
    await injectAll(page);
    await page.waitForTimeout(900);
    await showSubtitle(page, 'モデル別トークン推移 + 活動ヒートマップ');
    await smoothScroll(page, 400, 900);
    await page.waitForTimeout(1200);
    await showSubtitle(page, '曜日 × 時刻で「いつ働いているか」が見える');
    await page.waitForTimeout(1500);
    await smoothScroll(page, 0, 600);

    // ============ 5. Costs ============
    await showSubtitle(page, 'Costs — モデル別コスト・トークン分析');
    await moveAndClick(page, 'aside a[href="/costs"]', 'nav costs', { postClickDelay: 1200 });
    await injectAll(page);
    await page.waitForTimeout(1500);
    await panElements(page, '.card', 3, 500);

    // ============ 6. Cleanup (the killer feature) ============
    await showSubtitle(page, 'Cleanup — 使われていない資産を発見');
    await moveAndClick(page, 'aside a[href="/cleanup"]', 'nav cleanup', { postClickDelay: 1500 });
    await injectAll(page);
    await page.waitForTimeout(1000);
    await showSubtitle(page, '「未使用」フィルタ + 「要検証」チップで安全に判断');
    await smoothScroll(page, 200, 800);
    await page.waitForTimeout(1500);
    await showSubtitle(page, 'ワンクリックでアーカイブ → 必要なら復元可能');
    await page.waitForTimeout(2000);
    await showSubtitle(page, 'すべてローカル動作。外部送信ゼロ。');
    await page.waitForTimeout(2500);
    await showSubtitle(page, '');
    await page.waitForTimeout(500);
  } catch (err) {
    console.error('DEMO ERROR:', err.message, err.stack);
  } finally {
    await context.close();
    const video = page.video();
    if (video) {
      const src = await video.path();
      const webmDest = path.join(VIDEO_DIR, 'demo.webm');
      try {
        fs.copyFileSync(src, webmDest);
        console.log('webm saved:', webmDest, fs.statSync(webmDest).size, 'bytes');
        // Convert to mp4
        const mp4Dest = path.join(FINAL_DIR, OUTPUT_NAME);
        try {
          execFileSync('ffmpeg', [
            '-y', '-i', webmDest,
            '-c:v', 'libx264', '-preset', 'medium', '-crf', '22',
            '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart',
            mp4Dest,
          ], { stdio: 'pipe' });
          console.log('mp4 saved:', mp4Dest, fs.statSync(mp4Dest).size, 'bytes');
        } catch (e) {
          console.error('ffmpeg failed:', e.message);
          // Fallback: copy webm to final dir
          fs.copyFileSync(webmDest, path.join(FINAL_DIR, 'skillmaster-demo.webm'));
          console.log('webm fallback saved');
        }
      } catch (e) {
        console.error('video save failed:', e.message);
      }
    } else {
      console.error('no video recorded');
    }
    await browser.close();
  }
})();

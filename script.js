(() => {
'use strict';
const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const seeded = (s) => { const v = Math.sin(s * 12.9898) * 43758.5453; return v - Math.floor(v); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hexCache = new Map();
const hexRgb = (hex) => {
if (hexCache.has(hex)) return hexCache.get(hex);
const h = hex.replace('#', '');
const v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
hexCache.set(hex, v);
return v;
};
const mixHex = (a, b, t) => {
const A = hexRgb(a), B = hexRgb(b);
return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')';
};
const hexToRgba = (hex, a) => { const c = hexRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; };
const mixCache = new Map();
const mixC = (a, b, t) => {
const k = a + '|' + b + '|' + ((t * 1000) | 0);
let v = mixCache.get(k);
if (v === undefined) { if (mixCache.size > 3000) mixCache.clear(); v = mixHex(a, b, t); mixCache.set(k, v); }
return v;
};
const gradCache = new WeakMap();
function gMap(ctx) { let m = gradCache.get(ctx); if (!m) { m = new Map(); gradCache.set(ctx, m); } return m; }
function glowGrad(ctx, x, y, r, hex, a) {
const m = gMap(ctx);
const k = 'g|' + (x | 0) + '|' + (y | 0) + '|' + (r | 0) + '|' + hex + '|' + ((a * 40) | 0);
let g = m.get(k);
if (!g) {
if (m.size > 900) m.clear();
const qa = Math.round(a * 40) / 40;
g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
g.addColorStop(0, hexToRgba(hex, qa));
g.addColorStop(1, hexToRgba(hex, 0));
m.set(k, g);
}
return g;
}
function moonGlowGrad(ctx, x, y, r, a) {
const m = gMap(ctx);
const k = 'm|' + (x | 0) + '|' + (y | 0) + '|' + (r | 0) + '|' + ((a * 40) | 0);
let g = m.get(k);
if (!g) {
if (m.size > 900) m.clear();
const qa = Math.round(a * 40) / 40;
g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
g.addColorStop(0, 'rgba(255,238,176,' + qa.toFixed(3) + ')');
g.addColorStop(0.45, 'rgba(255,214,120,' + (qa * 0.5).toFixed(3) + ')');
g.addColorStop(1, 'rgba(255,205,110,0)');
m.set(k, g);
}
return g;
}
function lineGradC(ctx, ax, ay, bx, by, hex, a) {
const m = gMap(ctx);
const k = 'l|' + (ax | 0) + '|' + (ay | 0) + '|' + (bx | 0) + '|' + (by | 0) + '|' + ((a * 40) | 0);
let g = m.get(k);
if (!g) {
if (m.size > 900) m.clear();
const qa = Math.round(a * 40) / 40;
g = ctx.createLinearGradient(ax, ay, bx, by);
g.addColorStop(0, hexToRgba(hex, 0.15 * qa));
g.addColorStop(0.5, hexToRgba(hex, 0.85 * qa));
g.addColorStop(1, hexToRgba(hex, 0.15 * qa));
m.set(k, g);
}
return g;
}
const frameTasks = new Set();
let frameId = 0;
function runFrame(now) {
frameId = 0;
if (document.hidden) return;
frameTasks.forEach((fn) => { try { fn(now); } catch (e) {} });
if (frameTasks.size && !document.hidden) frameId = requestAnimationFrame(runFrame);
}
function kickFrame() { if (!frameId && frameTasks.size && !document.hidden) frameId = requestAnimationFrame(runFrame); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) kickFrame(); });
const progressBar = $('.page-progress span');
const header = $('#siteHeader');
const skyCanvas = $('#skyCanvas');
const skyCtx = skyCanvas.getContext('2d');
const villageCanvas = $('#villageCanvas');
const villageCtx = villageCanvas.getContext('2d');
const hero = $('.hero');
const worldWindow = $('.world-window');
const introScreen = $('#introScreen');
const toast = $('#toast');
const menuToggle = $('.menu-toggle');
const mobileMenu = $('#mobileMenu');
const modeToggle = $('#modeToggle');
const sceneTime = $('#sceneTime');
const sceneMood = $('#sceneMood');
const toTop = $('#toTop');
const toTopProg = $('#toTopProg');
const revealNodes = $$('[data-reveal]');
function fitCanvas(canvas) {
const rect = canvas.getBoundingClientRect();
const ratio = Math.min(window.devicePixelRatio || 1, 2);
const w = Math.max(1, Math.round(rect.width * ratio));
const h = Math.max(1, Math.round(rect.height * ratio));
if (canvas.width !== w) canvas.width = w;
if (canvas.height !== h) canvas.height = h;
const ctx = canvas.getContext('2d');
ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
ctx.imageSmoothingEnabled = false;
return { w: rect.width, h: rect.height, ctx };
}
function polygon(context, points, fill) {
context.beginPath();
context.moveTo(points[0].x, points[0].y);
for (let i = 1; i < points.length; i += 1) context.lineTo(points[i].x, points[i].y);
context.closePath();
context.fillStyle = fill;
context.fill();
}
function drawPixelCrescent(context, centerX, centerY, size) {
const outer = ['001111100', '011111110', '111111111', '111111111', '111111111', '111111111', '111111111', '011111110', '001111100'];
const cutout = ['000000000', '000011111', '000111111', '001111111', '001111111', '001111111', '000111111', '000011111', '000000000'];
const cell = size / outer.length;
const startX = centerX - (outer[0].length * cell) / 2;
const startY = centerY - (outer.length * cell) / 2;
outer.forEach((row, rowIndex) => {
for (let column = 0; column < row.length; column += 1) {
if (row[column] !== '1' || cutout[rowIndex][column] === '1') continue;
context.fillStyle = rowIndex > 5 ? '#e88a2c' : '#ffe38a';
context.fillRect(Math.floor(startX + column * cell), Math.floor(startY + rowIndex * cell), Math.ceil(cell) + 1, Math.ceil(cell) + 1);
}
});
}
let introFinished = false;
function finishIntro(immediate) {
if (introFinished || !introScreen) return;
introFinished = true;
const label = introScreen.querySelector('.intro-label');
if (label) label.classList.add('is-ready');
if (immediate) { document.body.classList.remove('intro-active'); introScreen.remove(); return; }
introScreen.classList.add('is-leaving');
window.setTimeout(() => { document.body.classList.remove('intro-active'); introScreen.remove(); }, 840);
}
if (reduceMotion) { finishIntro(true); }
else {
const introStatus = introScreen.querySelector('.intro-status');
if (introStatus) {
const msgs = ['Generating terrain', 'Raising the banners', 'Opening the world'];
let mi = 0;
const statusCycle = setInterval(() => {
mi++;
if (mi >= msgs.length) { clearInterval(statusCycle); return; }
introStatus.style.opacity = '0';
setTimeout(() => { introStatus.textContent = msgs[mi]; introStatus.style.opacity = '1'; }, 180);
}, 700);
}
introScreen.addEventListener('pointerdown', () => finishIntro(), { once: true });
window.setTimeout(() => finishIntro(), 2300);
}
let toastTimer = 0;
function showToast(msg) {
toast.textContent = msg;
toast.classList.add('is-visible');
clearTimeout(toastTimer);
toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2800);
}
async function copyText(text, okMsg) {
try {
await navigator.clipboard.writeText(text);
showToast(okMsg);
} catch (err) {
const holder = document.createElement('textarea');
holder.value = text;
holder.style.position = 'fixed';
holder.style.opacity = '0';
document.body.appendChild(holder);
holder.select();
try { document.execCommand('copy'); showToast(okMsg); }
catch (err2) { showToast('Copy failed — grab it manually.'); }
holder.remove();
}
}
function flashCopyLabel(el) {
const tag = el.querySelector('.cmd__copy') || el.querySelector('.partner-code__copy');
if (!tag) return;
const orig = tag.textContent;
tag.textContent = 'COPIED';
el.classList.add('is-copied');
setTimeout(() => { tag.textContent = orig; el.classList.remove('is-copied'); }, 1400);
}
$$('[data-copy]').forEach((el) => {
el.addEventListener('click', () => { copyText(el.dataset.copy, el.dataset.copyMsg || 'Copied to clipboard.'); flashCopyLabel(el); });
});
$$('.copy-btn').forEach((btn) => {
btn.addEventListener('click', () => {
btn.classList.add('is-copied');
const original = btn.textContent;
btn.textContent = 'COPIED';
setTimeout(() => { btn.textContent = original; btn.classList.remove('is-copied'); }, 1500);
});
});
const cursorDot = $('.cursor-dot');
const cursorRing = $('.cursor-ring');
const cursorGlow = $('.cursor-glow');
if (finePointer && !reduceMotion && cursorDot) {
let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
function cursorTask() {
rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
cursorRing.style.transform = 'translate(' + rx + 'px,' + ry + 'px)';
if (Math.abs(mx - rx) > 0.2 || Math.abs(my - ry) > 0.2) return;
frameTasks.delete(cursorTask);
}
document.addEventListener('pointermove', (e) => {
mx = e.clientX; my = e.clientY;
cursorDot.style.transform = 'translate(' + mx + 'px,' + my + 'px)';
cursorDot.classList.add('is-visible');
cursorRing.classList.add('is-visible');
if (cursorGlow) {
cursorGlow.style.transform = 'translate(' + mx + 'px,' + my + 'px) translate(-50%, -50%)';
if (!cursorGlow.classList.contains('is-visible')) cursorGlow.classList.add('is-visible');
}
if (!frameTasks.has(cursorTask)) { frameTasks.add(cursorTask); kickFrame(); }
}, { passive: true });
document.addEventListener('pointerover', (e) => {
const hot = e.target.closest && e.target.closest('a, button, .faq-item__q, .ip-chip, input, .mode-toggle, .partner-code, .partner-cta, .cmd, .quiz__opt, .quiz__retry, .observatory__legend button');
cursorRing.classList.toggle('is-hover', !!hot);
});
document.addEventListener('pointerdown', () => cursorRing.classList.add('is-down'));
document.addEventListener('pointerup', () => cursorRing.classList.remove('is-down'));
document.documentElement.addEventListener('mouseleave', () => {
cursorDot.classList.remove('is-visible'); cursorRing.classList.remove('is-visible');
if (cursorGlow) cursorGlow.classList.remove('is-visible');
});
}
let scrollPending = false;
function onScrollFrame() {
scrollPending = false;
const y = window.scrollY;
header.classList.toggle('is-scrolled', y > 30);
if (toTop) toTop.classList.toggle('is-visible', y > 640);
if (toTop) {
const nearEnd = (root.scrollHeight - innerHeight - y) < 240;
toTop.classList.toggle('is-near-end', nearEnd);
}
const max = Math.max(1, root.scrollHeight - innerHeight);
const p = clamp(y / max, 0, 1);
root.style.setProperty('--scroll-progress', p.toFixed(4));
progressBar.style.transform = 'scaleX(' + p + ')';
if (toTopProg) toTopProg.style.strokeDashoffset = (119.4 * (1 - p)).toFixed(1);
}
addEventListener('scroll', () => { if (!scrollPending) { scrollPending = true; requestAnimationFrame(onScrollFrame); } }, { passive: true });
if (toTop) toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
function closeMenu() {
menuToggle.setAttribute('aria-expanded', 'false');
menuToggle.setAttribute('aria-label', 'Open navigation');
mobileMenu.classList.remove('is-open');
mobileMenu.setAttribute('aria-hidden', 'true');
}
menuToggle.addEventListener('click', () => {
const opening = menuToggle.getAttribute('aria-expanded') !== 'true';
if (opening) {
menuToggle.setAttribute('aria-expanded', 'true');
menuToggle.setAttribute('aria-label', 'Close navigation');
mobileMenu.classList.add('is-open');
mobileMenu.setAttribute('aria-hidden', 'false');
} else { closeMenu(); }
});
mobileMenu.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
document.addEventListener('pointerdown', (event) => {
if (!mobileMenu.classList.contains('is-open')) return;
if (mobileMenu.contains(event.target) || menuToggle.contains(event.target)) return;
closeMenu();
});
if (!reduceMotion && finePointer) {
let parallaxQueued = false;
window.addEventListener('pointermove', (event) => {
if (window.innerWidth < 981 || parallaxQueued) return;
parallaxQueued = true;
const cx = event.clientX, cy = event.clientY;
requestAnimationFrame(() => {
parallaxQueued = false;
const x = (cx / window.innerWidth - 0.5) * 2;
const y = (cy / window.innerHeight - 0.5) * 2;
worldWindow.style.setProperty('--pointer-x', x.toFixed(3));
worldWindow.style.setProperty('--pointer-y', y.toFixed(3));
});
}, { passive: true });
}
$$('[data-scramble]').forEach((el) => { el.dataset.finalText = el.textContent.trim(); });
const SCRAMBLE_CHARS = '▓▒░#%&@$<>*+=';
function scrambleIn(el) {
if (reduceMotion) return;
const finalText = el.dataset.finalText;
const len = finalText.length;
const duration = 520 + len * 16;
const start = performance.now();
function frame(now) {
const t = Math.min(1, (now - start) / duration);
const reveal = Math.floor(t * len);
let out = finalText.slice(0, reveal);
for (let i = reveal; i < len; i++) {
const ch = finalText[i];
out += ch === ' ' ? ' ' : SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0];
}
el.textContent = out;
if (t < 1) requestAnimationFrame(frame);
else el.textContent = finalText;
}
requestAnimationFrame(frame);
}
function animateCount(el) {
const target = parseFloat(el.dataset.count);
const decimals = parseInt(el.dataset.decimals || '0', 10);
const fmt = (val) => decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString('en-US');
if (reduceMotion) { el.textContent = fmt(target); return; }
const dur = 1500;
const start = performance.now();
function frame(now) {
const t = Math.min(1, (now - start) / dur);
const eased = 1 - Math.pow(1 - t, 3);
el.textContent = fmt(target * eased);
if (t < 1) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}
if (!('IntersectionObserver' in window)) {
revealNodes.forEach((n) => n.classList.add('is-visible'));
$$('[data-count]').forEach((el) => { el.textContent = parseInt(el.dataset.count, 10).toLocaleString('en-US'); });
} else {
$$('.feature-grid, .rule-grid, .stats-band__inner, .faq-list, .timeline, .nation-grid, .engine-grid, .sponsor-tiles, .join-steps, .cmd-grid').forEach((grid) => {
Array.from(grid.querySelectorAll(':scope > [data-reveal]')).forEach((node, i) => { node.style.setProperty('--reveal-delay', (i * 90) + 'ms'); });
});
const io = new IntersectionObserver((entries) => {
entries.forEach((entry) => {
if (!entry.isIntersecting) return;
entry.target.classList.add('is-visible');
if (entry.target.matches('[data-scramble]')) scrambleIn(entry.target);
$$('[data-scramble]', entry.target).forEach(scrambleIn);
$$('[data-count]', entry.target).forEach(animateCount);
io.unobserve(entry.target);
});
}, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
revealNodes.forEach((n) => io.observe(n));
}
const snStats = $('.sn-stats');
if (snStats) {
const statNums = Array.from(snStats.querySelectorAll('.sn-stat__num [data-stat-target]'));
const decOf = (el) => parseInt(el.getAttribute('data-decimals') || '0', 10);
const tgtOf = (el) => parseFloat(el.getAttribute('data-stat-target'));
const fmtStr = (el, val) => { const d = decOf(el); return d > 0 ? val.toFixed(d) : Math.round(val).toLocaleString('en-US'); };
const epsOf = (el) => decOf(el) ? 0.05 : 0.5;
statNums.forEach((el) => { el._val = 0; el._goal = 0; });
let numsLast = 0, leaveTimer = 0;
function numsSettled() { for (const el of statNums) if (Math.abs(el._goal - el._val) > epsOf(el)) return false; return true; }
function numsTask(now) {
const dt = numsLast ? Math.min(0.05, (now - numsLast) / 1000) : 0.016; numsLast = now;
const k = 1 - Math.exp(-dt / 0.30);
for (const el of statNums) {
el._val += (el._goal - el._val) * k;
if (Math.abs(el._goal - el._val) < epsOf(el)) el._val = el._goal;
const txt = fmtStr(el, el._val);
if (el.textContent !== txt) el.textContent = txt;
}
if (!numsSettled()) return;
frameTasks.delete(numsTask); numsLast = 0;
}
function ensureNums() { if (!frameTasks.has(numsTask)) { frameTasks.add(numsTask); kickFrame(); } }
function statsEnter() {
clearTimeout(leaveTimer);
statNums.forEach((el) => { el._goal = tgtOf(el); });
snStats.classList.add('is-on');
ensureNums();
}
function statsLeave() {
clearTimeout(leaveTimer);
leaveTimer = setTimeout(() => {
statNums.forEach((el) => { el._goal = 0; });
snStats.classList.remove('is-on');
ensureNums();
}, 140);
}
if (reduceMotion) {
statNums.forEach((el) => { el._val = el._goal = tgtOf(el); el.textContent = fmtStr(el, el._val); });
snStats.classList.add('is-on');
} else if ('IntersectionObserver' in window) {
const so = new IntersectionObserver((entries) => {
entries.forEach((en) => { if (en.isIntersecting) statsEnter(); else statsLeave(); });
}, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
so.observe(snStats);
} else {
statNums.forEach((el) => { el._val = el._goal = tgtOf(el); el.textContent = fmtStr(el, el._val); });
snStats.classList.add('is-on');
}
}
if ('IntersectionObserver' in window && !reduceMotion) {
const tracked = $$('#world, #nations, #sponsor, #features, #compat, #killboard, #roadmap, #rules, #faq');
const navLinks = $$('.desktop-nav a, .mobile-menu a');
const rulesTitle = $('.rules-title');
const navObserver = new IntersectionObserver((entries) => {
entries.forEach((entry) => {
if (!entry.isIntersecting) return;
const target = '#' + entry.target.id;
navLinks.forEach((link) => link.classList.toggle('is-active', link.getAttribute('href') === target));
});
}, { rootMargin: '-42% 0px -48% 0px', threshold: 0 });
tracked.forEach((s) => navObserver.observe(s));
const markerObserver = new IntersectionObserver((entries) => {
entries.forEach((entry) => rulesTitle.classList.toggle('is-marked', entry.isIntersecting));
}, { rootMargin: '-38% 0px -38% 0px', threshold: 0 });
markerObserver.observe(rulesTitle);
} else {
$('.rules-title').classList.add('is-marked');
}
const sky = { cssW: 0, cssH: 0, staticLayer: null, stars: [], parts: [], shots: [], lastSpawn: 0, on: false };
function buildStarField() {
sky.stars = Array.from({ length: 92 }, (_, i) => ({
fx: seeded(i + 1), fy: seeded(i + 23), size: 1 + Math.floor(seeded(i + 67) * 3),
alpha: 0.24 + seeded(i + 91) * 0.66, phase: seeded(i + 47) * Math.PI * 2, speed: 0.4 + seeded(i + 113) * 1.6
}));
sky.parts = Array.from({ length: 16 }, (_, i) => ({
fx: seeded(i + 200), fy: seeded(i + 230) * 0.58 + 0.08, size: 2 + seeded(i + 260) * 2.5,
alpha: 0.1 + seeded(i + 290) * 0.18, phase: seeded(i + 320) * Math.PI * 2,
driftX: 0.012 + seeded(i + 350) * 0.025, driftY: 0.008 + seeded(i + 380) * 0.018, pulseSpeed: 0.3 + seeded(i + 410) * 0.8
}));
}
function buildSkyStatic() {
const layer = document.createElement('canvas');
layer.width = skyCanvas.width; layer.height = skyCanvas.height;
const c = layer.getContext('2d');
const ratio = Math.min(window.devicePixelRatio || 1, 2);
c.setTransform(ratio, 0, 0, ratio, 0, 0);
const w = sky.cssW, h = sky.cssH;
const g = c.createLinearGradient(0, 0, 0, h);
g.addColorStop(0, '#05070d'); g.addColorStop(0.58, '#081321'); g.addColorStop(1, '#11130f');
c.fillStyle = g; c.fillRect(0, 0, w, h);
const horizon = h * 0.72;
const rg = c.createRadialGradient(w * 0.5, horizon, 0, w * 0.5, horizon, w * 0.62);
rg.addColorStop(0, 'rgba(255,176,92,0.10)'); rg.addColorStop(0.5, 'rgba(255,150,80,0.04)'); rg.addColorStop(1, 'rgba(255,150,80,0)');
c.fillStyle = rg; c.fillRect(0, 0, w, h);
polygon(c, [
{ x: 0, y: horizon }, { x: w * 0.14, y: horizon - 70 }, { x: w * 0.3, y: horizon - 22 },
{ x: w * 0.45, y: horizon - 98 }, { x: w * 0.62, y: horizon - 28 }, { x: w * 0.8, y: horizon - 82 },
{ x: w, y: horizon - 24 }, { x: w, y: h }, { x: 0, y: h }
], 'rgba(49, 69, 44, 0.33)');
polygon(c, [
{ x: 0, y: horizon + 34 }, { x: w * 0.22, y: horizon - 12 }, { x: w * 0.42, y: horizon + 28 },
{ x: w * 0.66, y: horizon - 4 }, { x: w, y: horizon + 40 }, { x: w, y: h }, { x: 0, y: h }
], 'rgba(18, 31, 24, 0.72)');
c.fillStyle = 'rgba(4, 7, 9, 0.56)';
c.fillRect(0, horizon + 62, w, h - horizon);
sky.staticLayer = layer;
}
function sizeSky() { const f = fitCanvas(skyCanvas); sky.cssW = f.w; sky.cssH = f.h; buildSkyStatic(); }
function drawSkyFrame(now) {
if (!sky.staticLayer) return;
const w = sky.cssW, h = sky.cssH;
skyCtx.drawImage(sky.staticLayer, 0, 0, w, h);
const gridOffset = (window.scrollY * 0.035) % 48;
skyCtx.fillStyle = 'rgba(255, 245, 216, 0.035)';
for (let x = -48; x < w + 48; x += 48) skyCtx.fillRect(x, 0, 1, h);
for (let y = -48 + gridOffset; y < h; y += 48) skyCtx.fillRect(0, y, w, 1);
const t = now * 0.001;
const scrollY = window.scrollY;
for (const s of sky.stars) {
const x = s.fx * w;
const y = s.fy * h * 0.72 - scrollY * 0.018;
if (y < -8 || y > h * 0.8) continue;
const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
const a = s.alpha * (0.35 + 0.65 * tw);
skyCtx.fillStyle = 'rgba(255, 241, 190, ' + a.toFixed(3) + ')';
skyCtx.fillRect(Math.round(x), Math.round(y), s.size, s.size);
}
for (const p of sky.parts) {
const px = (p.fx + Math.sin(t * p.driftX + p.phase) * 0.06) * w;
const py = (p.fy + Math.cos(t * p.driftY + p.phase * 1.3) * 0.04) * h;
if (py < 0 || py > h * 0.72) continue;
const pulse = 0.5 + 0.5 * Math.sin(t * p.pulseSpeed + p.phase);
const a = p.alpha * (0.25 + 0.75 * pulse);
const s = p.size * (0.7 + 0.3 * pulse);
skyCtx.fillStyle = 'rgba(255, 214, 120, ' + (a * 0.2).toFixed(3) + ')';
skyCtx.fillRect(px - s * 2, py - s * 2, s * 4, s * 4);
skyCtx.fillStyle = 'rgba(255, 232, 160, ' + a.toFixed(3) + ')';
skyCtx.fillRect(px - s * 0.5, py - s * 0.5, s, s);
}
if (!reduceMotion) {
if (t - sky.lastSpawn > 1.5 && Math.random() < 0.006) {
sky.lastSpawn = t;
sky.shots.push({ sx: Math.random() * 0.75 + 0.25, sy: Math.random() * 0.25, dx: -0.3 - Math.random() * 0.3, dy: 0.15 + Math.random() * 0.2, birth: t, dur: 1 + Math.random() * 0.8 });
}
for (let i = sky.shots.length - 1; i >= 0; i--) {
const st = sky.shots[i]; const age = t - st.birth; const pr = age / st.dur;
if (pr >= 1) { sky.shots.splice(i, 1); continue; }
const ease = (1 - pr) * (1 - pr);
const cx = st.sx + st.dx * age, cy = st.sy + st.dy * age;
const hx = cx * w, hy = cy * h * 0.72 - scrollY * 0.018;
const tx = (cx - st.dx * 0.35 * ease) * w, ty = (cy - st.dy * 0.35 * ease) * h * 0.72 - scrollY * 0.018;
const gr = skyCtx.createLinearGradient(tx, ty, hx, hy);
gr.addColorStop(0, 'rgba(255, 235, 170, 0)'); gr.addColorStop(1, 'rgba(255, 245, 210, ' + ease.toFixed(2) + ')');
skyCtx.strokeStyle = gr; skyCtx.lineWidth = 1.8;
skyCtx.beginPath(); skyCtx.moveTo(tx, ty); skyCtx.lineTo(hx, hy); skyCtx.stroke();
skyCtx.fillStyle = 'rgba(255, 255, 255, ' + ease.toFixed(2) + ')';
skyCtx.beginPath(); skyCtx.arc(hx, hy, 1.5, 0, 6.283); skyCtx.fill();
}
}
}
function setSkyActive(on) {
if (on && !reduceMotion && !sky.on) { sky.on = true; frameTasks.add(drawSkyFrame); kickFrame(); }
else if (!on && sky.on) { sky.on = false; frameTasks.delete(drawSkyFrame); }
}
let heroVisible = true;
if ('IntersectionObserver' in window) {
new IntersectionObserver((es) => { es.forEach((e) => {
heroVisible = e.isIntersecting;
setSkyActive(e.isIntersecting);
if (e.isIntersecting && village.target > 0.02 && !reduceMotion) startVillageAnim(0);
}); }, { threshold: 0 }).observe(hero);
}
const kbCanvas = $('#kbCanvas');
const kbCtx = kbCanvas.getContext('2d');
const kbSection = $('.killboard-section');
const embers = { cssW: 0, cssH: 0, on: false, list: Array.from({ length: 70 }, (_, i) => ({
x: seeded(i + 900), y: seeded(i + 930), s: 1 + seeded(i + 960) * 2.4,
vy: 0.2 + seeded(i + 990) * 0.6, a: 0.12 + seeded(i + 1050) * 0.45,
ph: seeded(i + 1080) * 6.28, gold: seeded(i + 1110) < 0.65
})) };
function sizeEmbers() { const f = fitCanvas(kbCanvas); embers.cssW = f.w; embers.cssH = f.h; }
function drawEmbersFrame(now) {
const w = embers.cssW, h = embers.cssH; if (!w) return;
kbCtx.clearRect(0, 0, w, h);
const t = now * 0.001;
for (const e of embers.list) {
e.y -= e.vy * 0.0016; e.x += Math.sin(t * 0.5 + e.ph) * 0.0004;
if (e.y < -0.02) { e.y = 1.02; e.x = Math.abs(seeded(Math.floor(t * 50) + e.ph * 100)) % 1; }
const px = e.x * w, py = e.y * h;
const tw = 0.5 + 0.5 * Math.sin(t * 2 + e.ph);
const a = e.a * (0.4 + 0.6 * tw);
const base = e.gold ? '255,198,82' : '224,90,62';
kbCtx.fillStyle = 'rgba(' + base + ',' + (a * 0.25).toFixed(3) + ')';
kbCtx.fillRect(px - e.s, py - e.s, e.s * 3, e.s * 3);
kbCtx.fillStyle = 'rgba(' + base + ',' + a.toFixed(3) + ')';
kbCtx.fillRect(px, py, e.s, e.s);
}
}
function setEmbersActive(on) {
if (on && !reduceMotion && !embers.on) { embers.on = true; frameTasks.add(drawEmbersFrame); kickFrame(); }
else if (!on && embers.on) { embers.on = false; frameTasks.delete(drawEmbersFrame); }
}
let kbVisible = false;
if ('IntersectionObserver' in window && kbSection) {
new IntersectionObserver((es) => { es.forEach((e) => { kbVisible = e.isIntersecting; setEmbersActive(e.isIntersecting); }); }, { threshold: 0 }).observe(kbSection);
}
const village = { cssW: 0, cssH: 0, night: 0, target: 0, animUntil: 0, taskOn: false, sunG: null };
const waves = [];
const PAL = {
grass: [
{ top: ['#91c94d', '#46688a'], left: ['#4e812d', '#2c4763'], right: ['#376827', '#203750'] },
{ top: ['#7fb840', '#3d5d7d'], left: ['#46792b', '#273f58'], right: ['#315e23', '#1b2f45'] },
{ top: ['#a3d95a', '#527495'], left: ['#5b9131', '#33506e'], right: ['#416c27', '#25405c'] }
],
wood: { top: ['#b9783e', '#5c4634'], left: ['#8e552d', '#443327'], right: ['#684020', '#33261d'] },
roof: { top: ['#8e4728', '#4a2f26'], left: ['#a75b2d', '#5a3527'], right: ['#5b2b1d', '#331d17'] },
roofLight: { top: ['#a7552c', '#553327'], left: ['#bf6b32', '#63402c'], right: ['#6d3020', '#3a231a'] },
bark: { top: ['#815126', '#463226'], left: ['#663a20', '#36251c'], right: ['#4a2a18', '#281b14'] },
leaves: { top: ['#74b740', '#2f4f5e'], left: ['#3e7c2a', '#223c4a'], right: ['#2b6023', '#182d3a'] },
leavesLight: { top: ['#91ce52', '#3a5c6b'], left: ['#4f9132', '#2b4655'], right: ['#386d27', '#1f3542'] },
stem: { top: ['#5a9a3d', '#2c4a56'], left: ['#31672d', '#203844'], right: ['#245324', '#162a36'] },
flowerY: { top: ['#ffe37b', '#8a7a4e'], left: ['#d89a35', '#6e5230'], right: ['#a76525', '#54402a'] },
flowerW: { top: ['#fff5cf', '#97a0b0'], left: ['#d9dfb9', '#7c8595'], right: ['#aebf95', '#616b7c'] }
};
const BANNER_PAL = {
crimson: { top: ['#e0564a', '#8a2f27'], left: ['#b03330', '#66221e'], right: ['#8a2422', '#4a1a19'] },
azure: { top: ['#5b95f5', '#33549f'], left: ['#3d6fd0', '#253f7d'], right: ['#2c55a8', '#1a2d5e'] },
verdant: { top: ['#5cb563', '#2f6b3a'], left: ['#3d8a44', '#22512c'], right: ['#2c6b33', '#183c20'] }
};
const pairIds = new WeakMap();
let pairSeq = 0;
const palCache = new Map();
const pal = (p) => {
let id = pairIds.get(p);
if (id === undefined) { id = ++pairSeq; pairIds.set(p, id); }
const q = (village.night * 1000) | 0;
const k = id + '|' + q;
let v = palCache.get(k);
if (v === undefined) {
if (palCache.size > 2500) palCache.clear();
v = {
top: mixHex(p.top[0], p.top[1], village.night),
left: mixHex(p.left[0], p.left[1], village.night),
right: mixHex(p.right[0], p.right[1], village.night)
};
palCache.set(k, v);
}
return v;
};
const moonSprite = document.createElement('canvas');
(function buildMoonSprite() { const s = 72; moonSprite.width = s; moonSprite.height = s; const c = moonSprite.getContext('2d'); drawPixelCrescent(c, s / 2, s / 2, s * 0.62); })();
const sunSprite = document.createElement('canvas');
(function buildSunSprite() {
const grid = [
'....R......',
'.R.......R.',
'...MMMMM...',
'..MMMMMMM..',
'R.MMHHMMM.R',
'..MMHMMMM..',
'R.DDDDDDD.R',
'..DDDDDDD..',
'...DDDDD...',
'.R.......R.',
'....R......'
];
const sunPal = { M: '#ffe07a', H: '#fff6c0', D: '#f7b733', R: '#f0941e' };
const cell = 8, rows = grid.length, cols = grid[0].length;
sunSprite.width = cols * cell; sunSprite.height = rows * cell;
const c = sunSprite.getContext('2d');
for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
const ch = grid[y][x]; const fill = sunPal[ch]; if (!fill) continue;
c.fillStyle = fill; c.fillRect(x * cell, y * cell, cell, cell);
}
})();
function sizeVillage() { const f = fitCanvas(villageCanvas); village.cssW = f.w; village.cssH = f.h; village.sunG = null; }
function drawVillage(now) {
const w = village.cssW, h = village.cssH; if (!w) return;
const ctx = villageCtx;
const n = village.night;
const t = (now || 0) * 0.001;
const skyG = ctx.createLinearGradient(0, 0, 0, h);
skyG.addColorStop(0, mixC('#b9dff0', '#070d26', n));
skyG.addColorStop(0.55, mixC('#f3ddb3', '#141f47', n));
skyG.addColorStop(1, mixC('#bbcd70', '#1d2f52', n));
ctx.fillStyle = skyG;
ctx.fillRect(0, 0, w, h);
if (n > 0.02) {
for (let k = 0; k < 40; k++) {
const sx = seeded(k + 501) * w;
const sy = seeded(k + 541) * h * 0.42;
const tw = 0.5 + 0.5 * Math.sin(t * (0.6 + seeded(k + 581)) + k);
ctx.fillStyle = 'rgba(255,242,200,' + (n * (0.25 + 0.55 * tw) * (0.4 + 0.6 * seeded(k + 621))).toFixed(3) + ')';
const sz = 1 + Math.floor(seeded(k + 661) * 2);
ctx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
}
}
const sunSize = Math.max(22, w * 0.09);
const sunX = w * 0.78, sunY = h * 0.16;
if (n < 0.98) {
ctx.globalAlpha = 1 - n;
const sGlowR = sunSize * 2.4;
if (!village.sunG) {
const sg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sGlowR);
sg.addColorStop(0, 'rgba(255,240,160,0.55)');
sg.addColorStop(0.32, 'rgba(255,214,90,0.30)');
sg.addColorStop(0.7, 'rgba(255,196,70,0.10)');
sg.addColorStop(1, 'rgba(255,190,60,0)');
village.sunG = sg;
}
ctx.fillStyle = village.sunG;
ctx.beginPath(); ctx.arc(sunX, sunY, sGlowR, 0, Math.PI * 2); ctx.fill();
const drawSz = sunSize * 1.5;
ctx.imageSmoothingEnabled = false;
ctx.drawImage(sunSprite, sunX - drawSz / 2, sunY - drawSz / 2, drawSz, drawSz);
ctx.globalAlpha = 1;
}
if (n > 0.02) {
const moonX = w * 0.78, moonY = h * 0.16;
const pulse = reduceMotion ? 0.5 : (0.5 + 0.5 * Math.sin(t * 1.6));
const mGlowR = sunSize * 1.5 * (1.4 + pulse * 0.45);
const mGa = n * (0.20 + pulse * 0.16);
ctx.fillStyle = moonGlowGrad(ctx, moonX, moonY, mGlowR, mGa);
ctx.beginPath(); ctx.arc(moonX, moonY, mGlowR, 0, Math.PI * 2); ctx.fill();
ctx.globalAlpha = n;
ctx.drawImage(moonSprite, moonX - sunSize * 0.75, moonY - sunSize * 0.75, sunSize * 1.5, sunSize * 1.5);
ctx.globalAlpha = 1;
}
ctx.globalAlpha = 0.2 + n * 0.18;
polygon(ctx, [
{ x: 0, y: h * 0.5 }, { x: w * 0.2, y: h * 0.39 }, { x: w * 0.42, y: h * 0.49 },
{ x: w * 0.63, y: h * 0.36 }, { x: w, y: h * 0.5 }, { x: w, y: h }, { x: 0, y: h }
], mixC('#5a7443', '#16234a', n));
ctx.globalAlpha = 1;
const unit = Math.max(26, Math.min(w / 10.4, h / 8.2));
const centerX = w * 0.5;
const baseY = h * 0.49;
const project = (i, j, z) => ({ x: centerX + (i - j) * unit * 0.55, y: baseY + (i + j) * unit * 0.285 - z * unit * 0.61 });
const fillPoly = (pts, color) => polygon(ctx, pts, color);
const cube = (i, j, z, sx, sy, sz, colors) => {
const topA = project(i, j, z + sz);
const topB = project(i + sx, j, z + sz);
const topC = project(i + sx, j + sy, z + sz);
const topD = project(i, j + sy, z + sz);
const lowB = project(i + sx, j, z);
const lowC = project(i + sx, j + sy, z);
const lowD = project(i, j + sy, z);
fillPoly([topB, topC, lowC, lowB], colors.right);
fillPoly([topD, topC, lowC, lowD], colors.left);
fillPoly([topA, topB, topC, topD], colors.top);
};
const plane = (i, j, z, sx, sy, color) => fillPoly([project(i, j, z), project(i + sx, j, z), project(i + sx, j + sy, z), project(i, j + sy, z)], color);
const faceOnIPts = (i, j, z, sx, sy, y0, y1, z0, z1) => [
project(i + sx, j + sy * y0, z + z0), project(i + sx, j + sy * y1, z + z0),
project(i + sx, j + sy * y1, z + z1), project(i + sx, j + sy * y0, z + z1)
];
const glowAt = (pts, scale, hex, a) => {
let cx = 0, cy = 0, maxd = 0;
pts.forEach((p) => { cx += p.x; cy += p.y; });
cx /= pts.length; cy /= pts.length;
pts.forEach((p) => { const d = Math.hypot(p.x - cx, p.y - cy); if (d > maxd) maxd = d; });
const r = maxd * scale;
ctx.fillStyle = glowGrad(ctx, cx, cy, r, hex, a);
ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
};
const terrain = [];
const map = new Map();
for (let i = 0; i < 8; i += 1) {
for (let j = 0; j < 8; j += 1) {
const dx = i - 3.5;
const dy = j - 3.5;
const distance = dx * dx * 0.9 + dy * dy * 1.08;
if (distance > 15.9) continue;
const raised = distance < 4.7 ? 0.24 : (distance < 9.4 ? 0.1 : 0);
const depth = 0.84 + (distance > 11.8 ? 0.14 : 0);
const tile = { i, j, top: raised, depth, key: i + ':' + j };
terrain.push(tile);
map.set(tile.key, tile);
}
}
if (waves.length > 0) {
const nowMs = now || performance.now();
while (waves.length > 0 && (nowMs - waves[0].start) * 0.001 > 3.2) waves.shift();
terrain.forEach((tt) => {
let offset = 0;
waves.forEach((wave) => {
const elapsed = (nowMs - wave.start) * 0.001;
const di = tt.i + 0.5 - wave.originI;
const dj = tt.j + 0.5 - wave.originJ;
const dist = Math.sqrt(di * di + dj * dj);
const delay = dist * 0.18;
const localT = elapsed - delay;
if (localT < 0) return;
const amplitude = 0.32 * Math.exp(-localT * 1.4);
offset += Math.sin(localT * 7) * amplitude;
});
tt.top += offset;
});
}
terrain.sort((a, b) => (a.i + a.j) - (b.i + b.j)).forEach((tile) => {
const palette = pal(PAL.grass[(tile.i * 3 + tile.j * 5) % PAL.grass.length]);
cube(tile.i, tile.j, tile.top - tile.depth, 1, 1, tile.depth, palette);
});
const tile = (i, j) => map.get(i + ':' + j) || { top: 0 };
const at = (i, j) => tile(i, j).top;
const waterA = mixC('#93dce4', '#2b4d78', n);
const waterB = mixC('#66c3d3', '#234067', n);
[[3, 3], [4, 3], [3, 4]].forEach(([i, j], index) => {
plane(i + 0.1, j + 0.1, at(i, j) + 0.018, 0.8, 0.8, index === 1 ? waterB : waterA);
const sparkle = project(i + 0.42, j + 0.35, at(i, j) + 0.025);
const sa = (1 - n) * 0.45 + n * 0.3;
ctx.fillStyle = 'rgba(255,255,255,' + sa.toFixed(3) + ')';
ctx.fillRect(sparkle.x - unit * 0.08, sparkle.y - 1, unit * 0.17, 2);
});
const pathA = mixC('#ddb967', '#6b5a44', n);
const pathB = mixC('#cfa652', '#5d4e3c', n);
[[2, 5], [3, 5], [4, 4], [5, 3], [5, 2]].forEach(([i, j], index) => plane(i + 0.11, j + 0.11, at(i, j) + 0.019, 0.78, 0.78, index % 2 ? pathB : pathA));
const plotC = mixC('#d9b15d', '#63543f', n);
[[1, 4], [2, 3], [5, 4], [6, 3]].forEach(([i, j]) => plane(i + 0.23, j + 0.23, at(i, j) + 0.02, 0.54, 0.54, plotC));
const wood = pal(PAL.wood);
const roof = pal(PAL.roof);
const roofLight = pal(PAL.roofLight);
const bark = pal(PAL.bark);
const leaves = pal(PAL.leaves);
const leavesLight = pal(PAL.leavesLight);
const windowColor = mixC('#ffd56a', '#ffe9a0', n);
const doorColor = mixC('#42271a', '#241a16', n);
const glows = [];
const drawCabin = (i, j, scale) => {
const ground = at(Math.floor(i), Math.floor(j));
const sx = 1.05 * scale;
const sy = 0.96 * scale;
const bodyHeight = 0.92 * scale;
cube(i, j, ground, sx, sy, bodyHeight, wood);
const doorPts = [
project(i + sx * 0.24, j + sy, ground + 0.04), project(i + sx * 0.54, j + sy, ground + 0.04),
project(i + sx * 0.54, j + sy, ground + bodyHeight * 0.72), project(i + sx * 0.24, j + sy, ground + bodyHeight * 0.72)
];
fillPoly(doorPts, doorColor);
const winPts = faceOnIPts(i, j, ground, sx, sy, 0.56, 0.78, bodyHeight * 0.42, bodyHeight * 0.69);
fillPoly(winPts, windowColor);
if (n > 0.03) glows.push({ pts: winPts, scale: 2.4, hex: '#ffc45a', a: 0.5 * n });
cube(i - 0.14 * scale, j - 0.14 * scale, ground + bodyHeight, sx + 0.28 * scale, sy + 0.28 * scale, 0.22 * scale, roof);
cube(i + 0.05 * scale, j + 0.05 * scale, ground + bodyHeight + 0.22 * scale, sx * 0.72, sy * 0.72, 0.2 * scale, roofLight);
cube(i + 0.24 * scale, j + 0.24 * scale, ground + bodyHeight + 0.42 * scale, sx * 0.37, sy * 0.37, 0.16 * scale, roof);
cube(i + sx * 0.68, j + sy * 0.14, ground + bodyHeight + 0.42 * scale, 0.15 * scale, 0.15 * scale, 0.5 * scale, bark);
};
const drawTree = (i, j, scale) => {
const ground = at(Math.floor(i), Math.floor(j));
cube(i + 0.44 * scale, j + 0.44 * scale, ground, 0.14 * scale, 0.14 * scale, 0.9 * scale, bark);
cube(i + 0.16 * scale, j + 0.16 * scale, ground + 0.62 * scale, 0.7 * scale, 0.7 * scale, 0.25 * scale, leaves);
cube(i + 0.25 * scale, j + 0.25 * scale, ground + 0.87 * scale, 0.52 * scale, 0.52 * scale, 0.26 * scale, leavesLight);
cube(i + 0.34 * scale, j + 0.34 * scale, ground + 1.1 * scale, 0.34 * scale, 0.34 * scale, 0.24 * scale, leaves);
};
const drawFlower = (i, j, blossom, scale) => {
const ground = at(Math.floor(i), Math.floor(j));
const stem = pal(PAL.stem);
cube(i + 0.46 * scale, j + 0.46 * scale, ground, 0.08 * scale, 0.08 * scale, 0.6 * scale, stem);
cube(i + 0.31 * scale, j + 0.31 * scale, ground + 0.56 * scale, 0.36 * scale, 0.36 * scale, 0.2 * scale, pal(blossom));
};
const drawBanner = (i, j, kind) => {
const ground = at(Math.floor(i), Math.floor(j));
const colors = pal(BANNER_PAL[kind]);
cube(i + 0.46, j + 0.46, ground, 0.08, 0.08, 1.42, bark);
const sway = reduceMotion ? 0 : Math.sin(t * 1.6 + i * 2.3 + j) * 0.02;
cube(i + 0.22 + sway, j + 0.44, ground + 0.8, 0.52, 0.06, 0.56, colors);
};
[
{ i: 1, j: 1, draw: () => drawTree(1, 1, 1.0) },
{ i: 6, j: 1, draw: () => drawBanner(6, 1, 'verdant') },
{ i: 6, j: 2, draw: () => drawTree(6, 2, 0.72) },
{ i: 2, j: 2, draw: () => drawBanner(2, 2, 'crimson') },
{ i: 4, j: 1, draw: () => drawCabin(4, 1, 1.05) },
{ i: 1, j: 5, draw: () => drawCabin(1, 5, 0.76) },
{ i: 1, j: 3, draw: () => drawFlower(1, 3, PAL.flowerW, 0.78) },
{ i: 2, j: 6, draw: () => drawFlower(2, 6, PAL.flowerY, 0.9) },
{ i: 3, j: 6, draw: () => drawBanner(3, 6, 'azure') },
{ i: 4, j: 6, draw: () => drawFlower(4, 6, PAL.flowerW, 0.82) },
{ i: 6, j: 4, draw: () => drawFlower(6, 4, PAL.flowerY, 0.8) },
{ i: 6, j: 5, draw: () => drawTree(6, 5, 0.62) }
].sort((a, b) => (a.i + a.j) - (b.i + b.j)).forEach((item) => item.draw());
if (n > 0.02) {
ctx.fillStyle = 'rgba(10,16,44,' + (0.24 * n).toFixed(3) + ')';
ctx.fillRect(0, 0, w, h);
}
glows.forEach((g) => glowAt(g.pts, g.scale, g.hex, g.a));
if (n > 0.03) {
for (let f = 0; f < 9; f++) {
const bx = (seeded(f + 701) + Math.sin(t * (0.25 + seeded(f + 731) * 0.4) + f * 2.1) * 0.05) * w;
const by = h * (0.45 + seeded(f + 761) * 0.3) + Math.cos(t * (0.4 + seeded(f + 791) * 0.5) + f) * 10;
const pulse = 0.5 + 0.5 * Math.sin(t * (1.2 + seeded(f + 821)) + f * 1.7);
const a = n * (0.25 + 0.5 * pulse);
ctx.fillStyle = 'rgba(255,214,110,' + (a * 0.25).toFixed(3) + ')';
ctx.fillRect(bx - 3, by - 3, 7, 7);
ctx.fillStyle = 'rgba(255,240,180,' + a.toFixed(3) + ')';
ctx.fillRect(bx, by, 2, 2);
}
}
ctx.fillStyle = 'rgba(255,255,255,0.16)';
ctx.fillRect(0, 0, w, 4);
ctx.fillStyle = 'rgba(55,88,43,0.22)';
ctx.fillRect(0, h - 7, w, 7);
}
function villageTask(now) {
let needMore = false;
if (Math.abs(village.target - village.night) > 0.005) { village.night += (village.target - village.night) * 0.09; needMore = true; }
else village.night = village.target;
if (waves.length) needMore = true;
if (now < village.animUntil) needMore = true;
if (village.target > 0.02 && heroVisible && !reduceMotion) needMore = true;
drawVillage(now);
if (!needMore) { frameTasks.delete(villageTask); village.taskOn = false; }
}
function startVillageAnim(ms) {
village.animUntil = Math.max(village.animUntil, performance.now() + (ms || 0));
if (!village.taskOn) { village.taskOn = true; frameTasks.add(villageTask); kickFrame(); }
}
function setNight(target) {
village.target = target;
if (reduceMotion) { village.night = target; drawVillage(performance.now()); return; }
startVillageAnim(9000);
}
modeToggle.addEventListener('click', () => {
const toNight = modeToggle.getAttribute('aria-pressed') !== 'true';
modeToggle.setAttribute('aria-pressed', String(toNight));
modeToggle.setAttribute('aria-label', toNight ? 'Switch preview to day mode' : 'Switch preview to night mode');
modeToggle.querySelector('.mode-toggle__label').textContent = toNight ? 'After hours' : 'Day';
worldWindow.classList.toggle('is-night', toNight);
sceneTime.textContent = toNight ? 'Torches lit · after hours' : 'Season 2 · live now';
sceneMood.textContent = toNight ? 'The war sleeps lightly' : 'Nations at war';
setNight(toNight ? 1 : 0);
});
if (!reduceMotion) {
villageCanvas.addEventListener('click', (e) => {
const rect = villageCanvas.getBoundingClientRect();
const w = rect.width;
const h = rect.height;
const clickX = e.clientX - rect.left;
const clickY = e.clientY - rect.top;
const unit = Math.max(26, Math.min(w / 10.4, h / 8.2));
const cX = w * 0.5;
const bY = h * 0.49;
const dx = (clickX - cX) / (unit * 0.55);
const dy = (clickY - bY) / (unit * 0.285);
let oi = (dx + dy) / 2;
let oj = (dy - dx) / 2;
const di = oi - 3.5;
const dj = oj - 3.5;
const r = Math.sqrt(di * di + dj * dj);
if (r > 3.8) { oi = 3.5 + (di / r) * 3.8; oj = 3.5 + (dj / r) * 3.8; }
waves.push({ originI: oi, originJ: oj, start: performance.now() });
startVillageAnim(0);
});
}
document.addEventListener('keydown', (e) => {
if (e.key && e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) {
const t = e.target;
if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
if (modeToggle) modeToggle.click();
}
});
const SEASON2_START = new Date(2026, 6, 21, 0, 0, 0).getTime();
const liveWraps = $$('[data-livecount]');
const pad = (n) => String(n).padStart(2, '0');
function updateLiveCount() {
let diff = Date.now() - SEASON2_START;
diff = Math.max(0, diff);
const d = Math.floor(diff / 86400000);
const h = Math.floor(diff / 3600000) % 24;
const m = Math.floor(diff / 60000) % 60;
const s = Math.floor(diff / 1000) % 60;
const vals = { days: pad(d), hrs: pad(h), min: pad(m), sec: pad(s) };
liveWraps.forEach((wrap) => {
$$('[data-unit]', wrap).forEach((el) => {
const v = vals[el.dataset.unit];
if (el.textContent !== v) {
el.textContent = v;
if (!reduceMotion) { el.classList.remove('is-ticking'); void el.offsetWidth; el.classList.add('is-ticking'); }
}
});
});
}
updateLiveCount();
(function liveLoop() {
setTimeout(() => { updateLiveCount(); liveLoop(); }, 1000 - (Date.now() % 1000) + 20);
})();
function updateSeasonDay() {
const day = Math.max(1, Math.floor((Date.now() - SEASON2_START) / 86400000) + 1);
const label = 'Day ' + pad(day);
$$('.js-season-day').forEach((el) => { el.textContent = label; });
}
updateSeasonDay();
const spark = { cssW: 0, cssH: 0, ctx: null, hist: new Array(56).fill(20) };
function sizeSpark() { const c = $('#tpsSpark'); if (!c) return; const f = fitCanvas(c); spark.cssW = f.w; spark.cssH = f.h; spark.ctx = f.ctx; }
function drawSpark() {
if (!spark.ctx) return;
const ctx = spark.ctx, w = spark.cssW, h = spark.cssH;
ctx.clearRect(0, 0, w, h);
const min = 19.78, max = 20.04;
const padY = 6;
const yFor = (v) => padY + (1 - (v - min) / (max - min)) * (h - padY * 2);
ctx.strokeStyle = 'rgba(255,245,216,0.10)';
ctx.lineWidth = 1;
ctx.beginPath(); ctx.moveTo(0, yFor(20)); ctx.lineTo(w, yFor(20)); ctx.stroke();
const n = spark.hist.length;
const step = w / (n - 1);
const grad = ctx.createLinearGradient(0, 0, 0, h);
grad.addColorStop(0, 'rgba(255,198,82,0.28)');
grad.addColorStop(1, 'rgba(255,198,82,0)');
ctx.beginPath();
ctx.moveTo(0, h);
spark.hist.forEach((v, i) => ctx.lineTo(i * step, yFor(v)));
ctx.lineTo(w, h); ctx.closePath();
ctx.fillStyle = grad; ctx.fill();
ctx.beginPath();
spark.hist.forEach((v, i) => { const x = i * step, y = yFor(v); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
ctx.strokeStyle = '#ffc652'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
const lx = (n - 1) * step, ly = yFor(spark.hist[n - 1]);
ctx.fillStyle = '#a5e8ae';
ctx.beginPath(); ctx.arc(lx, ly, 2.4, 0, 6.283); ctx.fill();
}
function tickTps() {
if (document.hidden) return;
const v = Math.random() < 0.32 ? 19.9 : 20.0;
spark.hist.push(v); spark.hist.shift();
const t = $('#tpsVal'); if (t) t.textContent = v.toFixed(1);
const s = $('#sparkNow'); if (s) s.textContent = v.toFixed(1);
drawSpark();
}
setInterval(tickTps, 2600);
if (finePointer && !reduceMotion) {
$$('.tilt').forEach((card) => {
card.addEventListener('pointermove', (e) => {
const r = card.getBoundingClientRect();
const px = (e.clientX - r.left) / r.width - 0.5;
const py = (e.clientY - r.top) / r.height - 0.5;
card.style.setProperty('--rx', (py * -6).toFixed(2) + 'deg');
card.style.setProperty('--ry', (px * 8).toFixed(2) + 'deg');
});
card.addEventListener('pointerleave', () => {
card.style.setProperty('--rx', '0deg');
card.style.setProperty('--ry', '0deg');
});
});
}
if (finePointer && !reduceMotion) {
$$('.magnetic').forEach((el) => {
el.addEventListener('pointermove', (e) => {
const r = el.getBoundingClientRect();
const dx = e.clientX - r.left - r.width / 2;
const dy = e.clientY - r.top - r.height / 2;
el.style.setProperty('--mag-x', (dx * 0.2).toFixed(1) + 'px');
el.style.setProperty('--mag-y', (dy * 0.26).toFixed(1) + 'px');
});
el.addEventListener('pointerleave', () => {
el.style.setProperty('--mag-x', '0px');
el.style.setProperty('--mag-y', '0px');
});
});
}
$$('.faq-item__q').forEach((btn) => {
btn.addEventListener('click', () => {
const item = btn.closest('.faq-item');
const open = item.classList.toggle('is-open');
btn.setAttribute('aria-expanded', String(open));
$$('.faq-item.is-open').forEach((other) => {
if (other !== item) { other.classList.remove('is-open'); other.querySelector('.faq-item__q').setAttribute('aria-expanded', 'false'); }
});
});
});
const notifyForm = $('#notifyForm');
if (notifyForm) {
const emailInput = $('#notifyEmail');
const msg = $('.notify-form__msg');
notifyForm.addEventListener('submit', (e) => {
e.preventDefault();
const v = emailInput.value.trim();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
msg.textContent = 'Enter a valid email — we only send one message when something big drops.';
msg.className = 'notify-form__msg is-error';
emailInput.classList.add('is-error');
emailInput.focus();
return;
}
notifyForm.classList.add('is-done');
showToast('You are on the list — see you out there.');
});
emailInput.addEventListener('input', () => { emailInput.classList.remove('is-error'); msg.textContent = ''; msg.className = 'notify-form__msg'; });
}
$$('.button--social').forEach((btn) => {
btn.addEventListener('click', (e) => {
const href = btn.getAttribute('href');
if (href && href.startsWith('http')) {
e.preventDefault();
window.open(href, '_blank', 'noopener');
}
btn.classList.add('is-pressed');
setTimeout(() => {
btn.classList.remove('is-pressed');
btn.classList.add('is-glowing');
setTimeout(() => btn.classList.remove('is-glowing'), 360);
}, 180);
});
});
const partnerChar = document.querySelector('.partner-char');
const partnerCode = document.querySelector('.partner-code');
const partnerCta = document.querySelector('.partner-cta');
function charReady() { return partnerChar && getComputedStyle(partnerChar).display !== 'none' && !reduceMotion; }
function playJump() {
if (!charReady()) return;
partnerChar.classList.remove('is-waving', 'is-jumping'); void partnerChar.offsetWidth; partnerChar.classList.add('is-jumping');
setTimeout(() => { if (partnerChar) partnerChar.classList.remove('is-jumping'); }, 800);
}
function playWave(done) {
if (!charReady()) { if (done) done(); return; }
partnerChar.classList.remove('is-jumping', 'is-waving'); void partnerChar.offsetWidth; partnerChar.classList.add('is-waving');
setTimeout(() => { if (partnerChar) partnerChar.classList.remove('is-waving'); if (done) done(); }, 1500);
}
if (partnerCode) partnerCode.addEventListener('click', playJump);
if (partnerCta) {
partnerCta.addEventListener('click', (e) => {
if (!charReady()) return;
e.preventDefault();
if (partnerCta.dataset.busy) return;
partnerCta.dataset.busy = '1';
const href = partnerCta.getAttribute('href');
playWave(() => { window.location.href = href; });
});
}
(function initQuiz() {
const quiz = $('#nationQuiz');
if (!quiz) return;
const steps = Array.from(quiz.querySelectorAll('.quiz__step'));
const result = quiz.querySelector('.quiz__result');
const progress = quiz.querySelector('.quiz__progress span');
const scores = { crimson: 0, azure: 0, verdant: 0 };
let idx = 0;
const META = {
crimson: { name: 'The Crimson Order', line: 'Strike first, strike clean. The Order values precision over numbers — you\'ll fit right in.' },
azure: { name: 'The Azure Pact', line: 'Nobody in blue stands alone. The Pact holds the line, and you hold it with them.' },
verdant: { name: 'The Verdant Swarm', line: 'Every loss becomes a lesson, every member a seed. The Swarm always comes back — and so do you.' }
};
function setProgress(p) { if (progress) progress.style.width = p + '%'; }
function showStep(i) {
steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
setProgress(Math.round((i / steps.length) * 100));
}
function showResult() {
let top = 'crimson', best = -1;
Object.keys(scores).forEach((k) => { if (scores[k] > best) { best = scores[k]; top = k; } });
const m = META[top];
const tag = result.querySelector('.quiz__result-tag');
tag.className = 'kb-ptag kb-ptag--' + top + ' quiz__result-tag';
tag.textContent = top;
result.querySelector('.quiz__result-name').textContent = m.name;
result.querySelector('.quiz__result-line').textContent = m.line;
steps.forEach((s) => s.classList.remove('is-active'));
result.hidden = false;
setProgress(100);
}
steps.forEach((step, i) => {
step.querySelectorAll('[data-pick]').forEach((btn) => {
btn.addEventListener('click', () => {
scores[btn.dataset.pick]++;
if (i < steps.length - 1) { idx = i + 1; showStep(idx); }
else showResult();
});
});
});
const retry = quiz.querySelector('.quiz__retry');
if (retry) retry.addEventListener('click', () => {
scores.crimson = scores.azure = scores.verdant = 0;
idx = 0; result.hidden = true; showStep(0);
});
showStep(0);
})();
const KB = {
players: [
{ n: 'VoidReaver', nat: 'crimson', k: 96, streak: 0 },
{ n: 'Nightfang_', nat: 'azure', k: 91, streak: 0 },
{ n: 'CreeperKing', nat: 'verdant', k: 87, streak: 0 },
{ n: 'EmberWitch', nat: 'crimson', k: 82, streak: 0 },
{ n: 'FrostByte', nat: 'azure', k: 78, streak: 0 },
{ n: 'SwampThingo', nat: 'verdant', k: 74, streak: 0 },
{ n: 'ObsidianOwl', nat: 'crimson', k: 70, streak: 0 },
{ n: 'PiglinPete', nat: 'verdant', k: 66, streak: 0 },
{ n: 'RedstoneRex', nat: 'azure', k: 63, streak: 0 },
{ n: 'GhastGoblin', nat: 'crimson', k: 59, streak: 0 }
],
total: 0, today: 0, streakBest: 3,
lastSorted: null, lastRanks: {}
};
KB.players.forEach((p) => { KB.total += p.k; });
KB.today = Math.floor(KB.total * 0.12);
const KB_WEAPONS = ['⚔', '', '💥', '', '', '☠', ''];
function pixelHead(canvas, name, nat) {
let seed = 2166136261;
for (let i = 0; i < name.length; i++) { seed ^= name.charCodeAt(i); seed = Math.imul(seed, 16777619) >>> 0; }
const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 16) / 32768; };
const S = 8;
canvas.width = S; canvas.height = S;
const ctx = canvas.getContext('2d');
const skins = ['#eec39a', '#dfa876', '#c98a55', '#b06f3f', '#8a5230'];
const hairs = ['#2b1c10', '#161616', '#4a2c14', '#6b4423', '#1f2733', '#5a1f1f'];
const skin = skins[(rnd() * skins.length) | 0];
const hair = hairs[(rnd() * hairs.length) | 0];
const dark = '#1c1c24';
const acc = { crimson: '#d94f43', azure: '#4f86e0', verdant: '#4fae57' }[nat] || '#d94f43';
const grid = [];
for (let y = 0; y < S; y++) { grid[y] = []; for (let x = 0; x < S; x++) grid[y][x] = skin; }
for (let x = 0; x < S; x++) { grid[0][x] = hair; if (rnd() < 0.85) grid[1][x] = hair; }
grid[2][0] = hair; grid[2][7] = hair;
if (rnd() < 0.5) grid[3][0] = hair;
if (rnd() < 0.5) grid[3][7] = hair;
for (let x = 1; x < 7; x++) grid[2][x] = acc;
grid[4][2] = dark; grid[4][5] = dark;
if (rnd() < 0.6) { grid[3][2] = hair; grid[3][5] = hair; }
grid[6][3] = dark; grid[6][4] = dark;
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { ctx.fillStyle = grid[y][x]; ctx.fillRect(x, y, 1, 1); }
}
function kbRowStep() { return window.innerWidth < 640 ? 54 : 60; }
const rowPool = new Map();
function makeRow(p) {
const el = document.createElement('div');
el.className = 'kb-row';
el.dataset.name = p.n;
el.innerHTML =
'<span class="kb-row__rank">4</span>' +
'<canvas class="kb-row__head" width="8" height="8" aria-hidden="true"></canvas>' +
'<span class="kb-row__meta"><b class="kb-row__name">' + p.n + '</b><i class="kb-ptag kb-ptag--' + p.nat + '">' + p.nat + '</i></span>' +
'<b class="kb-row__kills">0</b>' +
'<span class="kb-trend same">–</span>';
pixelHead(el.querySelector('canvas'), p.n, p.nat);
return el;
}
function renderRows(sorted, ranks, before) {
const container = $('#kbRows');
if (!container) return;
const step = kbRowStep();
const list = sorted.slice(3, 10);
container.style.height = (list.length * step) + 'px';
const inRows = new Set(list.map((p) => p.n));
rowPool.forEach((el, name) => {
if (!inRows.has(name)) {
el.style.opacity = '0';
setTimeout(() => { el.remove(); }, 420);
rowPool.delete(name);
}
});
list.forEach((p, idx) => {
let el = rowPool.get(p.n);
if (!el) {
el = makeRow(p);
el.style.opacity = '0';
container.appendChild(el);
rowPool.set(p.n, el);
requestAnimationFrame(() => { el.style.opacity = '1'; });
}
el.style.transform = 'translateY(' + (idx * step) + 'px)';
el.querySelector('.kb-row__rank').textContent = idx + 4;
const killsEl = el.querySelector('.kb-row__kills');
if (killsEl.textContent !== String(p.k)) killsEl.textContent = p.k;
const tr = el.querySelector('.kb-trend');
const b = before[p.n], a = ranks[p.n];
if (b == null) { tr.className = 'kb-trend same'; tr.textContent = '–'; }
else if (a < b) { tr.className = 'kb-trend up'; tr.textContent = '▲'; }
else if (a > b) { tr.className = 'kb-trend down'; tr.textContent = '▼'; }
else { tr.className = 'kb-trend same'; tr.textContent = '–'; }
});
}
function renderPodium(sorted) {
const top = sorted.slice(0, 3);
const slotEls = [$('#pod1'), $('#pod2'), $('#pod3')];
top.forEach((p, i) => {
const slot = slotEls[i];
if (!slot) return;
if (slot.dataset.name !== p.n) {
slot.dataset.name = p.n;
slot.classList.remove('swap'); void slot.offsetWidth; slot.classList.add('swap');
pixelHead(slot.querySelector('canvas'), p.n, p.nat);
slot.querySelector('.kb-pname').textContent = p.n;
const tag = slot.querySelector('.kb-ptag');
tag.className = 'kb-ptag kb-ptag--' + p.nat;
tag.textContent = p.nat;
}
const kEl = slot.querySelector('.kb-pkills b');
if (kEl.textContent !== String(p.k)) kEl.textContent = p.k;
});
}
function bumpKills(name) {
document.querySelectorAll('.kb-pkills b, .kb-row__kills').forEach((el) => {
const card = el.closest('[data-name]');
if (card && card.dataset.name === name) { el.classList.remove('kb-kills-bump'); void el.offsetWidth; el.classList.add('kb-kills-bump'); }
});
}
function addFeed(killer, victim, headDrop) {
const list = $('#kbFeedList');
if (!list) return;
const el = document.createElement('div');
el.className = 'kb-feed__item' + (headDrop ? ' head-drop' : '');
const w = KB_WEAPONS[(Math.random() * KB_WEAPONS.length) | 0];
el.innerHTML =
'<span class="kb-feed__killer kb-c--' + killer.nat + '">' + killer.n + '</span>' +
'<span class="kb-feed__w">' + w + '</span>' +
'<span class="kb-feed__victim kb-c--' + victim.nat + '">' + victim.n + '</span>' +
(headDrop ? '<span class="kb-feed__hd">HEAD</span>' : '');
list.prepend(el);
while (list.children.length > 8) list.lastChild.remove();
}
function updateKbStats() {
const t = $('#kbTotal'); if (t) t.textContent = KB.total.toLocaleString('en-US');
const td = $('#kbToday'); if (td) td.textContent = '+' + KB.today;
const onStreak = KB.players.filter((p) => p.streak >= 2).length;
const ks = $('#kbKillers'); if (ks) ks.textContent = onStreak;
const bs = $('#kbStreak'); if (bs) bs.textContent = KB.streakBest + 'x';
}
function kbTick() {
if (document.hidden || !kbVisible) return;
const sorted = [...KB.players].sort((a, b) => b.k - a.k);
const before = {};
sorted.forEach((p, i) => { before[p.n] = i; });
const killer = sorted[Math.floor(Math.pow(Math.random(), 1.5) * KB.players.length)];
let victim;
do { victim = KB.players[(Math.random() * KB.players.length) | 0]; } while (victim === killer);
let gain = 1;
if (Math.random() < 0.18) gain += 1 + ((Math.random() * 2) | 0);
killer.k += gain;
KB.total += gain;
KB.today += gain;
killer.streak = (killer.streak || 0) + gain;
victim.streak = 0;
KB.streakBest = Math.max(KB.streakBest, killer.streak);
const headDrop = Math.random() < 0.16;
addFeed(killer, victim, headDrop);
const after = [...KB.players].sort((a, b) => b.k - a.k);
const afterRanks = {};
after.forEach((p, i) => { afterRanks[p.n] = i; });
KB.lastSorted = after;
KB.lastRanks = afterRanks;
renderPodium(after);
renderRows(after, afterRanks, before);
updateKbStats();
bumpKills(killer.n);
}
function initKillBoard() {
if (!$('#kbRows')) return;
const sorted = [...KB.players].sort((a, b) => b.k - a.k);
sorted.forEach((p, i) => { KB.lastRanks[p.n] = i; });
KB.lastSorted = sorted;
renderPodium(sorted);
renderRows(sorted, KB.lastRanks, {});
updateKbStats();
const openers = [[0, 3, false], [2, 5, true], [1, 4, false], [3, 8, false], [6, 1, false]];
openers.forEach((o) => addFeed(KB.players[o[0]], KB.players[o[1]], o[2]));
setInterval(kbTick, 2100);
}
initKillBoard();
const constCanvas = $('#constellation');
const constCtx = constCanvas ? constCanvas.getContext('2d') : null;
const constSection = constCanvas ? constCanvas.closest('.observatory') : null;
const CONST_NODES = [
{ id:'crossplay', label:'Java + Bedrock',     desc:'One shared world — both editions play together, inventories linked via /linkaccount.', x:0.15, y:0.44, c:'#5b95f5' },
{ id:'nations',   label:'3 Nations',          desc:'Crimson, Azure, Verdant — a custom faction engine built from scratch for this server.', x:0.34, y:0.24, c:'#e0564a' },
{ id:'voice',     label:'Proximity Voice',    desc:'Simple Voice Chat on Java — hear whoever is close. Bedrock crew joins on Discord.',     x:0.30, y:0.70, c:'#5cb563' },
{ id:'kills',     label:'Kill Board',         desc:'Every cross-nation kill is recorded. Phase 03 turns it into a live leaderboard.',        x:0.52, y:0.50, c:'#ff9b8a' },
{ id:'snow',      label:'Snownode',           desc:'Top-tier hardware, DDoS protection and premium routing keep the world lag-free.',        x:0.71, y:0.30, c:'#7fe3ff' },
{ id:'cracked',   label:'Premium + Cracked',  desc:'Both accounts share the same server. Cracked players lock their name with /register.',   x:0.50, y:0.80, c:'#ffd879' },
{ id:'versions',  label:'1.12.2 → Latest',    desc:'The server runs 1.21.11 but accepts clients all the way back to 1.12.2.',                x:0.85, y:0.62, c:'#bfe9ff' },
{ id:'ac',        label:'GrimAC + Themis',    desc:'GrimAC watches Java, Themis watches Bedrock — honest fights only.',                      x:0.67, y:0.76, c:'#ff8a76' },
{ id:'p2w',       label:'Zero Pay-to-Win',    desc:'No paid power, ever. Any future perks are cosmetic only.',                               x:0.87, y:0.20, c:'#8fd08f' },
{ id:'season',    label:'Season 2 · Live',    desc:'Started Jul 21, 2026. The war is on and the gate is open — no whitelist.',                 x:0.13, y:0.76, c:'#fff3c4' },
];
const CONST_EDGES = [
['crossplay','nations'],['crossplay','voice'],['crossplay','cracked'],['crossplay','season'],
['nations','kills'],['nations','voice'],['kills','snow'],['kills','cracked'],
['snow','versions'],['snow','p2w'],['snow','ac'],['voice','cracked'],['voice','season'],
['versions','ac'],['p2w','versions'],
];
const constById = {};
CONST_NODES.forEach((n, i) => { n.depth = 0.6 + seeded(i + 51) * 0.8; n._e = 0; n._d = 0; n._h = 0; constById[n.id] = n; });
const constNeighbors = {};
CONST_NODES.forEach((n) => { constNeighbors[n.id] = new Set(); });
CONST_EDGES.forEach(([a, b]) => { constNeighbors[a].add(b); constNeighbors[b].add(a); });
let constCssW = 0, constCssH = 0;
let constHover = null, constPin = null;
const constPar = { nx: 0, ny: 0, tx: 0, ty: 0 };
let constShots = [], constLastShot = 0;
const edgeE = new Map();
const constDust = Array.from({ length: 80 }, (_, i) => ({
x: seeded(i + 301), y: seeded(i + 331), s: 1 + Math.floor(seeded(i + 361) * 2),
a: 0.2 + seeded(i + 391) * 0.5, ph: seeded(i + 421) * 6.28, sp: 0.4 + seeded(i + 451) * 1.4, d: 0.3 + seeded(i + 481) * 0.7
}));
let constBuf = null, constBufCtx = null;
function sizeConst() {
if (!constCanvas) return;
const f = fitCanvas(constCanvas); constCssW = f.w; constCssH = f.h;
const ratio = Math.min(window.devicePixelRatio || 1, 2);
const bw = Math.max(1, Math.round(constCssW * ratio));
const bh = Math.max(1, Math.round(constCssH * ratio));
if (!constBuf) { constBuf = document.createElement('canvas'); constBufCtx = constBuf.getContext('2d'); }
if (constBuf.width !== bw) constBuf.width = bw;
if (constBuf.height !== bh) constBuf.height = bh;
constBufCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
constBufCtx.imageSmoothingEnabled = false;
}
const constIdx = {};
CONST_NODES.forEach((n, i) => { constIdx[n.id] = i; });
let constScreenPos = [];
function drawConstellation(now) {
if (!constCtx || !constBufCtx || !constCssW || !constCssH) return;
const ctx = constBufCtx, w = constCssW, h = constCssH, t = (now || 0) * 0.001;
let completed = false;
try {
const base = ctx.createLinearGradient(0, 0, 0, h);
base.addColorStop(0, '#0a1430'); base.addColorStop(0.5, '#0a1124'); base.addColorStop(1, '#070b18');
ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
const neb1 = ctx.createRadialGradient(w * 0.28, h * 0.32, 0, w * 0.28, h * 0.32, w * 0.42);
neb1.addColorStop(0, 'rgba(86,120,210,0.16)'); neb1.addColorStop(1, 'rgba(86,120,210,0)');
ctx.fillStyle = neb1; ctx.fillRect(0, 0, w, h);
const neb2 = ctx.createRadialGradient(w * 0.78, h * 0.62, 0, w * 0.78, h * 0.62, w * 0.4);
neb2.addColorStop(0, 'rgba(150,80,160,0.12)'); neb2.addColorStop(1, 'rgba(150,80,160,0)');
ctx.fillStyle = neb2; ctx.fillRect(0, 0, w, h);
ctx.save();
ctx.translate(w * 0.5, h * 0.5); ctx.rotate(-0.32);
const mw = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
mw.addColorStop(0, 'rgba(150,180,235,0)'); mw.addColorStop(0.5, 'rgba(150,180,235,0.05)'); mw.addColorStop(1, 'rgba(150,180,235,0)');
ctx.fillStyle = mw; ctx.fillRect(-w, -h * 0.22, w * 2, h * 0.44);
ctx.restore();
const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.45, w * 0.5, h * 0.5, w * 0.78);
vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(2,4,10,0.32)');
ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
constPar.nx += (constPar.tx - constPar.nx) * 0.08; constPar.ny += (constPar.ty - constPar.ny) * 0.08;
if (!isFinite(constPar.nx)) constPar.nx = 0;
if (!isFinite(constPar.ny)) constPar.ny = 0;
const ox = constPar.nx, oy = constPar.ny;
for (const s of constDust) {
const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
const a = s.a * (0.3 + 0.7 * tw);
const px = s.x * w + ox * 6 * s.d, py = s.y * h + oy * 6 * s.d;
ctx.fillStyle = 'rgba(200,220,255,' + a.toFixed(3) + ')';
ctx.fillRect(Math.round(px), Math.round(py), s.s, s.s);
}
if (!reduceMotion && t - constLastShot > 2 && Math.random() < 0.004) {
constLastShot = t;
constShots.push({ sx: Math.random() * 0.6 + 0.1, sy: Math.random() * 0.4, dx: 0.25 + Math.random() * 0.25, dy: 0.12 + Math.random() * 0.12, b: t, dur: 0.9 + Math.random() * 0.6 });
}
for (let i = constShots.length - 1; i >= 0; i--) {
const st = constShots[i]; const age = t - st.b; const pr = age / st.dur;
if (pr >= 1) { constShots.splice(i, 1); continue; }
try {
const e = (1 - pr) * (1 - pr);
const hx = (st.sx + st.dx * age) * w, hy = (st.sy + st.dy * age) * h;
const txp = hx - st.dx * 0.3 * e * w, typ = hy - st.dy * 0.3 * e * h;
const g = ctx.createLinearGradient(txp, typ, hx, hy);
g.addColorStop(0, 'rgba(180,210,255,0)'); g.addColorStop(1, 'rgba(220,235,255,' + e.toFixed(2) + ')');
ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(txp, typ); ctx.lineTo(hx, hy); ctx.stroke();
ctx.fillStyle = 'rgba(255, 255, 255, ' + e.toFixed(2) + ')';
ctx.beginPath(); ctx.arc(hx, hy, 1.5, 0, 6.283); ctx.fill();
} catch (err) {}
}
const P = CONST_NODES.map((n) => ({ x: n.x * w + ox * 9 * n.depth, y: n.y * h + oy * 9 * n.depth }));
constScreenPos = P;
const focus = constPin || constHover;
const showAllLabels = finePointer && w > 720;
const easeK = reduceMotion ? 1 : 0.16;
for (const n of CONST_NODES) {
const isActive = n.id === focus;
const isNb = !!focus && constNeighbors[focus].has(n.id);
const isHov = n.id === constHover;
const target = isActive ? 1 : isNb ? 0.6 : (isHov ? 0.34 : 0);
n._e += (target - n._e) * easeK; if (n._e < 0.001) n._e = 0;
const dimTarget = (focus && !isActive && !isNb) ? 1 : 0;
n._d += (dimTarget - n._d) * easeK; if (n._d < 0.001) n._d = 0;
const hTarget = isHov ? 1 : 0;
n._h += (hTarget - n._h) * (reduceMotion ? 1 : 0.22); if (n._h < 0.001) n._h = 0;
}
for (const [a, b] of CONST_EDGES) {
try {
const pa = P[constIdx[a]], pb = P[constIdx[b]];
const key = a + '|' + b;
const tgt = (a === focus || b === focus) ? 1 : 0;
let e = edgeE.get(key) || 0; e += (tgt - e) * easeK; if (e < 0.001) e = 0; edgeE.set(key, e);
const baseA = focus ? 0.12 : 0.16;
ctx.strokeStyle = 'rgba(150,180,230,' + (baseA * (1 - e * 0.5)).toFixed(3) + ')';
ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
if (e > 0.02) {
ctx.strokeStyle = 'rgba(120,170,235,' + (0.18 * e).toFixed(3) + ')';
ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
ctx.strokeStyle = lineGradC(ctx, pa.x, pa.y, pb.x, pb.y, '#7fe3ff', e);
ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
if (!reduceMotion && e > 0.5) {
for (let d = 0; d < 2; d++) {
const tt = ((t * 0.35 + d * 0.5) % 1);
const ex = pa.x + (pb.x - pa.x) * tt, ey = pa.y + (pb.y - pa.y) * tt;
ctx.fillStyle = 'rgba(190,240,255,' + (0.95 * e).toFixed(3) + ')';
ctx.beginPath(); ctx.arc(ex, ey, 1.8, 0, 6.283); ctx.fill();
}
}
}
} catch (err) {}
}
for (let i = 0; i < CONST_NODES.length; i++) {
try {
const n = CONST_NODES[i];
const p = P[i];
const e = n._e, d = n._d, hh = n._h;
const tw = 0.5 + 0.5 * Math.sin(t * 1.4 + n.depth * 4);
const r = (3.4 * (1 + 0.95 * e)) * (1 + 0.16 * hh);
const glowR = 13 + 27 * e;
const ga = (0.22 + 0.42 * e) * (0.7 + 0.3 * tw);
ctx.fillStyle = glowGrad(ctx, p.x, p.y, glowR, n.c, ga);
ctx.beginPath(); ctx.arc(p.x, p.y, glowR, 0, 6.283); ctx.fill();
ctx.globalAlpha = 1 - 0.30 * d;
ctx.fillStyle = n.c; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.fill();
ctx.fillStyle = 'rgba(255,255,255,' + ((1 - 0.30 * d) * 0.92).toFixed(3) + ')';
ctx.beginPath(); ctx.arc(p.x - r * 0.32, p.y - r * 0.32, r * 0.42, 0, 6.283); ctx.fill();
if (n.id === constPin) {
const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
const ringR = r + 5 + pulse * 1.3;
ctx.globalAlpha = 1;
ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 1.5;
ctx.beginPath(); ctx.arc(p.x, p.y, ringR, 0, 6.283); ctx.stroke();
ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineWidth = 1.3;
ctx.beginPath();
ctx.moveTo(p.x - ringR - 7, p.y); ctx.lineTo(p.x - ringR - 2, p.y);
ctx.moveTo(p.x + ringR + 2, p.y); ctx.lineTo(p.x + ringR + 7, p.y);
ctx.moveTo(p.x, p.y - ringR - 7); ctx.lineTo(p.x, p.y - ringR - 2);
ctx.moveTo(p.x, p.y + ringR + 2); ctx.lineTo(p.x, p.y + ringR + 7);
ctx.stroke();
}
if (hh > 0.02) {
ctx.globalAlpha = 1;
ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * hh).toFixed(3) + ')'; ctx.lineWidth = 1.1;
ctx.beginPath(); ctx.arc(p.x, p.y, r + 3.5, 0, 6.283); ctx.stroke();
if (!reduceMotion) {
const ph = (t * 0.85 + n.depth * 1.7) % 1;
const pr = r + 4 + ph * 13;
ctx.strokeStyle = 'rgba(255,255,255,' + ((1 - ph) * 0.42 * hh).toFixed(3) + ')'; ctx.lineWidth = 1;
ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, 6.283); ctx.stroke();
}
}
const labelOn = e > 0.05 || showAllLabels;
if (labelOn) {
const fs = 10 + 2.5 * e;
const baseLa = showAllLabels ? 0.7 : 0;
let la = Math.max(baseLa * (1 - 0.45 * d), e);
la = Math.min(1, la);
ctx.globalAlpha = la;
ctx.fillStyle = e > 0.5 ? '#fff' : 'rgba(225,235,255,0.92)';
ctx.font = '700 ' + fs.toFixed(1) + 'px Inter, sans-serif';
ctx.textAlign = 'center'; ctx.textBaseline = 'top';
ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 6;
/* clamp labels inside the canvas so edge stars never clip on small screens */
const lx = clamp(p.x, 46, w - 46);
let ly = p.y + r + 6;
if (ly > h - 14) ly = p.y - r - 14;
ctx.fillText(n.label, lx, ly);
ctx.shadowBlur = 0;
}
ctx.globalAlpha = 1;
} catch (err) {}
}
completed = true;
} catch (err) {
completed = false;
}
if (completed) {
constCtx.save();
constCtx.setTransform(1, 0, 0, 1, 0, 0);
constCtx.drawImage(constBuf, 0, 0);
constCtx.restore();
}
}
function constNearest(px, py) {
const thr = finePointer ? 34 : 46;
if (constScreenPos.length === CONST_NODES.length) {
let best = null, bd = 1e9;
for (let i = 0; i < CONST_NODES.length; i++) {
const d = Math.hypot(constScreenPos[i].x - px, constScreenPos[i].y - py);
if (d < bd) { bd = d; best = CONST_NODES[i]; }
}
return bd < thr ? best : null;
}
let best = null, bd = 1e9;
for (const n of CONST_NODES) {
const x = n.x * constCssW, y = n.y * constCssH;
const d = Math.hypot(x - px, y - py);
if (d < bd) { bd = d; best = n; }
}
return bd < thr ? best : null;
}
function constSetReadout() {
const act = constPin || constHover;
const tb = $('#constReadoutTitle'), db = $('#constReadoutDesc'), chip = $('#constReadoutChip');
if (!tb) return;
if (act) {
const n = constById[act];
tb.textContent = n.label; db.textContent = n.desc;
if (chip) { chip.style.background = n.c; chip.style.setProperty('--rc', n.c); }
} else {
tb.textContent = 'The whole sky';
db.textContent = 'Hover a star — or tap one — to trace how the server connects.';
if (chip) { chip.style.background = '#7fe3ff'; chip.style.setProperty('--rc', '#7fe3ff'); }
}
}
function constSyncLegend() {
const act = constPin || constHover;
$$('#constLegend button').forEach((b) => b.classList.toggle('is-active', b.dataset.id === act));
}
function constRefresh() {
constSetReadout();
constSyncLegend();
if (!reduceMotion) setConstOn(true);
drawConstellation(performance.now());
}
if (constCanvas) {
const leg = $('#constLegend');
CONST_NODES.forEach((n) => {
const b = document.createElement('button');
b.type = 'button'; b.dataset.id = n.id;
const i = document.createElement('i'); i.style.setProperty('--c', n.c);
b.appendChild(i); b.appendChild(document.createTextNode(n.label));
b.addEventListener('click', () => { constPin = (constPin === n.id ? null : n.id); constRefresh(); });
leg.appendChild(b);
});
if (finePointer) {
constCanvas.addEventListener('pointermove', (e) => {
if (e.pointerType === 'touch') return;
const r = constCanvas.getBoundingClientRect();
if (!r.width || !r.height) return;
const px = e.clientX - r.left, py = e.clientY - r.top;
const n = constNearest(px, py);
if (n !== constHover) { constHover = n; constRefresh(); }
if (cursorRing) cursorRing.classList.toggle('is-hover', !!n);
const nxv = (px / r.width - 0.5) * 1, nyv = (py / r.height - 0.5) * 1;
if (isFinite(nxv)) constPar.tx = nxv;
if (isFinite(nyv)) constPar.ty = nyv;
});
constCanvas.addEventListener('pointerleave', () => {
if (constHover) { constHover = null; constRefresh(); }
if (cursorRing) cursorRing.classList.remove('is-hover');
constPar.tx = 0; constPar.ty = 0;
});
}
constCanvas.addEventListener('click', (e) => {
const r = constCanvas.getBoundingClientRect();
const n = constNearest(e.clientX - r.left, e.clientY - r.top);
constPin = (n && constPin === n.id) ? null : (n ? n.id : null);
constRefresh();
});
let constOn = false;
function constTask(now) { drawConstellation(now); }
function setConstOn(on) {
if (on && !reduceMotion && !constOn) { constOn = true; frameTasks.add(constTask); kickFrame(); }
else if (!on && constOn) { constOn = false; frameTasks.delete(constTask); }
}
if ('IntersectionObserver' in window) {
new IntersectionObserver((es) => es.forEach((en) => {
if (en.isIntersecting) {
setConstOn(true);
drawConstellation(performance.now());
} else {
setConstOn(false);
}
}), { threshold: 0 }).observe(constSection);
}
sizeConst(); drawConstellation(performance.now()); constSetReadout();
}
const snSection = $('#sponsor');
const snMotesEl = $('#snMotes');
const snCoreC = $('#snCore'); const snCoreCtx = snCoreC ? snCoreC.getContext('2d') : null;
const snRackC = $('#snRack'); const snRackCtx = snRackC ? snRackC.getContext('2d') : null;
let snCoreCssW = 0, snCoreCssH = 0, snRackCssW = 0, snRackCssH = 0, snCoreLeftReserve = 0;
let snCorePos = [], snCoreHover = null, snVisible = false;
const SN_REGIONS = [
{ label:'Canada',        a:-2.62 },
{ label:'United States', a:-1.72 },
{ label:'United Kingdom',a:-0.78 },
{ label:'France',        a: 0.16, home:true },
{ label:'Singapore',     a: 1.20 },
{ label:'Australia',     a: 2.30 },
];
function sizeSnCore() {
if (!snCoreC) return;
const f = fitCanvas(snCoreC); snCoreCssW = f.w; snCoreCssH = f.h;
const cap = document.querySelector('.sn-core__cap');
const overlay = !!(cap && getComputedStyle(cap).position === 'absolute');
snCoreLeftReserve = (overlay && cap) ? (cap.offsetLeft + cap.offsetWidth + 30) : 0;
}
function sizeSnRack() { if (!snRackC) return; const f = fitCanvas(snRackC); snRackCssW = f.w; snRackCssH = f.h; }
function buildSnMotes() {
if (!snMotesEl || snMotesEl.childElementCount) return;
for (let i = 0; i < 16; i++) {
const s = document.createElement('span');
s.style.left = (8 + Math.random() * 84) + '%';
s.style.animationDuration = (5 + Math.random() * 6) + 's';
s.style.animationDelay = (-Math.random() * 8) + 's';
const sz = 2 + Math.random() * 2;
s.style.width = sz + 'px'; s.style.height = sz + 'px';
snMotesEl.appendChild(s);
}
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawSnCore(now) {
if (!snCoreCtx || !snCoreCssW) return;
const ctx = snCoreCtx, w = snCoreCssW, h = snCoreCssH, t = (now || 0) * 0.001;
ctx.clearRect(0, 0, w, h);
const leftRes = Math.min(snCoreLeftReserve, w * 0.5);
const rightW = Math.max(1, w - leftRes);
const cx = leftRes + rightW * 0.5, cy = h * 0.52;
const R = Math.min(rightW, h) * 0.42;
ctx.save(); ctx.translate(cx, cy);
for (let r = 1; r <= 3; r++) { ctx.beginPath(); ctx.strokeStyle = 'rgba(127,227,255,' + Math.max(0.02, 0.12 - r * 0.025).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.arc(0, 0, R * (0.34 + r * 0.22), 0, 6.283); ctx.stroke(); }
const sweep = t * 0.5;
const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, R); sg.addColorStop(0, 'rgba(127,227,255,0.16)'); sg.addColorStop(1, 'rgba(127,227,255,0)');
ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, sweep, sweep + 0.5); ctx.closePath(); ctx.fillStyle = sg; ctx.fill();
for (let i = 0; i < 48; i++) { const ang = i / 48 * 6.283, r1 = R, r2 = R - (i % 4 === 0 ? 8 : 4); ctx.beginPath(); ctx.strokeStyle = 'rgba(127,227,255,' + (i % 4 === 0 ? 0.3 : 0.12) + ')'; ctx.lineWidth = 1; ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1); ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2); ctx.stroke(); }
ctx.restore();
const rx = rightW * 0.40, ry = h * 0.34;
const P = SN_REGIONS.map((rg, i) => ({ x: cx + Math.cos(rg.a) * rx, y: cy + Math.sin(rg.a) * ry, label: rg.label, i, home: !!rg.home }));
snCorePos = P;
P.forEach((p, idx) => {
const hot = snCoreHover === idx;
const mx = (cx + p.x) / 2, my = (cy + p.y) / 2;
const dx = p.x - cx, dy = p.y - cy, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, curve = len * 0.16;
const cX = mx + nx * curve, cY = my + ny * curve;
ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cX, cY, p.x, p.y);
ctx.strokeStyle = p.home ? ('rgba(255,198,82,' + (hot ? 0.72 : 0.42) + ')') : (hot ? 'rgba(127,227,255,0.6)' : 'rgba(127,227,255,0.16)');
ctx.lineWidth = (p.home || hot) ? 1.8 : 1; ctx.stroke();
const speed = hot ? 0.5 : 0.28;
for (let d = 0; d < 2; d++) {
const u = (t * speed + d * 0.5 + idx * 0.13) % 1;
const bx = (1 - u) * (1 - u) * cx + 2 * (1 - u) * u * cX + u * u * p.x;
const by = (1 - u) * (1 - u) * cy + 2 * (1 - u) * u * cY + u * u * p.y;
const g = ctx.createRadialGradient(bx, by, 0, bx, by, hot ? 9 : 6); g.addColorStop(0, p.home ? 'rgba(255,224,150,0.95)' : 'rgba(190,240,255,0.95)'); g.addColorStop(1, p.home ? 'rgba(255,198,82,0)' : 'rgba(127,227,255,0)');
ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, hot ? 9 : 6, 0, 6.283); ctx.fill();
ctx.fillStyle = p.home ? '#fff0c0' : '#eafaff'; ctx.beginPath(); ctx.arc(bx, by, hot ? 2.2 : 1.6, 0, 6.283); ctx.fill();
}
ctx.fillStyle = glowGrad(ctx, p.x, p.y, hot ? 18 : 12, p.home ? '#ffc652' : '#2f7bff', p.home ? (hot ? 0.62 : 0.44) : (hot ? 0.6 : 0.4));
ctx.beginPath(); ctx.arc(p.x, p.y, hot ? 18 : 12, 0, 6.283); ctx.fill();
ctx.fillStyle = p.home ? '#ffc652' : (hot ? '#7fe3ff' : '#5b95f5'); ctx.beginPath(); ctx.arc(p.x, p.y, hot ? 4.5 : 3.4, 0, 6.283); ctx.fill();
ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(p.x - 1, p.y - 1, 1.2, 0, 6.283); ctx.fill();
if (p.home) { const pr = 7 + (0.5 + 0.5 * Math.sin(t * 2)) * 2.4; ctx.strokeStyle = 'rgba(255,198,82,' + (0.45 + 0.3 * Math.sin(t * 2)).toFixed(3) + ')'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, 6.283); ctx.stroke(); }
const above = p.y < cy; let ly = above ? p.y - 13 : p.y + 13; ly = clamp(ly, 12, h - (p.home ? 24 : 12));
ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,0.78)'; ctx.shadowBlur = 5;
ctx.font = '700 10px Inter, sans-serif'; ctx.fillStyle = p.home ? '#ffe6a8' : (hot ? '#fff' : 'rgba(225,240,255,0.92)'); ctx.fillText(p.label, p.x, ly);
if (p.home) { ctx.font = '800 7px "JetBrains Mono", monospace'; ctx.fillStyle = 'rgba(255,198,82,0.95)'; ctx.fillText('OUR NODE', p.x, above ? ly - 11 : ly + 11); }
ctx.shadowBlur = 0;
});
const cpulse = 0.5 + 0.5 * Math.sin(t * 1.5);
const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 34 + cpulse * 6); cg.addColorStop(0, 'rgba(127,227,255,0.55)'); cg.addColorStop(0.5, 'rgba(47,123,255,0.25)'); cg.addColorStop(1, 'rgba(47,123,255,0)');
ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, 34 + cpulse * 6, 0, 6.283); ctx.fill();
ctx.beginPath();
for (let i = 0; i < 6; i++) { const ang = Math.PI / 6 + i * Math.PI / 3, rr2 = 15, x = cx + Math.cos(ang) * rr2, y = cy + Math.sin(ang) * rr2; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath();
ctx.fillStyle = '#0a1c3c'; ctx.fill(); ctx.strokeStyle = '#7fe3ff'; ctx.lineWidth = 1.6; ctx.stroke();
ctx.fillStyle = '#bfe9ff'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 6.283); ctx.fill();
ctx.strokeStyle = 'rgba(127,227,255,' + (0.5 * (1 - cpulse)).toFixed(3) + ')'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, 15 + cpulse * 16, 0, 6.283); ctx.stroke();
ctx.font = '800 11px "JetBrains Mono", monospace'; ctx.fillStyle = '#eaf6ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 5; ctx.fillText('SNOWNODE CORE', cx, cy + 30); ctx.shadowBlur = 0;
}
function drawSnRack(now) {
if (!snRackCtx || !snRackCssW) return;
const ctx = snRackCtx, w = snRackCssW, h = snRackCssH, t = (now || 0) * 0.001;
ctx.clearRect(0, 0, w, h);
const cabs = 4, gap = w * 0.03, cw = (w - gap * (cabs + 1)) / cabs, ch = h * 0.82, top = h * 0.05;
for (let c = 0; c < cabs; c++) {
const x = gap + c * (cw + gap);
rrect(ctx, x, top, cw, ch, 6); const bg = ctx.createLinearGradient(x, 0, x + cw, 0); bg.addColorStop(0, '#0c1830'); bg.addColorStop(0.5, '#10223f'); bg.addColorStop(1, '#0a1428'); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = 'rgba(127,227,255,0.25)'; ctx.lineWidth = 1; ctx.stroke();
ctx.fillStyle = 'rgba(127,227,255,0.08)'; ctx.fillRect(x + 1, top + 1, cw - 2, 12);
ctx.fillStyle = '#8fd0ff'; ctx.font = '700 8px "JetBrains Mono", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('NODE 0' + (c + 1), x + 6, top + 7);
ctx.fillStyle = 'rgba(127,227,255,0.35)';
for (let v = 0; v < 3; v++) ctx.fillRect(x + cw - 8 - v * 4, top + 4, 2, 6);
const units = 7, uTop = top + 16, uAreaH = ch - 16 - 22, uh = uAreaH / units;
for (let u = 0; u < units; u++) {
const uy = uTop + u * uh + 1;
rrect(ctx, x + 4, uy, cw - 8, uh - 2, 2); ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fill(); ctx.strokeStyle = 'rgba(127,227,255,0.08)'; ctx.lineWidth = 1; ctx.stroke();
for (let l = 0; l < 3; l++) {
const ph = seeded(c * 100 + u * 10 + l + 1);
const on = Math.sin(t * (2 + ph * 3) + ph * 30) > (0.2 - 0.4);
const amber = seeded(c * 7 + u * 3 + l + 5) < 0.12;
const lx2 = x + 9 + l * 6, ly2 = uy + (uh - 2) / 2;
if (on) { ctx.fillStyle = amber ? 'rgba(255,180,84,0.25)' : 'rgba(127,227,255,0.22)'; ctx.beginPath(); ctx.arc(lx2, ly2, 3.2, 0, 6.283); ctx.fill(); }
ctx.fillStyle = on ? (amber ? '#ffb454' : (seeded(l + c + u) < 0.5 ? '#5ec26a' : '#7fe3ff')) : 'rgba(120,140,170,0.18)';
ctx.beginPath(); ctx.arc(lx2, ly2, 1.7, 0, 6.283); ctx.fill();
}
const barW = (cw - 8 - 26) * (0.3 + 0.7 * Math.abs(Math.sin(t * 1.5 + u * 0.7 + c)));
ctx.fillStyle = 'rgba(127,227,255,0.12)'; ctx.fillRect(x + 30, uy + (uh - 2) / 2 - 1.5, Math.max(0, cw - 8 - 26 - 2), 3);
ctx.fillStyle = 'rgba(127,227,255,0.6)'; ctx.fillRect(x + 30, uy + (uh - 2) / 2 - 1.5, Math.max(2, barW - 2), 3);
}
const fy = top + ch - 12;
for (let f = 0; f < 2; f++) {
const fxp = x + cw * (f + 1) / 3;
ctx.beginPath(); ctx.arc(fxp, fy, 7, 0, 6.283); ctx.fillStyle = '#08111f'; ctx.fill(); ctx.strokeStyle = 'rgba(127,227,255,0.3)'; ctx.lineWidth = 1; ctx.stroke();
ctx.save(); ctx.translate(fxp, fy); ctx.rotate(t * (6 + c * 0.5 + f)); ctx.strokeStyle = 'rgba(191,233,255,0.5)'; ctx.lineWidth = 1.2;
for (let s = 0; s < 4; s++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(5, 0); ctx.stroke(); }
ctx.restore();
ctx.fillStyle = '#7fe3ff'; ctx.beginPath(); ctx.arc(fxp, fy, 1.3, 0, 6.283); ctx.fill();
}
}
}
if (snCoreC && finePointer) {
snCoreC.addEventListener('pointermove', (e) => {
if (e.pointerType === 'touch') return;
const r = snCoreC.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top;
let best = null, bd = 1e9;
for (let i = 0; i < snCorePos.length; i++) { const d = Math.hypot(snCorePos[i].x - px, snCorePos[i].y - py); if (d < bd) { bd = d; best = i; } }
const nv = bd < 28 ? best : null;
if (nv !== snCoreHover) { snCoreHover = nv; if (reduceMotion) drawSnCore(performance.now()); }
});
snCoreC.addEventListener('pointerleave', () => { if (snCoreHover !== null) { snCoreHover = null; if (reduceMotion) drawSnCore(performance.now()); } });
}
let snCoreOn = false, snRackOn = false, snGlobeOn = false;
function snCoreTask(now) { drawSnCore(now); }
function snRackTask(now) { drawSnRack(now); }
if ('IntersectionObserver' in window && snSection) {
new IntersectionObserver((es) => es.forEach((e) => {
snVisible = e.isIntersecting;
if (e.isIntersecting && !reduceMotion) { if (!snCoreOn) { snCoreOn = true; frameTasks.add(snCoreTask); } if (!snRackOn) { snRackOn = true; frameTasks.add(snRackTask); } if (!snGlobeOn) { snGlobeOn = true; frameTasks.add(snGlobeTask); } kickFrame(); }
else if (!e.isIntersecting) { snCoreOn = false; snRackOn = false; snGlobeOn = false; frameTasks.delete(snCoreTask); frameTasks.delete(snRackTask); frameTasks.delete(snGlobeTask); }
if (reduceMotion && e.isIntersecting) { drawSnCore(performance.now()); drawSnRack(performance.now()); drawSnGlobe(performance.now()); }
}), { threshold: 0 }).observe(snSection);
}
const snGlobeC = $('#snGlobe'); const snGlobeCtx = snGlobeC ? snGlobeC.getContext('2d') : null;
let snGlobeCssW = 0, snGlobeCssH = 0;
const GLOBE = (() => {
const lat = [], lon = [], LAT = 6, LON = 9, SEG = 40;
for (let i = 1; i < LAT; i++) { const phi = Math.PI * (i / LAT), sy = Math.cos(phi), sr = Math.sin(phi), ring = []; for (let s = 0; s <= SEG; s++) { const th = 2 * Math.PI * s / SEG; ring.push([Math.cos(th) * sr, sy, Math.sin(th) * sr]); } lat.push(ring); }
for (let j = 0; j < LON; j++) { const th = 2 * Math.PI * j / LON, ring = []; for (let s = 0; s <= SEG; s++) { const phi = Math.PI * s / SEG; ring.push([Math.cos(th) * Math.sin(phi), Math.cos(phi), Math.sin(th) * Math.sin(phi)]); } lon.push(ring); }
return { lat, lon };
})();
function sizeSnGlobe() { if (!snGlobeC) return; const f = fitCanvas(snGlobeC); snGlobeCssW = f.w; snGlobeCssH = f.h; }
function drawSnGlobe(now) {
if (!snGlobeCtx || !snGlobeCssW) return;
const ctx = snGlobeCtx, w = snGlobeCssW, h = snGlobeCssH, t = (now || 0) * 0.001;
ctx.clearRect(0, 0, w, h);
const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.40;
const aY = t * 0.5, aX = -0.42 + Math.sin(t * 0.3) * 0.05;
const cosY = Math.cos(aY), sinY = Math.sin(aY), cosX = Math.cos(aX), sinX = Math.sin(aX);
const proj = (p) => { const x = p[0], y = p[1], z = p[2]; const x1 = x * cosY + z * sinY, z1 = -x * sinY + z * cosY, y2 = y * cosX - z1 * sinX, z2 = y * sinX + z1 * cosX; return [cx + x1 * R, cy + y2 * R, z2]; };
const halo = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.55);
halo.addColorStop(0, 'rgba(47,123,255,0.22)'); halo.addColorStop(0.5, 'rgba(33,212,196,0.10)'); halo.addColorStop(1, 'rgba(33,212,196,0)');
ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.55, 0, 6.283); ctx.fill();
const segs = [];
const pushRing = (ring) => { let prev = proj(ring[0]); for (let i = 1; i < ring.length; i++) { const cur = proj(ring[i]); segs.push([prev, cur, (prev[2] + cur[2]) / 2]); prev = cur; } };
GLOBE.lat.forEach(pushRing); GLOBE.lon.forEach(pushRing);
ctx.lineCap = 'round';
ctx.globalCompositeOperation = 'source-over';
for (const s of segs) { if (s[2] >= 0) continue; const al = 0.05 + 0.10 * ((s[2] + 1) / 2); ctx.strokeStyle = 'rgba(90,150,235,' + al.toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke(); }
ctx.globalCompositeOperation = 'lighter';
for (const s of segs) { if (s[2] < 0) continue; const al = Math.min(0.85, 0.16 + 0.55 * s[2]); ctx.strokeStyle = 'rgba(120,210,255,' + al.toFixed(3) + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke(); }
ctx.globalCompositeOperation = 'source-over';
ctx.strokeStyle = 'rgba(127,227,255,0.32)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
ctx.globalCompositeOperation = 'lighter';
for (let i = 0; i < GLOBE.lat.length; i++) { const ring = GLOBE.lat[i]; for (let k = 0; k < ring.length; k += 8) { const p = proj(ring[k]); if (p[2] < 0.1) continue; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 4); g.addColorStop(0, 'rgba(190,240,255,' + (0.5 * p[2]).toFixed(2) + ')'); g.addColorStop(1, 'rgba(127,227,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 6.283); ctx.fill(); } }
const eq = GLOBE.lat[Math.floor(GLOBE.lat.length / 2)] || GLOBE.lat[0];
for (let d = 0; d < 3; d++) { const idx = Math.floor(((t * 0.18 + d / 3) % 1) * (eq.length - 1)); const p = proj(eq[idx]); const rr = p[2] > 0 ? 7 : 4; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rr); g.addColorStop(0, p[2] > 0 ? 'rgba(255,255,255,0.95)' : 'rgba(150,200,255,0.3)'); g.addColorStop(1, 'rgba(127,227,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], rr, 0, 6.283); ctx.fill(); }
ctx.globalCompositeOperation = 'source-over';
}
function snGlobeTask(now) { drawSnGlobe(now); }
const ambienceTargets = $$('main > section:not(.hero), .final-section');
ambienceTargets.forEach((sec) => {
if (sec.querySelector(':scope > .ambience')) return;
const layer = document.createElement('div');
layer.className = 'ambience';
layer.setAttribute('aria-hidden', 'true');
sec.insertBefore(layer, sec.firstChild);
});
if ('IntersectionObserver' in window) {
const ambIO = new IntersectionObserver((entries) => {
entries.forEach((en) => en.target.classList.toggle('in-view', en.isIntersecting));
}, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
ambienceTargets.forEach((s) => ambIO.observe(s));
} else {
ambienceTargets.forEach((s) => s.classList.add('in-view'));
}
const snSpot = document.querySelector('.sn-spotlight');
if (snSpot && finePointer && !reduceMotion) {
snSpot.addEventListener('pointermove', (e) => {
const r = snSpot.getBoundingClientRect();
snSpot.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
snSpot.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
});
snSpot.addEventListener('pointerleave', () => { snSpot.style.setProperty('--mx', '72%'); snSpot.style.setProperty('--my', '0%'); });
}
buildStarField();
sizeSky();
sizeVillage();
sizeEmbers();
sizeSpark();
sizeConst();
sizeSnCore();
sizeSnRack();
sizeSnGlobe();
buildSnMotes();
drawVillage(performance.now());
drawSpark();
if (reduceMotion) { drawSkyFrame(0); drawEmbersFrame(0); drawSnCore(0); drawSnRack(0); drawSnGlobe(0); }
else { setSkyActive(heroVisible); setEmbersActive(kbVisible); }
onScrollFrame();
const snReMeasure = () => { sizeSnCore(); if (reduceMotion) drawSnCore(performance.now()); };
setTimeout(snReMeasure, 300);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(snReMeasure);
let resizeTimer = 0;
function handleResize() {
closeMenu();
sizeSky(); sizeVillage(); sizeEmbers(); sizeSpark(); sizeConst();
sizeSnCore(); sizeSnRack(); sizeSnGlobe();
drawVillage(performance.now());
drawSpark();
if (reduceMotion) { drawSkyFrame(0); drawEmbersFrame(0); drawConstellation(performance.now()); drawSnCore(performance.now()); drawSnRack(performance.now()); drawSnGlobe(performance.now()); }
onScrollFrame();
if (KB.lastSorted) { renderRows(KB.lastSorted, KB.lastRanks, KB.lastRanks); }
}
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(handleResize, 140); }, { passive: true });
addEventListener('orientationchange', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(handleResize, 220); }, { passive: true });
})();
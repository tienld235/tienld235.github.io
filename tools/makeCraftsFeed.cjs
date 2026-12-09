// ============================================================
//  DANH SÁCH "CÓ THỂ BẠN CŨNG THÍCH" CHO NHÓM APP THỦ CÔNG —  node tools/makeCraftsFeed.cjs   (chạy từ gốc repo)
//
//  Anh em của games.json (tools/makeGamesFeed.cjs) nhưng cho ỨNG DỤNG thủ công: Crochet Pix, Pixel Quilt, StringPix,
//  BeadPix, PriceCraft… — app có `family: 'craft'` VÀ `live: true` (đã công khai trên Play) trong mảng PRODUCTS của
//  index.html. Mô tả + danh sách thứ tiếng ở data/crafts.json (7 thứ tiếng; app chỉ hiện với người dùng có thứ tiếng
//  nằm trong `langs` của nó — đưa người ta sang app không đọc được dễ bị chấm 1★).
//
//  Ra crafts.json ở gốc trang → https://tienld235.github.io/crafts.json. Mọi app thủ công tự tải file này mỗi lần mở app
//  (Crochet Pix 1.0.10 đầu tiên, 09/12/2026). App mới lên công khai: bật `live: true` → chạy lệnh này → commit + push.
//  KHÔNG phải dựng lại AAB của app nào. Quy trình: KnowHow roles/developer/03-COMMON-FEATURES.md mục 11c.
//
//  v chỉ đổi khi nội dung đổi → app biết bản đã lưu có cũ hơn bản đóng gói kèm app không.
// ============================================================
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const start = html.indexOf('const PRODUCTS = [');
if (start < 0) throw new Error('Không thấy "const PRODUCTS = [" trong index.html');
const open = html.indexOf('[', start);
let depth = 0;
let end = open;
for (; end < html.length; end += 1) {
  if (html[end] === '[') depth += 1;
  if (html[end] === ']') depth -= 1;
  if (depth === 0) break;
}
// eslint-disable-next-line no-new-func
const PRODUCTS = new Function(`return ${html.slice(open, end + 1)}`)();
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'crafts.json'), 'utf8'));
const ALL = ['en', 'vi', 'es', 'pt', 'id', 'de', 'fr'];
const len = (s) => [...s].length;

const apps = [];
const problems = [];
for (const p of PRODUCTS) {
  if (p.family !== 'craft') continue;
  const d = DATA[p.slug];
  if (!d) {
    problems.push(`${p.slug}: chưa có mục trong data/crafts.json`);
    continue;
  }
  const langs = (d.langs || []).filter((l) => ALL.includes(l));
  if (!langs.includes('en')) problems.push(`${p.slug}: langs phải có en`);
  for (const l of langs) {
    const s = String((d.tagline || {})[l] || '').trim();
    if (!s) problems.push(`${p.slug}.${l}: thiếu mô tả`);
    if (len(s) > 70) problems.push(`${p.slug}.${l}: ${len(s)} ký tự — quá 70`);
  }
  if (p.live !== true) continue; // chưa công khai: kiểm chữ trước, chưa đưa vào danh sách
  const iconRel = `assets/${p.slug}-icon.webp`;
  const iconFile = path.join(ROOT, iconRel);
  if (!fs.existsSync(iconFile)) {
    problems.push(`${p.slug}: thiếu ${iconRel} (chạy tools/makeSiteAssets.cjs)`);
    continue;
  }
  const iconV = crypto.createHash('sha1').update(fs.readFileSync(iconFile)).digest('hex').slice(0, 8);
  const tagline = {};
  for (const l of langs) tagline[l] = String(d.tagline[l]).trim();
  apps.push({ slug: p.slug, pkg: p.pkg, title: p.title, langs, tagline, icon: iconRel, iconV });
}
if (problems.length) {
  console.error('LỖI:\n  ' + problems.join('\n  '));
  process.exit(1);
}

const out = path.join(ROOT, 'crafts.json');
const hash = crypto.createHash('sha1').update(JSON.stringify(apps)).digest('hex').slice(0, 12);
let v = 0;
if (fs.existsSync(out)) {
  const old = JSON.parse(fs.readFileSync(out, 'utf8'));
  if (old.hash === hash) v = old.v;
}
if (!v) {
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  v = Number(`${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}`);
}
fs.writeFileSync(out, JSON.stringify({ v, hash, apps }, null, 1) + '\n');
const waiting = PRODUCTS.filter((p) => p.family === 'craft' && p.live !== true).map((p) => p.slug);
console.log(`crafts.json: ${apps.length} app công khai, v ${v}` + (waiting.length ? ` · chờ công khai: ${waiting.join(', ')}` : ''));
for (const a of apps) console.log(`  ${a.slug.padEnd(14)} ${a.pkg.padEnd(24)} ${a.langs.join(' ')}`);

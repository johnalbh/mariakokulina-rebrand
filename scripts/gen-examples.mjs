// Drops free Unsplash example photos into the portfolio slots, each with a
// SUBTLE watermark (faint "EXAMPLE" + a spec line: filename · size · max KB · grade).
// Temporary — for previewing the layout with real imagery. Replace by dropping a
// real photo with the SAME filename. Revert to labeled placeholders any time with:
//   node scripts/gen-placeholders.mjs
//   node scripts/gen-examples.mjs   (needs network)
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const PORT = 'public/photos/portfolio';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// slot file · dims · Unsplash photo path (warm / natural-light / editorial)
const MAP = [
  { file: 'portrait1.jpg', w: 1200, h: 1600, id: 'photo-1490087763596-862a8bfcc16c' }, // María portrait
  { file: 'w5.jpg',        w: 1600, h: 2000, id: 'photo-1532712938310-34cb3982ef74' }, // wedding
  { file: 'w1.jpg',        w: 1600, h: 2000, id: 'photo-1550713450-94c9b4fc9f25' },     // wedding
  { file: 'couple1.jpg',   w: 1600, h: 2000, id: 'photo-1606216794079-73f85bbd57d5' }, // couple
  { file: 'w7.jpg',        w: 1600, h: 2000, id: 'photo-1519307212971-dd9561667ffb' }, // couple
  { file: 'family2.jpg',   w: 1600, h: 2000, id: 'photo-1656177999031-0d3e8e62317a' }, // family
  { file: 'family1.jpg',   w: 1600, h: 2000, id: 'photo-1597698110516-023a0489ac0c' }, // family
  { file: 'w6.jpg',        w: 1600, h: 2000, id: 'photo-1597524678053-5e6fef52d8a3' },  // family
  { file: 'w4.jpg',        w: 1600, h: 2000, id: 'photo-1665021758862-8d6f857c40fa' },  // brand
  { file: 'w3.jpg',        w: 1600, h: 2000, id: 'photo-1701281482213-b4b02e57a7e2' },  // portrait
  { file: 'portrait2.jpg', w: 1600, h: 2000, id: 'photo-1619671030981-df6d493354bc' }, // portrait
];

function watermark(w, h, file) {
  const k = Math.min(w, h);
  const maxkb = Math.round((w * h) / 1e6 * 150 / 50) * 50;
  const spec = `replace: ${file}   ·   ${w} × ${h}   ·   JPG   ·   max ${maxkb} KB   ·   warm film grade`;
  const barH = k * 0.07;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <text x="${w / 2}" y="${h * 0.53}" text-anchor="middle" transform="rotate(-22 ${w / 2} ${h / 2})" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${k * 0.16}" letter-spacing="${k * 0.012}" fill="#ffffff" fill-opacity="0.10">EXAMPLE</text>
    <rect x="0" y="${h - barH}" width="${w}" height="${barH}" fill="#14110d" fill-opacity="0.40"/>
    <text x="${w * 0.04}" y="${h - barH * 0.36}" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.026}" letter-spacing="0.5" fill="#ffffff" fill-opacity="0.9">${esc(spec)}</text>
  </svg>`);
}

mkdirSync(PORT, { recursive: true });
let ok = 0;
for (const s of MAP) {
  const url = `https://images.unsplash.com/${s.id}?fm=jpg&q=82&w=${s.w}&h=${s.h}&fit=crop&crop=faces,entropy&auto=format`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 mk-preview' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await sharp(buf)
      .resize(s.w, s.h, { fit: 'cover' })
      .composite([{ input: watermark(s.w, s.h, s.file), top: 0, left: 0 }])
      .jpeg({ quality: 74, mozjpeg: true })
      .toFile(join(PORT, s.file));
    ok++;
    console.log(`  ✓ ${s.file}  (${s.w}x${s.h})`);
  } catch (e) {
    console.log(`  ✗ ${s.file}  — ${e.message}`);
  }
}
console.log(`\nDone: ${ok}/${MAP.length} example photos written to ${PORT}/`);

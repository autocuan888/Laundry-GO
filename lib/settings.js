import { cache } from 'react';
import { sql } from './db';

export const DEFAULTS = {
  business_name: 'Laundry Ops',
  tagline: 'Clean & Fresh.',
  color: '#2f78e0',
  login_style: 'sederhana',
  hero_title: 'Cucian Bersih, Hati Senang!',
  hero_text: 'Layani pelanggan dengan cepat dan andal.',
  banner_title: 'Laundry Segar, Hidup Segar',
  banner_text: 'Karena pelanggan layak mendapat layanan terbaik',
  kg_per_stamp: 3,
  reward_stamps: 10,
  reward_kg: 3,
  hours_regular: 48,
  hours_express: 8,
  nota_footer: 'Cucian tidak diambil lebih dari 30 hari bukan tanggung jawab kami. Pengaduan maksimal 1x24 jam dengan membawa nota. Terima kasih!',
  wa_greeting: 'Terima kasih sudah mencuci di tempat kami.',
};

export const COLOR_OK = /^#[0-9a-fA-F]{6}$/;
export const ASSET_KEYS = ['logo', 'avatar', 'hero_left', 'hero_right', 'login_bg'];

// Pengaturan dibaca sekali per permintaan; bila tabel belum ada, pakai nilai bawaan.
export const getSettings = cache(async () => {
  const s = { ...DEFAULTS, img: {} };
  try {
    for (const r of await sql`select key, value from app_settings`) if (r.key in DEFAULTS) s[r.key] = r.value;
    for (const r of await sql`select key, extract(epoch from updated_at)::bigint::text as v from app_images`) s.img[r.key] = r.v;
  } catch {}
  return s;
});

export const imgUrl = (s, key, fallback = null) => (s.img[key] ? `/aset/${key}?v=${s.img[key]}` : fallback);

const mix = (hex, pct) => {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, f = (c) => Math.round(c + (255 - c) * pct);
  return '#' + [f(r), f(g), f(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
};

export const themeCss = (s) => {
  const c = COLOR_OK.test(s.color) ? s.color : DEFAULTS.color;
  return `html:root{--brand:${c};--bt2:${c};--bt1:${mix(c, 0.3)};--g1:${mix(c, 0.35)};--g2:${mix(c, 0.6)};--brand2:${mix(c, 0.9)};--c1:${mix(c, 0.88)}}`;
};

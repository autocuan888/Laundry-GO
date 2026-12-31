import sharp from 'sharp';
import { sql } from '../../../lib/db';

export const dynamic = 'force-dynamic';

const FALLBACK = { 180: '/apple-touch-icon.png', 192: '/icon-192.png', 512: '/icon-512.png' };

// Ikon aplikasi untuk layar utama: dibuat dari logo yang diunggah di Pengaturan (latar putih, ada ruang di tepi).
// Bila belum ada logo, dipakai ikon bawaan.
export async function GET(req, { params }) {
  const { size } = await params, n = Number(size);
  if (!FALLBACK[n]) return new Response('Ukuran tidak tersedia', { status: 404 });
  let a;
  try { [a] = await sql`select encode(data, 'base64') as b64 from app_images where key = 'logo'`; } catch {}
  if (!a) return Response.redirect(new URL(FALLBACK[n], req.url), 302);
  try {
    const inner = Math.round(n * 0.7);
    const logo = await sharp(Buffer.from(a.b64, 'base64')).resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const png = await sharp({ create: { width: n, height: n, channels: 4, background: '#ffffff' } }).composite([{ input: logo, gravity: 'center' }]).png().toBuffer();
    return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' } });
  } catch {
    return Response.redirect(new URL(FALLBACK[n], req.url), 302);
  }
}

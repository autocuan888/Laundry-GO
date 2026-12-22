import { sql } from '../../../lib/db';
import { ASSET_KEYS } from '../../../lib/settings';

export const dynamic = 'force-dynamic';

// Gambar merek (logo, maskot, banner). Sengaja publik karena dipakai di halaman login.
export async function GET(req, { params }) {
  const { key } = await params;
  if (!ASSET_KEYS.includes(key)) return new Response('Tidak ditemukan', { status: 404 });
  const [a] = await sql`select mime, encode(data, 'base64') as b64 from app_images where key = ${key}`;
  if (!a) return new Response('Tidak ditemukan', { status: 404 });
  return new Response(new Uint8Array(Buffer.from(a.b64, 'base64')), { headers: { 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=3600' } });
}

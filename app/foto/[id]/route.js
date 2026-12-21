import { sql } from '../../../lib/db';
import { currentUser } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const me = await currentUser();
  if (!me) return new Response('Tidak diizinkan', { status: 401 });
  const { id } = await params;
  const [p] = await sql`select p.mime, encode(p.data, 'base64') as b64, o.branch_id from order_photos p join orders o on o.id = p.order_id where p.id = ${Number(id) || 0}`;
  if (!p || (me.role !== 'Pemilik' && p.branch_id !== me.branch_id)) return new Response('Tidak ditemukan', { status: 404 });
  return new Response(new Uint8Array(Buffer.from(p.b64, 'base64')), { headers: { 'Content-Type': p.mime, 'Cache-Control': 'private, max-age=86400' } });
}

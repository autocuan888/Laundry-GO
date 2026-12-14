import { sql } from '../../../lib/db';
import { currentUser } from '../../../lib/auth';
import { ST } from '../../../lib/util';

export const dynamic = 'force-dynamic';

const cell = (c) => {
  c = c == null ? '' : c;
  if (typeof c === 'string' && /^[=+\-@]/.test(c)) c = "'" + c;
  return '"' + String(c).replace(/"/g, '""') + '"';
};
const csv = (rows) => '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n');

export async function GET(req) {
  const me = await currentUser();
  if (!me || (me.role !== 'Pemilik' && me.role !== 'Admin Gerai')) return new Response('Tidak diizinkan', { status: 403 });
  const u = new URL(req.url), type = u.searchParams.get('type'), m = u.searchParams.get('m') || '';
  if (!/^\d{4}-\d{2}$/.test(m)) return new Response('Bulan tidak valid', { status: 400 });
  const scope = me.role === 'Pemilik' ? Number(u.searchParams.get('b')) || null : me.branch_id;
  let rows;
  if (type === 'order') {
    const r = await sql`select o.no, to_char(o.created_at at time zone 'Asia/Jakarta', 'YYYY-MM-DD') as tgl, b.name as gerai, o.customer_name, o.phone, o.items, o.kg, o.total, o.status, o.canceled, o.staff, o.note,
      coalesce((select sum(amount) from payments where order_id = o.id), 0)::int as paid
      from orders o join branches b on b.id = o.branch_id where (${scope}::int is null or o.branch_id = ${scope}) and to_char(o.created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${m} order by o.created_at`;
    rows = [['No', 'Tanggal', 'Gerai', 'Pelanggan', 'Telepon', 'Layanan', 'Berat kg', 'Total', 'Dibayar', 'Sisa', 'Status', 'Karyawan', 'Catatan']]
      .concat(r.map((o) => [o.no, o.tgl, o.gerai, o.customer_name, o.phone, o.items.map((i) => `${i.q} ${i.u} ${i.n}`).join('; '), Number(o.kg), o.total, o.paid, Math.max(0, o.total - o.paid), o.canceled ? 'Batal' : ST[o.status], o.staff, o.note]));
  } else if (type === 'ringkasan') {
    const [mp] = await sql`select coalesce(sum(p.amount), 0)::int as om from payments p join orders o on o.id = p.order_id where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) and to_char(p.created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${m}`;
    const [ex] = await sql`select coalesce(sum(amount), 0)::int as ex from expenses where (${scope}::int is null or branch_id = ${scope}) and to_char(date, 'YYYY-MM') = ${m}`;
    const [mo] = await sql`select count(*)::int as n, coalesce(sum(kg), 0)::float as kg from orders where not canceled and (${scope}::int is null or branch_id = ${scope}) and to_char(created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${m}`;
    const sv = await sql`select i->>'n' as name, sum((i->>'q')::numeric)::float as q, max(i->>'u') as u, sum((i->>'q')::numeric * (i->>'p')::numeric)::int as v from orders o, jsonb_array_elements(o.items) i where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) and to_char(o.created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${m} group by 1 order by v desc`;
    const st = await sql`select staff, count(*)::int as n, sum(total)::int as v from orders where not canceled and (${scope}::int is null or branch_id = ${scope}) and to_char(created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${m} group by 1 order by v desc`;
    rows = [['Ringkasan', m], ['Omzet', mp.om], ['Pengeluaran', ex.ex], ['Laba kotor', mp.om - ex.ex], ['Order', mo.n], ['Berat kg', mo.kg], [], ['Layanan', 'Jumlah', 'Satuan', 'Nilai']]
      .concat(sv.map((x) => [x.name, x.q, x.u, x.v]), [[], ['Karyawan', 'Order', 'Nilai']], st.map((x) => [x.staff, x.n, x.v]));
  } else return new Response('Jenis tidak dikenal', { status: 400 });
  return new Response(csv(rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${type}-${m}.csv"` } });
}

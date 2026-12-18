import { sql } from '../../../lib/db';
import { currentUser } from '../../../lib/auth';

export const dynamic = 'force-dynamic';
const cell = (c) => { c = c == null ? '' : c; if (typeof c === 'string' && /^[=+\-@]/.test(c)) c = "'" + c; return '"' + String(c).replace(/"/g, '""') + '"'; };

export async function GET(req) {
  const me = await currentUser();
  if (!me || me.role !== 'Pemilik') return new Response('Tidak diizinkan', { status: 403 });
  const u = new URL(req.url), m = u.searchParams.get('m') || '', scope = Number(u.searchParams.get('b')) || null;
  if (!/^\d{4}-\d{2}$/.test(m)) return new Response('Bulan tidak valid', { status: 400 });
  const r = await sql`select u.name, b.name as gerai, u.daily_rate, u.commission_pct::float as com,
    (select count(*) from attendance a where a.user_id = u.id and to_char(a.date, 'YYYY-MM') = ${m})::int as days,
    (select coalesce(sum(extract(epoch from (a.clock_out - a.clock_in)) / 3600), 0) from attendance a where a.user_id = u.id and a.clock_out is not null and to_char(a.date, 'YYYY-MM') = ${m})::float as hours,
    (select coalesce(sum(o.total), 0) from orders o where o.created_by = u.id and not o.canceled and to_char(o.created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${m})::int as sales
    from users u left join branches b on b.id = u.branch_id where u.active and u.role <> 'Pemilik' and (${scope}::int is null or u.branch_id = ${scope}) order by u.branch_id, u.id`;
  const rows = [['Karyawan', 'Gerai', 'Bulan', 'Hari hadir', 'Jam', 'Upah/hari', 'Komisi %', 'Penjualan', 'Upah', 'Komisi', 'Total']]
    .concat(r.map((x) => { const w = x.days * x.daily_rate, c = Math.round((x.sales * x.com) / 100); return [x.name, x.gerai, m, x.days, x.hours.toFixed(1), x.daily_rate, x.com, x.sales, w, c, w + c]; }));
  return new Response('\ufeff' + rows.map((x) => x.map(cell).join(',')).join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="gaji-${m}.csv"` } });
}

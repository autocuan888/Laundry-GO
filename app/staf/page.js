import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { rp, wibDay } from '../../lib/util';
import Shell from '../../components/Shell';
import { clockIn, clockOut, saveRate } from '../actions';

export const dynamic = 'force-dynamic';
const tm = (d) => new Date(d).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' });

export default async function Staf({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const own = me.role === 'Pemilik';
  const branches = await sql`select * from branches where active order by id`;
  const bsel = own ? Number(sp.b) || 0 : me.branch_id, scope = bsel || null;
  const day = wibDay(), mon = /^\d{4}-\d{2}$/.test(sp.m || '') ? sp.m : day.slice(0, 7);
  const today = await sql`select a.*, u.name, b.name as branch_name from attendance a join users u on u.id = a.user_id left join branches b on b.id = a.branch_id
    where a.date = ${day}::date and (${scope}::int is null or a.branch_id = ${scope}) order by a.clock_in`;
  const mine = today.find((a) => a.user_id === me.id);
  const pay = own ? await sql`select u.id, u.name, u.role, b.name as branch_name, u.daily_rate, u.commission_pct::float as com,
    (select count(*) from attendance a where a.user_id = u.id and to_char(a.date, 'YYYY-MM') = ${mon})::int as days,
    (select coalesce(sum(extract(epoch from (a.clock_out - a.clock_in)) / 3600), 0) from attendance a where a.user_id = u.id and a.clock_out is not null and to_char(a.date, 'YYYY-MM') = ${mon})::float as hours,
    (select coalesce(sum(o.total), 0) from orders o where o.created_by = u.id and not o.canceled and to_char(o.created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${mon})::int as sales
    from users u left join branches b on b.id = u.branch_id where u.active and u.role <> 'Pemilik' and (${scope}::int is null or u.branch_id = ${scope}) order by u.branch_id, u.id` : [];
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Staf dan absensi</h2>
      {own && (
        <nav className="chips">
          <a className={!bsel ? 'on' : ''} href="/staf">Semua gerai</a>
          {branches.map((b) => <a key={b.id} className={bsel === b.id ? 'on' : ''} href={`/staf?b=${b.id}`}>{b.name}</a>)}
        </nav>
      )}
      {!own && (
        <div className="card">
          <b>Absensi saya hari ini</b>
          <div className="mu">{mine ? `Masuk ${tm(mine.clock_in)}${mine.clock_out ? ' · Pulang ' + tm(mine.clock_out) : ''}` : 'Belum absen'}</div>
          <div className="acts">
            {!mine && <form action={clockIn}><button className="btn">Masuk</button></form>}
            {mine && !mine.clock_out && <form action={clockOut}><button className="btn">Pulang</button></form>}
          </div>
        </div>
      )}
      <h2>Hadir hari ini</h2>
      {today.map((a) => (
        <div className="card" key={a.id}><div className="hr"><b>{a.name}</b><span className="mu">{a.branch_name}</span><span className="pill ok">{tm(a.clock_in)}{a.clock_out ? ' – ' + tm(a.clock_out) : ' · bekerja'}</span></div></div>
      ))}
      {!today.length && <p className="mu">Belum ada yang absen hari ini.</p>}

      {own && (
        <section>
          <h2>Gaji dan komisi</h2>
          <form action="/staf" className="card"><div className="row"><input type="month" name="m" defaultValue={mon} />{bsel ? <input type="hidden" name="b" value={bsel} /> : null}<button className="btn alt">Tampilkan</button></div></form>
          {pay.map((u) => {
            const wage = u.days * u.daily_rate, com = Math.round((u.sales * u.com) / 100);
            return (
              <div className="card" key={u.id}>
                <div className="hr"><b>{u.name}</b><span className="mu">{u.role} · {u.branch_name}</span></div>
                <form action={saveRate}>
                  <input type="hidden" name="id" value={u.id} /><input type="hidden" name="m" value={mon} />
                  <div className="row"><input name="rate" type="number" min="0" defaultValue={u.daily_rate || ''} placeholder="Upah per hari" /><input name="com" type="number" min="0" step="0.1" defaultValue={u.com || ''} placeholder="Komisi %" /></div>
                  <button className="btn alt" style={{ marginTop: 6 }}>Simpan tarif</button>
                </form>
                <div className="mu" style={{ marginTop: 8 }}>Hadir {u.days} hari · {u.hours.toFixed(1)} jam · Upah {rp(wage)} · Komisi {rp(com)} (dari penjualan {rp(u.sales)})</div>
                <b>Total {rp(wage + com)}</b>
              </div>
            );
          })}
          {!pay.length && <p className="mu">Belum ada karyawan.</p>}
          <div className="acts"><a className="btn alt" href={`/staf/csv?m=${mon}${bsel ? '&b=' + bsel : ''}`}>⬇ CSV gaji</a></div>
        </section>
      )}
    </Shell>
  );
}

import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { rp, wibDay } from '../../lib/util';
import Shell from '../../components/Shell';
import { addExpense, delExpense, closeCash } from '../actions';

export const dynamic = 'force-dynamic';
const D = /^\d{4}-\d{2}-\d{2}$/, M = /^\d{4}-\d{2}$/;

export default async function Laporan({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const own = me.role === 'Pemilik';
  if (!own && me.role !== 'Admin Gerai') redirect('/dashboard');
  const sp = await searchParams;
  const branches = await sql`select * from branches order by id`;
  const bsel = own ? Number(sp.b) || 0 : me.branch_id, scope = bsel || null;
  const day = D.test(sp.d || '') ? sp.d : wibDay(), mon = M.test(sp.m || '') ? sp.m : day.slice(0, 7);
  const back = `/laporan?d=${day}${bsel ? '&b=' + bsel : ''}`;

  const [pay] = await sql`select coalesce(sum(p.amount), 0)::int as om, coalesce(sum(p.amount) filter (where p.method = 'Tunai'), 0)::int as cash
    from payments p join orders o on o.id = p.order_id where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) and (p.created_at at time zone 'Asia/Jakarta')::date = ${day}::date`;
  const methods = await sql`select p.method, sum(p.amount)::int as a from payments p join orders o on o.id = p.order_id
    where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) and (p.created_at at time zone 'Asia/Jakarta')::date = ${day}::date group by 1`;
  const exps = await sql`select * from expenses where (${scope}::int is null or branch_id = ${scope}) and date = ${day}::date order by id desc`;
  const [ord] = await sql`select count(*)::int as n, coalesce(sum(kg), 0)::float as kg from orders where not canceled and (${scope}::int is null or branch_id = ${scope}) and (created_at at time zone 'Asia/Jakarta')::date = ${day}::date`;
  const [pi] = await sql`select coalesce(sum(o.total - coalesce(p.paid, 0)), 0)::int as a from orders o left join (select order_id, sum(amount) as paid from payments group by order_id) p on p.order_id = o.id
    where not o.canceled and o.total > coalesce(p.paid, 0) and (${scope}::int is null or o.branch_id = ${scope})`;
  const perB = scope ? [] : await sql`select b.name,
    (select coalesce(sum(p.amount), 0) from payments p join orders o on o.id = p.order_id where o.branch_id = b.id and not o.canceled and (p.created_at at time zone 'Asia/Jakarta')::date = ${day}::date)::int as om,
    (select count(*) from orders o where o.branch_id = b.id and not o.canceled and (o.created_at at time zone 'Asia/Jakarta')::date = ${day}::date)::int as n from branches b order by b.id`;
  const wk = await sql`select (p.created_at at time zone 'Asia/Jakarta')::date::text as d, sum(p.amount)::int as a from payments p join orders o on o.id = p.order_id
    where not o.canceled and p.created_at > now() - interval '9 days' and (${scope}::int is null or o.branch_id = ${scope}) group by 1`;
  const [cl] = scope ? await sql`select c.*, u.name as by_name from closings c left join users u on u.id = c.by_user where c.branch_id = ${scope} and c.date = ${day}::date` : [];

  const [mp] = await sql`select coalesce(sum(p.amount), 0)::int as om from payments p join orders o on o.id = p.order_id where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) and to_char(p.created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${mon}`;
  const [me2] = await sql`select coalesce(sum(amount), 0)::int as ex from expenses where (${scope}::int is null or branch_id = ${scope}) and to_char(date, 'YYYY-MM') = ${mon}`;
  const [mo] = await sql`select count(*)::int as n, coalesce(sum(kg), 0)::float as kg from orders where not canceled and (${scope}::int is null or branch_id = ${scope}) and to_char(created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${mon}`;
  const bySvc = await sql`select i->>'n' as name, sum((i->>'q')::numeric)::float as q, max(i->>'u') as u, sum((i->>'q')::numeric * (i->>'p')::numeric)::int as v
    from orders o, jsonb_array_elements(o.items) i where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) and to_char(o.created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${mon} group by 1 order by v desc`;
  const byStaff = await sql`select o.staff, count(*)::int as n, sum(o.total)::int as v from orders o where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) and to_char(o.created_at at time zone 'Asia/Jakarta', 'YYYY-MM') = ${mon} group by 1 order by v desc`;

  const exTotal = exps.reduce((a, x) => a + x.amount, 0), expected = pay.cash - exTotal;
  const days = Array.from({ length: 7 }, (_, i) => { const t = new Date(Date.now() + (i - 6) * 864e5), d = t.toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).slice(0, 10); return [d, wk.find((x) => x.d === d)?.a || 0]; });
  const mx = Math.max(1, ...days.map((d) => d[1]));
  const csvQ = `m=${mon}${bsel ? '&b=' + bsel : ''}`;

  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Laporan</h2>
      {sp.e && <div className="err">{sp.e === 'exp' ? 'Isi gerai, keterangan, dan jumlah pengeluaran' : 'Isi uang tunai di laci dan pilih gerai'}</div>}
      {own && (
        <nav className="chips">
          <a className={!bsel ? 'on' : ''} href={`/laporan?d=${day}`}>Semua gerai</a>
          {branches.map((b) => <a key={b.id} className={bsel === b.id ? 'on' : ''} href={`/laporan?d=${day}&b=${b.id}`}>{b.name}</a>)}
        </nav>
      )}
      <form action="/laporan" className="card"><label style={{ marginTop: 0 }}>Tanggal laporan</label><div className="row"><input type="date" name="d" defaultValue={day} />{bsel ? <input type="hidden" name="b" value={bsel} /> : null}<button className="btn alt">Tampilkan</button></div></form>
      <div className="sts">
        <div className="st c1"><div className="mu">Omzet (uang masuk)</div><b>{rp(pay.om)}</b></div>
        <div className="st c3"><div className="mu">Pengeluaran</div><b>{rp(exTotal)}</b></div>
        <div className="st c2"><div className="mu">Laba kotor</div><b>{rp(pay.om - exTotal)}</b></div>
        <div className="st c4"><div className="mu">Piutang total</div><b>{rp(pi.a)}</b></div>
        <div className="st c1"><div className="mu">Order masuk</div><b>{ord.n}</b></div>
        <div className="st c2"><div className="mu">Berat masuk</div><b>{ord.kg} kg</b></div>
      </div>
      <p className="mu">{methods.map((m) => `${m.method}: ${rp(m.a)}`).join(' · ') || 'Belum ada pembayaran pada tanggal ini'}</p>
      {!scope && perB.map((b) => <div className="card" key={b.name}><b>{b.name}</b>: {rp(b.om)} <span className="mu">· {b.n} order</span></div>)}

      <h2>Tutup kas</h2>
      {!scope ? <p className="mu">Pilih satu gerai untuk tutup kas.</p> : cl ? (
        <div className="card">✅ Ditutup oleh {cl.by_name}<br />Seharusnya {rp(cl.expected)} · Dihitung {rp(cl.counted)} · Selisih <b>{rp(cl.diff)}</b></div>
      ) : (
        <form className="card" action={closeCash}>
          <div className="mu">Kas tunai seharusnya: {rp(expected)} (tunai masuk dikurangi pengeluaran)</div>
          <input type="hidden" name="date" value={day} />{own && <input type="hidden" name="branch" value={scope} />}
          <label>Uang tunai di laci (hitung fisik)</label><input name="counted" type="number" min="0" required />
          <button className="btn" style={{ marginTop: 8 }}>Tutup kas</button>
        </form>
      )}

      <h2>Pengeluaran</h2>
      <form className="card" action={addExpense}>
        <input type="hidden" name="date" value={day} />
        {own && (scope ? <input type="hidden" name="branch" value={scope} /> : <select name="branch" required defaultValue=""><option value="">Pilih gerai</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>)}
        <div className="row"><input name="desc" placeholder="Keterangan" required /><input name="amount" type="number" min="1" placeholder="Jumlah Rp" required /></div>
        <button className="btn" style={{ marginTop: 8 }}>Tambah</button>
      </form>
      {exps.map((x) => (
        <div className="card" key={x.id}><div className="hr"><b>{x.description}</b><span>{rp(x.amount)}</span>
          <form action={delExpense} style={{ marginLeft: 'auto' }}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="back" value={back} /><button className="btn alt">✕</button></form></div></div>
      ))}

      <h2>Omzet 7 hari</h2>
      {days.map((d) => <div key={d[0]}><div className="mu">{d[0].slice(5)} · {rp(d[1])}</div><div style={{ height: 10, borderRadius: 5, background: '#7fb4ee', margin: '2px 0 8px', width: Math.max(2, (d[1] / mx) * 100) + '%' }} /></div>)}

      <h2>Laporan bulanan</h2>
      <form action="/laporan" className="card"><input type="hidden" name="d" value={day} />{bsel ? <input type="hidden" name="b" value={bsel} /> : null}<div className="row"><input type="month" name="m" defaultValue={mon} /><button className="btn alt">Tampilkan</button></div></form>
      <div className="sts">
        <div className="st c1"><div className="mu">Omzet</div><b>{rp(mp.om)}</b></div>
        <div className="st c3"><div className="mu">Pengeluaran</div><b>{rp(me2.ex)}</b></div>
        <div className="st c2"><div className="mu">Laba kotor</div><b>{rp(mp.om - me2.ex)}</b></div>
        <div className="st c4"><div className="mu">Order · Berat</div><b>{mo.n} · {mo.kg} kg</b></div>
      </div>
      <h4>Per layanan</h4>{bySvc.map((s) => <div className="mu" key={s.name}>{s.name}: {s.q} {s.u} · {rp(s.v)}</div>)}{!bySvc.length && <div className="mu">-</div>}
      <h4>Per karyawan penerima</h4>{byStaff.map((s) => <div className="mu" key={s.staff}>{s.staff || '-'}: {s.n} order · {rp(s.v)}</div>)}{!byStaff.length && <div className="mu">-</div>}
      <div className="acts" style={{ marginTop: 12 }}>
        <a className="btn" href={`/laporan/csv?type=order&${csvQ}`}>⬇ CSV order</a>
        <a className="btn alt" href={`/laporan/csv?type=ringkasan&${csvQ}`}>⬇ CSV ringkasan</a>
      </div>
    </Shell>
  );
}

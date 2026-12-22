import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { rp, fmt } from '../../lib/util';
import Shell from '../../components/Shell';
import { addComplaint, advanceComplaint } from '../actions';

export const dynamic = 'force-dynamic';
const MSG = { order: 'Nomor order tidak ditemukan', desc: 'Isi uraian komplain' };

export default async function Komplain({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const own = me.role === 'Pemilik', adm = own || me.role === 'Admin Gerai';
  const branches = await sql`select * from branches where active order by id`;
  const bsel = own ? Number(sp.b) || 0 : me.branch_id, scope = bsel || null;
  const list = await sql`select c.*, b.name as branch_name, u.name as by_name from complaints c join branches b on b.id = c.branch_id left join users u on u.id = c.by_user
    where (${scope}::int is null or c.branch_id = ${scope}) order by (c.status = 'Selesai'), c.created_at desc limit 100`;
  const recent = await sql`select no, customer_name from orders where (${scope}::int is null or branch_id = ${scope}) order by created_at desc limit 50`;
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Komplain</h2>
      {MSG[sp.e] && <div className="err">{MSG[sp.e]}</div>}
      {own && (
        <nav className="chips">
          <a className={!bsel ? 'on' : ''} href="/komplain">Semua gerai</a>
          {branches.map((b) => <a key={b.id} className={bsel === b.id ? 'on' : ''} href={`/komplain?b=${b.id}`}>{b.name}</a>)}
        </nav>
      )}
      <details className="card">
        <summary><b>+ Catat komplain</b></summary>
        <form action={addComplaint}>
          <label>Nomor order</label><input name="no" list="ol" placeholder="mis. A1212-001X" autoComplete="off" required />
          <datalist id="ol">{recent.map((o) => <option key={o.no} value={o.no}>{o.customer_name}</option>)}</datalist>
          <div className="row">
            <div><label>Jenis</label><select name="type"><option>Luntur</option><option>Noda tidak hilang</option><option>Rusak</option><option>Hilang/tertukar</option><option>Terlambat</option><option>Lainnya</option></select></div>
            <div><label>Solusi</label><select name="solution"><option>Cuci ulang</option><option>Diskon</option><option>Ganti rugi</option><option>Lainnya</option></select></div>
          </div>
          <label>Nominal ganti rugi atau diskon (Rp)</label><input name="amount" type="number" min="0" />
          <label>Uraian</label><textarea name="desc" rows="2" required />
          <button className="btn" style={{ marginTop: 8 }}>Simpan komplain</button>
        </form>
      </details>
      {list.map((c) => (
        <div className="card" key={c.id}>
          <div className="hr"><b>{c.order_no}</b><span className="mu">{c.customer_name}{!bsel ? ' · ' + c.branch_name : ''}</span><span className={'pill ' + (c.status === 'Selesai' ? 'ok' : 'bad')}>{c.status}</span></div>
          <div>{c.type} · {c.solution}{c.amount ? ' · ' + rp(c.amount) : ''}</div>
          <div className="mu">{c.description}</div>
          <div className="mu">{fmt(c.created_at)} · {c.by_name}</div>
          {c.status !== 'Selesai' && adm && <form className="acts" action={advanceComplaint}><input type="hidden" name="id" value={c.id} /><button className="btn alt">{c.status === 'Baru' ? 'Proses' : 'Selesaikan'}</button></form>}
          {c.status === 'Selesai' && c.expense_id && <div className="mu">Ganti rugi tercatat sebagai pengeluaran.</div>}
        </div>
      ))}
      {!list.length && <p className="mu">Belum ada komplain.</p>}
    </Shell>
  );
}

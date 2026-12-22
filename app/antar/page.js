import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { rp, fmt } from '../../lib/util';
import Shell from '../../components/Shell';
import { courierDone } from '../actions';

export const dynamic = 'force-dynamic';

export default async function Antar({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const own = me.role === 'Pemilik';
  const branches = await sql`select * from branches where active order by id`;
  const bsel = own ? Number(sp.b) || 0 : me.branch_id, scope = bsel || null;
  const list = await sql`select o.*, b.name as branch_name from orders o join branches b on b.id = o.branch_id
    where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) and ((o.pickup and not o.pickup_done) or (o.delivery and not o.delivery_done)) order by o.created_at`;
  const tasks = [], waiting = [];
  for (const o of list) {
    if (o.pickup && !o.pickup_done) tasks.push({ o, kind: 'pickup', label: '📥 Jemput' });
    if (o.delivery && !o.delivery_done) (o.status >= 4 ? tasks : waiting).push(o.status >= 4 ? { o, kind: 'delivery', label: '📤 Antar' } : o);
  }
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Antar-jemput</h2>
      {own && (
        <nav className="chips">
          <a className={!bsel ? 'on' : ''} href="/antar">Semua gerai</a>
          {branches.map((b) => <a key={b.id} className={bsel === b.id ? 'on' : ''} href={`/antar?b=${b.id}`}>{b.name}</a>)}
        </nav>
      )}
      {tasks.map(({ o, kind, label }) => (
        <div className="card" key={o.id + kind}>
          <div className="hr"><b>{label}: {o.customer_name}</b><span className="mu">{o.no}{!bsel ? ' · ' + o.branch_name : ''}</span></div>
          <div>{o.address || <span className="mu">Alamat belum diisi</span>}</div>
          <div className="mu">{o.phone}{o.zone ? ' · ' + o.zone : ''} · Ongkir {rp(o.fee)}{kind === 'delivery' ? ' · selesai ' + fmt(o.due_at) : ''}</div>
          <div className="acts">
            {o.address && <a className="btn alt" target="_blank" rel="noopener" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}`}>🗺️ Peta</a>}
            <form action={courierDone}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="kind" value={kind} /><button className="btn">Selesai</button></form>
          </div>
        </div>
      ))}
      {!tasks.length && <p className="mu">Tidak ada tugas jemput atau antar.</p>}
      {waiting.length > 0 && (<><h2>Menunggu cucian siap ({waiting.length})</h2>{waiting.map((o) => <div className="mu" key={o.id}>{o.no} · {o.customer_name} · {o.address || 'tanpa alamat'}</div>)}</>)}
    </Shell>
  );
}

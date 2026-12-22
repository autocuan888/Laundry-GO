import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import Shell from '../../components/Shell';
import OrderCard from '../../components/OrderCard';
import { getSettings } from '../../lib/settings';

export const dynamic = 'force-dynamic';
const MSG = { unpaid: 'Lunasi order sebelum diselesaikan', reason: 'Isi alasan pembatalan' };
const FILTERS = [['aktif', 'Aktif'], ['siap', 'Siap diambil'], ['selesai', 'Selesai'], ['semua', 'Semua']];

export default async function Order({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const S = await getSettings();
  const hd = await headers(), base = `${hd.get('x-forwarded-proto') || 'https'}://${hd.get('host')}`;
  const own = me.role === 'Pemilik', adm = own || me.role === 'Admin Gerai';
  const branches = await sql`select * from branches where active order by id`;
  const bsel = own ? Number(sp.b) || 0 : me.branch_id, scope = bsel || null;
  const f = FILTERS.some((x) => x[0] === sp.f) ? sp.f : 'aktif', q = String(sp.q || '').trim().toLowerCase();
  let orders = await sql`select o.*, b.name as branch_name, coalesce(p.paid, 0)::int as paid
    from orders o join branches b on b.id = o.branch_id
    left join (select order_id, sum(amount) as paid from payments group by order_id) p on p.order_id = o.id
    where (${scope}::int is null or o.branch_id = ${scope}) and not o.canceled order by o.created_at desc limit 150`;
  if (f === 'aktif') orders = orders.filter((o) => o.status < 5);
  else if (f === 'siap') orders = orders.filter((o) => o.status === 4);
  else if (f === 'selesai') orders = orders.filter((o) => o.status === 5);
  if (q) orders = orders.filter((o) => (o.no + o.customer_name + o.phone).toLowerCase().includes(q));
  const ids = orders.map((o) => o.id).join(',');
  const ph = ids ? await sql`select id, order_id, kind from order_photos where order_id = any(string_to_array(${ids}, ',')::int[]) order by id` : [];
  const photoMap = {};
  for (const x of ph) (photoMap[x.order_id] ||= []).push(x);
  const href = (nf, nb) => `/order?f=${nf}${nb ? '&b=' + nb : ''}${q ? '&q=' + encodeURIComponent(q) : ''}`;
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Order</h2>
      {MSG[sp.e] && <div className="err">{MSG[sp.e]}</div>}
      {own && (
        <nav className="chips">
          <a className={!bsel ? 'on' : ''} href={href(f, 0)}>Semua gerai</a>
          {branches.map((b) => <a key={b.id} className={bsel === b.id ? 'on' : ''} href={href(f, b.id)}>{b.name}</a>)}
        </nav>
      )}
      <nav className="chips">{FILTERS.map((x) => <a key={x[0]} className={f === x[0] ? 'on' : ''} href={href(x[0], bsel)}>{x[1]}</a>)}</nav>
      <form action="/order" style={{ marginBottom: 10 }}><input type="hidden" name="f" value={f} />{own && bsel ? <input type="hidden" name="b" value={bsel} /> : null}<input name="q" defaultValue={sp.q || ''} placeholder="Cari nomor order, nama, atau telepon" /></form>
      {orders.map((o) => <OrderCard key={o.id} o={o} adm={adm} showBranch={!bsel} base={base} photos={photoMap[o.id] || []} greet={S.wa_greeting} />)}
      {!orders.length && <p className="mu">Tidak ada order.</p>}
    </Shell>
  );
}

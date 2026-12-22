import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { rp } from '../../lib/util';
import Shell from '../../components/Shell';
import { getSettings } from '../../lib/settings';

export const dynamic = 'force-dynamic';

export default async function Pelanggan({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const S = await getSettings(), R = S.reward_stamps;
  const q = String(sp.q || '').trim().toLowerCase();
  let list = await sql`select c.*, count(o.id) filter (where not o.canceled)::int as orders,
    coalesce(sum(o.total) filter (where not o.canceled), 0)::int as spent
    from customers c left join orders o on o.customer_id = c.id group by c.id order by spent desc, c.id desc limit 300`;
  if (q) list = list.filter((c) => (c.name + c.phone).toLowerCase().includes(q));
  const wa = (c) => {
    let p = String(c.phone || '').replace(/\D/g, '');
    if (p.startsWith('0')) p = '62' + p.slice(1);
    return p ? `https://wa.me/${p}?text=${encodeURIComponent(`Halo ${c.name}, terima kasih sudah mencuci di tempat kami. Cap loyalitas Anda: ${Math.min(c.stamps, R)}/${R}. ${S.wa_greeting}`)}` : null;
  };
  const gifts = list.filter((c) => c.stamps >= R).length;
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Pelanggan</h2>
      <p className="mu">{list.length} pelanggan · {gifts} berhak hadiah 🎁 ({R} cap = gratis cuci {S.reward_kg} kg, 1 cap per {S.kg_per_stamp} kg)</p>
      <form action="/pelanggan" style={{ marginBottom: 10 }}><input name="q" defaultValue={sp.q || ''} placeholder="Cari nama atau telepon" /></form>
      {list.map((c) => (
        <div className="card" key={c.id}>
          <div className="hr"><b>{c.name}</b><span className="mu">{c.phone}</span>{c.stamps >= R && <span className="pill ok">Hadiah tersedia 🎁</span>}</div>
          <div className="stp">{Array.from({ length: R }, (_, i) => <i key={i} className={i < Math.min(c.stamps, R) ? 'on' : ''} />)}</div>
          <div className="mu">Cap {c.stamps}/{R} · {c.orders} order · {rp(c.spent)}</div>
          {wa(c) && <div className="acts"><a className="btn alt" href={wa(c)} target="_blank" rel="noopener">💬 WhatsApp</a></div>}
        </div>
      ))}
      {!list.length && <p className="mu">Belum ada pelanggan. Data terisi otomatis saat order dibuat.</p>}
    </Shell>
  );
}

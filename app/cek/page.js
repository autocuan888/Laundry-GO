import { sql } from '../../lib/db';
import { getSettings } from '../../lib/settings';
import { clientIp, peek, hit } from '../../lib/rate';
import { ST, rp, fmt } from '../../lib/util';

export const dynamic = 'force-dynamic';

export default async function Cek({ searchParams }) {
  const sp = await searchParams;
  const no = String(sp.no || '').trim().toUpperCase(), t = String(sp.t || '').trim();
  const S = await getSettings(), ip = await clientIp();
  let o = null, bad = false, limited = false;
  if (no && ((await peek('cek:no:' + no, 8)) || (await peek('cek:ip:' + ip, 20)))) limited = true;
  else if (no) {
    const r = await sql`select o.no, o.customer_name, o.phone, o.status, o.due_at, o.total, o.items,
      coalesce((select sum(amount) from payments where order_id = o.id), 0)::int as paid
      from orders o where upper(o.no) = ${no} and not o.canceled`;
    o = r[0] || null;
    const ph = String(o?.phone || '').replace(/\D/g, '');
    if (!o || (ph && ph.slice(-4) !== t)) { o = null; bad = true; await hit('cek:no:' + no, 900); await hit('cek:ip:' + ip, 900); }
  }
  return (
    <main className="kio">
      <div className="kc">
        <div style={{ fontSize: 40 }}>🧺</div>
        <h1>Cek Status Cucian</h1>
        <div className="mu">{S.business_name}</div>
        <p className="mu">Masukkan nomor order di nota dan 4 digit terakhir nomor WhatsApp Anda.</p>
        <form method="get">
          <input name="no" placeholder="Nomor order, mis. A1212-001X" defaultValue={sp.no || ''} autoCapitalize="characters" required />
          <input name="t" placeholder="4 digit terakhir WhatsApp" inputMode="numeric" maxLength={4} defaultValue={sp.t || ''} />
          <button className="btn big" style={{ marginTop: 10 }}>Cek Status</button>
        </form>
        {limited && <div className="err">Terlalu banyak percobaan. Coba lagi dalam 15 menit.</div>}
        {bad && <div className="err">Order tidak ditemukan. Periksa nomor order dan 4 digit WhatsApp.</div>}
        {o && (
          <div style={{ textAlign: 'left', marginTop: 14 }}>
            <h3>Order {o.no}</h3>
            <div>Halo, {String(o.customer_name).split(' ')[0]}!</div>
            <div className="stp">{ST.map((s, i) => <i key={s} className={i <= o.status ? 'on' : ''} />)}</div>
            <b>{o.status === 4 ? 'Cucian siap diambil 🎉' : o.status === 5 ? 'Sudah diserahkan ✅' : 'Status: ' + ST[o.status]}</b>
            <div className="mu">{o.items.map((i) => `${i.q} ${i.u} ${i.n}`).join(', ')}</div>
            <div>Estimasi selesai: <b>{fmt(o.due_at)}</b></div>
            <div>Tagihan: <b>{o.total - o.paid > 0 ? 'Sisa ' + rp(o.total - o.paid) : 'Lunas ✅'}</b></div>
          </div>
        )}
      </div>
    </main>
  );
}

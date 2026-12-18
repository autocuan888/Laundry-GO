import { redirect, notFound } from 'next/navigation';
import { headers } from 'next/headers';
import QRCode from 'qrcode';
import { sql } from '../../../../lib/db';
import { currentUser } from '../../../../lib/auth';
import { RK, fmt } from '../../../../lib/util';
import PrintBtn from '../../../../components/PrintBtn';

export const dynamic = 'force-dynamic';

export default async function Label({ params }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const { no } = await params, key = decodeURIComponent(no);
  const [o] = await sql`select o.*, b.name as branch_name from orders o join branches b on b.id = o.branch_id where o.no = ${key}`;
  if (!o || (me.role !== 'Pemilik' && o.branch_id !== me.branch_id)) notFound();
  const h = await headers(), base = `${h.get('x-forwarded-proto') || 'https'}://${h.get('host')}`;
  const qr = await QRCode.toDataURL(`${base}/order?q=${encodeURIComponent(o.no)}&f=semua`, { margin: 1, width: 180 });
  const R = RK[o.rack], sum = o.items.map((i) => `${i.q} ${i.u} ${i.n}`).join(', ');
  return (
    <main className="lw">
      <div className="noprint">
        <h2 style={{ marginTop: 0 }}>Order {o.no} tersimpan</h2>
        <p className="mu">Tempel satu label di setiap tas, lalu taruh di rak berwarna {R[0]} agar tidak tercampur.</p>
        <div className="acts"><PrintBtn label="🖨️ Cetak label" /><a className="btn alt" href={`/order/${encodeURIComponent(o.no)}/nota`}>🧾 Nota</a><a className="btn alt" href="/order">Selesai</a></div>
      </div>
      {Array.from({ length: o.bags }, (_, i) => (
        <div className="lab" key={i} style={{ borderColor: R[1] }}>
          <span className="band" style={{ background: R[1] }}>Rak {R[0]}</span>
          <div className="no">{o.no}</div>
          <div><b>{o.customer_name}</b></div>
          <div>Tas {i + 1}/{o.bags} · {sum}{o.item_count ? ` · ${o.item_count} item` : ''}</div>
          <div>Estimasi: {fmt(o.due_at)}</div>
          {o.note && <div>⚠ {o.note}</div>}
          <img className="qr" src={qr} alt={`QR ${o.no}`} />
        </div>
      ))}
    </main>
  );
}

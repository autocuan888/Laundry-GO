import { redirect, notFound } from 'next/navigation';
import { headers } from 'next/headers';
import QRCode from 'qrcode';
import { sql } from '../../../../lib/db';
import { currentUser } from '../../../../lib/auth';
import { ST, rp, fmt } from '../../../../lib/util';
import PrintBtn from '../../../../components/PrintBtn';

export const dynamic = 'force-dynamic';

export default async function Nota({ params }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const { no } = await params, key = decodeURIComponent(no);
  const [o] = await sql`select o.*, b.name as branch_name, coalesce((select sum(amount) from payments where order_id = o.id), 0)::int as paid
    from orders o join branches b on b.id = o.branch_id where o.no = ${key}`;
  if (!o || (me.role !== 'Pemilik' && o.branch_id !== me.branch_id)) notFound();
  const h = await headers(), base = `${h.get('x-forwarded-proto') || 'https'}://${h.get('host')}`;
  const qr = await QRCode.toDataURL(`${base}/cek?no=${encodeURIComponent(o.no)}`, { margin: 1, width: 180 });
  const rest = o.total - o.paid;
  return (
    <main className="lw">
      <div className="noprint acts" style={{ marginBottom: 12 }}><PrintBtn label="🖨️ Cetak nota" /><a className="btn alt" href={`/order/${encodeURIComponent(o.no)}/label`}>🏷️ Label</a><a className="btn alt" href="/order">Kembali</a></div>
      <div className="nota">
        <div className="c"><b>LAUNDRY {String(o.branch_name).toUpperCase()}</b><br />Nota {o.no}<br />{fmt(o.created_at)}</div>
        <hr />
        <div>Pelanggan: {o.customer_name}</div>
        <hr />
        {o.items.map((i, k) => (<div key={k}><div>{i.n}</div><div className="r"><span>{i.q} {i.u} x {rp(i.p)}</span><span>{rp(i.q * i.p)}</span></div></div>))}
        {o.fee > 0 && <div className="r"><span>Ongkir</span><span>{rp(o.fee)}</span></div>}
        {o.discount > 0 && <div className="r"><span>Potongan loyalitas</span><span>-{rp(o.discount)}</span></div>}
        {Number(o.sub_discount) > 0 && <div className="r"><span>Potongan paket</span><span>-{rp(o.sub_discount)}</span></div>}
        <hr />
        <div className="r"><b>TOTAL</b><b>{rp(o.total)}</b></div>
        <div className="r"><span>Dibayar</span><span>{rp(o.paid)}</span></div>
        <div className="r"><span>{rest > 0 ? 'Sisa' : 'Status'}</span><span>{rest > 0 ? rp(rest) : 'LUNAS'}</span></div>
        <hr />
        <div>Status: {ST[o.status]}</div>
        <div>Estimasi selesai: {fmt(o.due_at)}</div>
        <div className="c" style={{ marginTop: 8 }}><img src={qr} alt="QR cek status" width="110" height="110" /><br />Pindai untuk cek status<br />(masukkan 4 digit terakhir WhatsApp)</div>
        <hr />
        <div style={{ fontSize: 12 }}>Cucian tidak diambil lebih dari 30 hari bukan tanggung jawab kami. Pengaduan maksimal 1x24 jam dengan membawa nota. Terima kasih!</div>
      </div>
    </main>
  );
}

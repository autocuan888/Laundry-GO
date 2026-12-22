import { ST, RK, rp, fmt } from '../lib/util';
import PhotoUpload from './PhotoUpload';
import { advance, payOrder, cancelOrder, rateOrder, deletePhoto } from '../app/actions';

export default function OrderCard({ o, adm, showBranch, base = '', photos = [], greet = '' }) {
  const R = RK[o.rack], rest = o.total - o.paid, nxt = ST[o.status + 1];
  const sum = o.items.map((i) => `${i.q} ${i.u} ${i.n}`).join(', ');
  let ph = String(o.phone || '').replace(/\D/g, '');
  if (ph.startsWith('0')) ph = '62' + ph.slice(1);
  const text = `Halo ${o.customer_name}, order ${o.no} (${sum}) total ${rp(o.total)}, ${rest <= 0 ? 'LUNAS' : 'sisa ' + rp(rest)}. Status: ${ST[o.status]}. Estimasi selesai ${fmt(o.due_at)}. Cek status: ${base}/cek?no=${o.no}${greet ? ' ' + greet : ''}`;
  const waHref = `https://wa.me/${ph}?text=${encodeURIComponent(text)}`;
  return (
    <div className="card">
      <div className="hr"><span className="dot" style={{ background: R[1] }} /><b>{o.no}</b><span className="mu">Rak {R[0]}{showBranch ? ' · ' + o.branch_name : ''}</span><span className="pill">{ST[o.status]}</span></div>
      <div><b>{o.customer_name}</b>{o.phone ? ' · ' + o.phone : ''}</div>
      <div className="mu">{sum} · {o.bags} tas{o.item_count ? ' · ' + o.item_count + ' item' : ''}</div>
      <div className="stp">{ST.map((s, i) => <i key={s} className={i <= o.status ? 'on' : ''} />)}</div>
      <div>{rp(o.total)} <span className={'pill ' + (rest <= 0 ? 'ok' : 'bad')}>{rest <= 0 ? 'Lunas' : o.paid ? 'Sisa ' + rp(rest) : 'Belum bayar'}</span></div>
      <div className="mu">Estimasi {fmt(o.due_at)}{o.pickup ? ' · jemput' : ''}{o.delivery ? ' · antar' : ''}</div>
      {o.note && <div className="err">⚠ {o.note}</div>}
      {photos.length > 0 && <div className="phs">{photos.map((p) => <span className="ph1" key={p.id}><a href={`/foto/${p.id}`} target="_blank" rel="noopener"><img src={`/foto/${p.id}`} alt={p.kind} title={p.kind} loading="lazy" /></a>{adm && <form action={deletePhoto}><input type="hidden" name="id" value={p.id} /><button title="Hapus foto">✕</button></form>}</span>)}</div>}
      <div className="acts">
        {nxt && <form action={advance}><input type="hidden" name="id" value={o.id} /><button className="btn">→ {nxt}</button></form>}
        {rest > 0 && <form action={payOrder}><input type="hidden" name="id" value={o.id} /><input name="amount" type="number" min="0" placeholder={String(rest)} style={{ width: 100 }} /><select name="method"><option>Tunai</option><option>QRIS</option><option>Transfer</option></select><button className="btn alt">Bayar</button></form>}
      </div>
      {o.status === 5 && (o.rating ? <div>⭐ Rating {o.rating}/5</div> : (
        <form className="acts" action={rateOrder}><input type="hidden" name="id" value={o.id} /><span className="mu">Rating pelanggan:</span>{[1, 2, 3, 4, 5].map((n) => <button key={n} className="btn alt" name="rating" value={n}>{n}⭐</button>)}</form>
      ))}
      <div className="acts">
        <a className="btn alt" href={`/order/${encodeURIComponent(o.no)}/label`} target="_blank" rel="noopener">🏷️ Label</a>
        <a className="btn alt" href={`/order/${encodeURIComponent(o.no)}/nota`} target="_blank" rel="noopener">🧾 Nota</a>
        <a className="btn alt" href={waHref} target="_blank" rel="noopener">💬 WhatsApp</a>
      </div>
      <PhotoUpload orderId={o.id} />
      {adm && <div className="acts"><form action={cancelOrder}><input type="hidden" name="id" value={o.id} /><input name="reason" placeholder="Alasan batal" style={{ width: 130 }} /><button className="btn alt">🚫 Batal</button></form></div>}
    </div>
  );
}

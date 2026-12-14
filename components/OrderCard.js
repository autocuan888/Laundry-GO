import { ST, RK, rp, fmt } from '../lib/util';
import { advance, payOrder, cancelOrder } from '../app/actions';

export default function OrderCard({ o, adm, showBranch }) {
  const R = RK[o.rack], rest = o.total - o.paid, nxt = ST[o.status + 1];
  return (
    <div className="card">
      <div className="hr"><span className="dot" style={{ background: R[1] }} /><b>{o.no}</b><span className="mu">Rak {R[0]}{showBranch ? ' · ' + o.branch_name : ''}</span><span className="pill">{ST[o.status]}</span></div>
      <div><b>{o.customer_name}</b>{o.phone ? ' · ' + o.phone : ''}</div>
      <div className="mu">{o.items.map((i) => `${i.q} ${i.u} ${i.n}`).join(', ')} · {o.bags} tas{o.item_count ? ' · ' + o.item_count + ' item' : ''}</div>
      <div className="stp">{ST.map((s, i) => <i key={s} className={i <= o.status ? 'on' : ''} />)}</div>
      <div>{rp(o.total)} <span className={'pill ' + (rest <= 0 ? 'ok' : 'bad')}>{rest <= 0 ? 'Lunas' : o.paid ? 'Sisa ' + rp(rest) : 'Belum bayar'}</span></div>
      <div className="mu">Estimasi {fmt(o.due_at)}{o.pickup ? ' · jemput' : ''}{o.delivery ? ' · antar' : ''}</div>
      {o.note && <div className="err">⚠ {o.note}</div>}
      <div className="acts">
        {nxt && <form action={advance}><input type="hidden" name="id" value={o.id} /><button className="btn">→ {nxt}</button></form>}
        {rest > 0 && <form action={payOrder}><input type="hidden" name="id" value={o.id} /><input name="amount" type="number" min="0" placeholder={String(rest)} style={{ width: 100 }} /><select name="method"><option>Tunai</option><option>QRIS</option><option>Transfer</option></select><button className="btn alt">Bayar</button></form>}
        {adm && <form action={cancelOrder}><input type="hidden" name="id" value={o.id} /><input name="reason" placeholder="Alasan batal" style={{ width: 130 }} /><button className="btn alt">🚫 Batal</button></form>}
      </div>
    </div>
  );
}

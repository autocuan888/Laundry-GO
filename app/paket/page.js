import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { rp, wibDay } from '../../lib/util';
import Shell from '../../components/Shell';
import { addSubscription, renewSubscription, stopSubscription } from '../actions';

export const dynamic = 'force-dynamic';

export default async function Paket({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const own = me.role === 'Pemilik', adm = own || me.role === 'Admin Gerai';
  const branches = await sql`select * from branches where active order by id`;
  const custs = await sql`select name from customers order by id desc limit 300`;
  const subs = await sql`select s.*, to_char(s.end_date, 'YYYY-MM-DD') as end_text, b.name as branch_name from subscriptions s left join branches b on b.id = s.branch_id
    order by (s.status = 'stop'), s.end_date desc limit 200`;
  const today = wibDay();
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Paket langganan</h2>
      {sp.e && <div className="err">Isi pelanggan, kuota, harga, dan gerai</div>}
      <details className="card">
        <summary><b>+ Jual paket</b></summary>
        <form action={addSubscription}>
          {own && <select name="branch" required defaultValue=""><option value="">Pilih gerai</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
          <input name="name" list="pl" placeholder="Nama pelanggan" autoComplete="off" required />
          <datalist id="pl">{custs.map((c) => <option key={c.name} value={c.name} />)}</datalist>
          <input name="phone" placeholder="No. WhatsApp (untuk pelanggan baru)" inputMode="tel" />
          <input name="plan" defaultValue="Paket 20 kg" placeholder="Nama paket" />
          <div className="row"><div><label>Kuota (kg)</label><input name="quota" type="number" step="any" min="1" defaultValue="20" /></div><div><label>Harga (Rp)</label><input name="price" type="number" min="1" defaultValue="120000" /></div></div>
          <div className="row"><div><label>Durasi (bulan)</label><input name="months" type="number" min="1" defaultValue="1" /></div><div><label>Pembayaran</label><select name="method"><option>Tunai</option><option>QRIS</option><option>Transfer</option></select></div></div>
          <button className="btn" style={{ marginTop: 8 }}>Jual paket</button>
        </form>
      </details>
      <p className="mu">Di kasir, centang "Pakai kuota paket langganan" agar layanan per kg memotong kuota pelanggan yang cocok.</p>
      {subs.map((s) => {
        const left = Math.max(0, Number(s.quota_kg) - Number(s.used_kg));
        const st = s.status === 'stop' ? 'Dihentikan' : s.end_text < today ? 'Kedaluwarsa' : left <= 0 ? 'Habis' : 'Aktif';
        return (
          <div className="card" key={s.id}>
            <div className="hr"><b>{s.customer_name}</b><span className="mu">{s.plan}</span><span className={'pill ' + (st === 'Aktif' ? 'ok' : 'bad')}>{st}</span></div>
            <div>Sisa {left} dari {Number(s.quota_kg)} kg · sampai {s.end_text}</div>
            <div style={{ height: 10, borderRadius: 5, background: '#7fb4ee', margin: '6px 0', width: Math.max(2, (left / Number(s.quota_kg)) * 100) + '%' }} />
            <div className="mu">{rp(s.price)} · {s.branch_name}</div>
            <div className="acts">
              <form action={renewSubscription}><input type="hidden" name="id" value={s.id} /><select name="method"><option>Tunai</option><option>QRIS</option><option>Transfer</option></select><button className="btn alt">Perpanjang</button></form>
              {adm && s.status !== 'stop' && <form action={stopSubscription}><input type="hidden" name="id" value={s.id} /><button className="btn alt">Hentikan</button></form>}
            </div>
          </div>
        );
      })}
      {!subs.length && <p className="mu">Belum ada paket langganan.</p>}
    </Shell>
  );
}

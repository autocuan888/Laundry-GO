import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { rp } from '../../lib/util';
import Shell from '../../components/Shell';
import { getSettings } from '../../lib/settings';
import { createOrder } from '../actions';

export const dynamic = 'force-dynamic';
const MSG = { branch: 'Pilih gerai terlebih dahulu', name: 'Isi nama pelanggan', items: 'Isi minimal satu layanan dan jumlahnya' };

export default async function Kasir({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const own = me.role === 'Pemilik';
  const S = await getSettings();
  const branches = await sql`select * from branches where active order by id`;
  const svs = await sql`select * from services where active order by sort`;
  const zones = await sql`select * from zones where active order by fee`;
  const custs = await sql`select name, stamps from customers order by id desc limit 300`;
  const opts = svs.map((s) => <option key={s.id} value={s.id}>{s.name} · {rp(s.price)}/{s.unit}</option>);
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Terima order baru</h2>
      {MSG[sp.e] && <div className="err">{MSG[sp.e]}</div>}
      <form className="card" action={createOrder}>
        {own && <select name="branch" required defaultValue=""><option value="">Pilih gerai</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
        <input name="name" list="cl" placeholder="Nama pelanggan" autoComplete="off" required />
        <datalist id="cl">{custs.map((c) => <option key={c.name} value={c.name}>{c.stamps} cap</option>)}</datalist>
        <input name="phone" placeholder="No. WhatsApp" inputMode="tel" />
        {[1, 2, 3].map((i) => (
          <div className="row3" key={i}>
            <select name={'s' + i} defaultValue={i === 1 ? svs[0]?.id : ''}><option value="">{i === 1 ? 'Layanan' : '+ layanan lain'}</option>{opts}</select>
            <input name={'q' + i} type="number" step="any" min="0" placeholder="Jumlah" />
          </div>
        ))}
        <div className="row"><div><label>Jumlah tas (label)</label><input name="bags" type="number" min="1" defaultValue="1" /></div><div><label>Jumlah item</label><input name="ic" type="number" min="0" /></div></div>
        <label><input type="checkbox" name="usesub" />Pakai kuota paket langganan jika ada</label>
        <label><input type="checkbox" name="redeem" />Pakai hadiah loyalitas jika tersedia ({S.reward_stamps} cap = gratis cuci {S.reward_kg} kg)</label>
        <label><input type="checkbox" name="pickup" />Jemput cucian</label>
        <label><input type="checkbox" name="delivery" />Antar setelah selesai</label>
        <input name="address" placeholder="Alamat jemput/antar" />
        <div className="row"><select name="zone" defaultValue=""><option value="">Zona (opsional)</option>{zones.map((z) => <option key={z.id} value={z.id}>{z.name} · {rp(z.fee)}</option>)}</select><input name="fee" type="number" min="0" placeholder="Ongkir (kosong = tarif zona)" /></div>
        <textarea name="note" rows="2" placeholder="Catatan kondisi (noda, kancing lepas, luntur)" />
        <div className="row"><select name="method"><option>Belum bayar</option><option>Tunai</option><option>QRIS</option><option>Transfer</option></select><input name="paid" type="number" min="0" placeholder="Dibayar (kosong = lunas)" /></div>
        <button className="btn big" style={{ marginTop: 10 }}>Simpan order</button>
      </form>
    </Shell>
  );
}

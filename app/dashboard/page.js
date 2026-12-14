import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { ST, RK, rp, fmt, wibDay } from '../../lib/util';
import { logout, createOrder, advance, payOrder, cancelOrder, addUser, resetPw } from '../actions';

export const dynamic = 'force-dynamic';

const MSG = { branch: 'Pilih gerai terlebih dahulu', name: 'Isi nama pelanggan', items: 'Isi minimal satu layanan dan jumlahnya', unpaid: 'Lunasi order sebelum diselesaikan', reason: 'Isi alasan pembatalan', user: 'Data pengguna belum lengkap (username 3-20 huruf kecil/angka/_, password minimal 6)', dup: 'Username sudah dipakai' };

export default async function Dashboard({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const own = me.role === 'Pemilik', adm = own || me.role === 'Admin Gerai';
  const branches = await sql`select * from branches order by id`;
  const bsel = own ? Number(sp.b) || 0 : me.branch_id, scope = bsel || null, day = wibDay();
  const svs = await sql`select * from services where active order by sort`;
  const orders = await sql`select o.*, b.name as branch_name, coalesce(p.paid, 0)::int as paid
    from orders o join branches b on b.id = o.branch_id
    left join (select order_id, sum(amount) as paid from payments group by order_id) p on p.order_id = o.id
    where (${scope}::int is null or o.branch_id = ${scope}) and not o.canceled and (o.status < 5 or o.updated_at > now() - interval '1 day')
    order by o.created_at desc limit 40`;
  const [k] = await sql`select
    (select count(*) from orders where (${scope}::int is null or branch_id = ${scope}) and not canceled and (created_at at time zone 'Asia/Jakarta')::date = ${day}::date)::int as today,
    (select coalesce(sum(pm.amount), 0) from payments pm join orders o on o.id = pm.order_id where (${scope}::int is null or o.branch_id = ${scope}) and not o.canceled and (pm.created_at at time zone 'Asia/Jakarta')::date = ${day}::date)::int as omzet`;
  const users = own ? await sql`select u.*, b.name as branch_name from users u left join branches b on b.id = u.branch_id order by u.id` : [];
  const SvOpts = () => svs.map((s) => <option key={s.id} value={s.id}>{s.name} · {rp(s.price)}/{s.unit}</option>);

  return (
    <main className="wrap">
      <header className="top">
        <div><b>🧺 Laundry Ops</b><div className="mu">{me.name} · {me.role}{me.branch_name ? ' · ' + me.branch_name : ''}</div></div>
        <form action={logout}><button className="btn alt">Keluar</button></form>
      </header>
      {MSG[sp.e] && <div className="err">{MSG[sp.e]}</div>}
      {own && (
        <nav className="chips">
          <a className={!bsel ? 'on' : ''} href="/dashboard">Semua gerai</a>
          {branches.map((b) => <a key={b.id} className={bsel === b.id ? 'on' : ''} href={`/dashboard?b=${b.id}`}>{b.name}</a>)}
        </nav>
      )}
      <section className="kpi">
        <div>Order hari ini<b>{k.today}</b></div>
        <div>Dalam proses<b>{orders.filter((o) => o.status < 4).length}</b></div>
        <div>Siap diambil<b>{orders.filter((o) => o.status === 4).length}</b></div>
        {adm && <div>Omzet hari ini<b>{rp(k.omzet)}</b></div>}
      </section>

      <details className="card" open>
        <summary><b>+ Order baru</b></summary>
        <form action={createOrder}>
          {own && <select name="branch" defaultValue={bsel || ''} required><option value="">Pilih gerai</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
          <input name="name" placeholder="Nama pelanggan" required />
          <input name="phone" placeholder="No. WhatsApp" inputMode="tel" />
          {[1, 2, 3].map((i) => (
            <div className="row3" key={i}>
              <select name={'s' + i} defaultValue={i === 1 ? svs[0]?.id : ''}><option value="">{i === 1 ? 'Layanan' : '+ layanan lain'}</option>{SvOpts()}</select>
              <input name={'q' + i} type="number" step="any" min="0" placeholder="Jumlah" />
            </div>
          ))}
          <div className="row"><div><label>Jumlah tas (label)</label><input name="bags" type="number" min="1" defaultValue="1" /></div><div><label>Jumlah item</label><input name="ic" type="number" min="0" /></div></div>
          <label><input type="checkbox" name="pickup" />Jemput</label><label><input type="checkbox" name="delivery" />Antar</label>
          <input name="fee" type="number" min="0" placeholder="Ongkos antar-jemput (Rp)" />
          <textarea name="note" rows="2" placeholder="Catatan kondisi (noda, kancing lepas, luntur)" />
          <div className="row"><select name="method"><option>Belum bayar</option><option>Tunai</option><option>QRIS</option><option>Transfer</option></select><input name="paid" type="number" min="0" placeholder="Dibayar (kosong = lunas)" /></div>
          <button className="btn">Simpan order</button>
        </form>
      </details>

      <h2>Order aktif</h2>
      {orders.map((o) => {
        const R = RK[o.rack], rest = o.total - o.paid, nxt = ST[o.status + 1];
        return (
          <div className="card" key={o.id}>
            <div className="hr"><span className="dot" style={{ background: R[1] }} /><b>{o.no}</b><span className="mu">Rak {R[0]}{!bsel ? ' · ' + o.branch_name : ''}</span><span className="pill">{ST[o.status]}</span></div>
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
      })}
      {!orders.length && <p className="mu">Belum ada order.</p>}

      {own && (
        <section>
          <h2>Pengguna</h2>
          <form className="card" action={addUser}>
            <div className="row"><input name="name" placeholder="Nama" required /><input name="username" placeholder="Username" autoCapitalize="none" required /></div>
            <input name="password" type="password" placeholder="Password awal (minimal 6)" required />
            <div className="row"><select name="role"><option>Karyawan</option><option>Admin Gerai</option><option>Pemilik</option></select><select name="branch"><option value="">Gerai</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
            <button className="btn">Tambah pengguna</button>
          </form>
          {users.map((u) => (
            <div className="card" key={u.id}>
              <b>{u.name}</b> <span className="pill">{u.role}</span>
              <div className="mu">@{u.username} · {u.branch_name || 'Semua gerai'}</div>
              <form className="acts" action={resetPw}><input type="hidden" name="id" value={u.id} /><input name="password" type="password" placeholder="Password baru" /><button className="btn alt">Reset</button></form>
            </div>
          ))}
        </section>
      )}
      <p className="mu"><a href="/cek">Halaman cek status untuk pelanggan</a></p>
    </main>
  );
}

import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import Shell from '../../components/Shell';
import { addUser, resetPw, addZone, saveZone, delZone } from '../actions';

export const dynamic = 'force-dynamic';
const MSG = { zone: 'Isi nama zona dan tarif', user: 'Data pengguna belum lengkap (username 3-20 huruf kecil/angka/_, password minimal 6)', dup: 'Username sudah dipakai' };

export default async function Pengguna({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  if (me.role !== 'Pemilik') redirect('/dashboard');
  const sp = await searchParams;
  const branches = await sql`select * from branches where active order by id`;
  const users = await sql`select u.*, b.name as branch_name from users u left join branches b on b.id = u.branch_id order by u.id`;
  const zones = await sql`select * from zones order by fee`;
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Pengguna</h2>
      {MSG[sp.e] && <div className="err">{MSG[sp.e]}</div>}
      <form className="card" action={addUser}>
        <div className="row"><input name="name" placeholder="Nama" required /><input name="username" placeholder="Username" autoCapitalize="none" required /></div>
        <input name="password" type="password" placeholder="Password awal (minimal 6)" required />
        <div className="row"><select name="role"><option>Karyawan</option><option>Admin Gerai</option><option>Pemilik</option></select><select name="branch"><option value="">Gerai</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
        <button className="btn" style={{ marginTop: 8 }}>Tambah pengguna</button>
      </form>
      {users.map((u) => (
        <div className="card" key={u.id}>
          <div className="hr"><b>{u.name}</b><span className="pill">{u.role}</span></div>
          <div className="mu">@{u.username} · {u.branch_name || 'Semua gerai'}</div>
          <form className="acts" action={resetPw}><input type="hidden" name="id" value={u.id} /><input name="password" type="password" placeholder="Password baru" /><button className="btn alt">Reset</button></form>
        </div>
      ))}
      <h2>Zona antar-jemput</h2>
      <form className="card" action={addZone}>
        <div className="row"><input name="name" placeholder="Nama zona (mis. 0-3 km)" required /><input name="fee" type="number" min="0" placeholder="Tarif Rp" required /></div>
        <button className="btn" style={{ marginTop: 8 }}>Tambah zona</button>
      </form>
      {zones.map((z) => (
        <div className="card" key={z.id}>
          <form action={saveZone}><input type="hidden" name="id" value={z.id} /><div className="row"><input name="name" defaultValue={z.name} /><input name="fee" type="number" min="0" defaultValue={z.fee} /></div><button className="btn alt" style={{ marginTop: 6 }}>Simpan</button></form>
          <form action={delZone} style={{ marginTop: 6 }}><input type="hidden" name="id" value={z.id} /><button className="btn alt" style={{ fontSize: 13, padding: '6px 12px' }}>✕ Hapus zona</button></form>
        </div>
      ))}
    </Shell>
  );
}

import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import Shell from '../../components/Shell';
import { addUser, resetPw } from '../actions';

export const dynamic = 'force-dynamic';
const MSG = { user: 'Data pengguna belum lengkap (username 3-20 huruf kecil/angka/_, password minimal 6)', dup: 'Username sudah dipakai' };

export default async function Pengguna({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  if (me.role !== 'Pemilik') redirect('/dashboard');
  const sp = await searchParams;
  const branches = await sql`select * from branches order by id`;
  const users = await sql`select u.*, b.name as branch_name from users u left join branches b on b.id = u.branch_id order by u.id`;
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
    </Shell>
  );
}

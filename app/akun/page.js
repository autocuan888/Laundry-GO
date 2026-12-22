import { redirect } from 'next/navigation';
import { currentUser } from '../../lib/auth';
import Shell from '../../components/Shell';
import { changePassword } from '../actions';

export const dynamic = 'force-dynamic';
const ERR = { 1: 'Password saat ini salah', 2: 'Password baru minimal 6 karakter dan konfirmasi harus sama', 3: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.' };

export default async function Akun({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Akun saya</h2>
      <div className="card"><b>{me.name}</b><div className="mu">@{me.username} · {me.role}{me.branch_name ? ' · ' + me.branch_name : ''}</div></div>
      {sp.ok && <div className="card">✅ Password berhasil diganti.</div>}
      {ERR[sp.e] && <div className="err">{ERR[sp.e]}</div>}
      <form className="card" action={changePassword}>
        <b>Ganti password</b>
        <label>Password saat ini</label><input name="current" type="password" autoComplete="current-password" required />
        <label>Password baru (minimal 6 karakter)</label><input name="new" type="password" autoComplete="new-password" required />
        <label>Ulangi password baru</label><input name="confirm" type="password" autoComplete="new-password" required />
        <button className="btn" style={{ marginTop: 10 }}>Simpan password</button>
      </form>
    </Shell>
  );
}

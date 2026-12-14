import { sql } from '../../lib/db';
import { login, setupOwner } from '../actions';

export const dynamic = 'force-dynamic';

const MSG = { 1: 'Username atau password salah', 2: 'Isi nama, username (huruf kecil, angka, atau _, 3-20 karakter), dan password minimal 6 karakter' };

export default async function LoginPage({ searchParams }) {
  const sp = await searchParams;
  const [{ n }] = await sql`select count(*)::int as n from users`;
  return (
    <main className="wrap narrow">
      <div className="login">
        <div className="logo">🧺</div>
        <h1>{n === 0 ? 'Buat Akun Pemilik' : 'Selamat Datang!'}</h1>
        <p className="mu">{n === 0 ? 'Akun pertama otomatis menjadi pemilik.' : 'Silakan masuk untuk melanjutkan'}</p>
        {MSG[sp.e] && <div className="err">{MSG[sp.e]}</div>}
        {n === 0 ? (
          <form action={setupOwner}>
            <input name="name" placeholder="Nama lengkap" required />
            <input name="username" placeholder="Username" autoCapitalize="none" required />
            <input name="password" type="password" placeholder="Password (minimal 6 karakter)" required />
            <button className="btn">Buat akun</button>
          </form>
        ) : (
          <form action={login}>
            <input name="username" placeholder="Username" autoCapitalize="none" autoComplete="username" required />
            <input name="password" type="password" placeholder="Password" autoComplete="current-password" required />
            <button className="btn">Masuk</button>
          </form>
        )}
        <p className="mu small">Lupa password? Minta pemilik mengatur ulang.</p>
      </div>
      <a className="lnk" href="/cek">Cek status cucian</a>
    </main>
  );
}

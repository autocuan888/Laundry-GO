import { sql } from '../../lib/db';
import { login, setupOwner } from '../actions';
import { PwInput, Forgot, Social } from '../../components/AuthBits';

export const dynamic = 'force-dynamic';

const MSG = { 1: 'Username atau password salah', 2: 'Isi nama, username (huruf kecil, angka, atau _, 3-20 karakter), dan password minimal 6 karakter' };
const person = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="#2f78e0"><circle cx="12" cy="8" r="4.5" /><path d="M3.5 21c0-4.7 3.8-7.5 8.5-7.5s8.5 2.8 8.5 7.5z" /></svg>
);

export default async function LoginPage({ searchParams }) {
  const sp = await searchParams;
  const [{ n }] = await sql`select count(*)::int as n from users`;
  const first = n === 0;
  return (
    <div className="auth">
      <img className="abgb" src="/img/lbg.webp" alt="" />
      <div className="afr">
        <img className="abgi" src="/img/lbg.webp" alt="" />
        <div className="acard">
          <img className="aimg" src="/img/app.webp" alt="" />
          <h2>{first ? 'Buat Akun Pemilik' : 'Selamat Datang!'}</h2>
          <p className="mu">{first ? 'Akun pertama otomatis menjadi pemilik.' : 'Silakan masuk untuk melanjutkan'}</p>
          {MSG[sp.e] && <div className="err">{MSG[sp.e]}</div>}
          <form action={first ? setupOwner : login}>
            {first && <div className="fi">{person}<input name="name" placeholder="Nama lengkap" required /></div>}
            <div className="fi">{person}<input name="username" placeholder="Username" autoCapitalize="none" autoComplete="username" required /></div>
            <PwInput autoComplete={first ? 'new-password' : 'current-password'} />
            {!first && <Forgot />}
            <button className="btn big">{first ? 'Buat akun' : 'Masuk'}</button>
          </form>
          {!first && (<><div className="or"><span>atau lanjutkan dengan</span></div><Social /></>)}
          <p className="mu"><a href="/cek">Cek status cucian</a></p>
        </div>
      </div>
    </div>
  );
}

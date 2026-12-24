import { sql } from '../../lib/db';
import { getSettings, imgUrl } from '../../lib/settings';
import { HAS_ART } from '../../lib/art';
import { login, setupOwner } from '../actions';
import { PwInput, Forgot, Social } from '../../components/AuthBits';

export const dynamic = 'force-dynamic';

const MSG = { 1: 'Username atau password salah', 2: 'Isi nama, username (huruf kecil, angka, atau _, 3-20 karakter), dan password minimal 6 karakter', 3: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.' };
const person = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="#2f78e0"><circle cx="12" cy="8" r="4.5" /><path d="M3.5 21c0-4.7 3.8-7.5 8.5-7.5s8.5 2.8 8.5 7.5z" /></svg>
);

export default async function LoginPage({ searchParams }) {
  const sp = await searchParams;
  const S = await getSettings();
  const [{ n }] = await sql`select count(*)::int as n from users`;
  const first = n === 0;
  const fields = (
    <>
      {MSG[sp.e] && <div className="err">{MSG[sp.e]}</div>}
      <form action={first ? setupOwner : login}>
        {first && (
          <>
            <div className="fi">{person}<input name="business_name" placeholder="Nama bisnis laundry" defaultValue={S.business_name} required /></div>
            <div className="row"><div className="fi">{person}<input name="branch_name" placeholder="Nama gerai pertama" defaultValue="Gerai Utama" required /></div><div className="fi">{person}<input name="branch_code" placeholder="Kode (A)" defaultValue="A" maxLength={2} required /></div></div>
            <div className="fi">{person}<input name="name" placeholder="Nama lengkap pemilik" required /></div>
          </>
        )}
        <div className="fi">{person}<input name="username" placeholder="Username" autoCapitalize="none" autoComplete="username" required /></div>
        <PwInput autoComplete={first ? 'new-password' : 'current-password'} />
        {!first && <Forgot />}
        <button className="btn big">{first ? 'Buat akun' : 'Masuk'}</button>
      </form>
    </>
  );
  const title = first ? 'Buat Akun Pemilik' : 'Selamat Datang!', sub = first ? 'Akun pertama otomatis menjadi pemilik.' : 'Silakan masuk untuk melanjutkan';

  if (HAS_ART && S.login_style === 'ilustrasi') {
    return (
      <div className="auth">
        <img className="abgb" src="/img/lbg.webp" alt="" />
        <div className="afr">
          <img className="abgi" src="/img/lbg.webp" alt="" />
          <div className="acard">
            <img className="aimg" src={imgUrl(S, 'logo', '/img/app.webp')} alt="" />
            <h2>{title}</h2>
            <p className="mu">{sub}</p>
            {fields}
            {!first && (<><div className="or"><span>atau lanjutkan dengan</span></div><Social /></>)}
            <p className="mu"><a href="/cek">Cek status cucian</a></p>
          </div>
        </div>
      </div>
    );
  }
  const bg = imgUrl(S, 'login_bg'), logo = imgUrl(S, 'logo');
  return (
    <div className="auth simple" style={bg ? { backgroundImage: `url(${bg})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
      <div className="sa">
        <div className="acard2">
          {logo ? <img className="logo" src={logo} alt="" /> : <div className="emoji">🧺</div>}
          <div className="bn2">{S.business_name}</div>
          {S.tagline && <div className="mu">{S.tagline}</div>}
          <h2>{title}</h2>
          <p className="mu">{sub}</p>
          {fields}
          <p className="mu"><a href="/cek">Cek status cucian</a></p>
        </div>
      </div>
    </div>
  );
}

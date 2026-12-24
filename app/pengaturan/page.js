import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { getSettings, imgUrl } from '../../lib/settings';
import { rp } from '../../lib/util';
import { HAS_ART } from '../../lib/art';
import Shell from '../../components/Shell';
import ImageUpload from '../../components/ImageUpload';
import { saveBrand, saveRules, addBranch, saveBranch, toggleBranch, deleteBranch, addService, saveService, toggleService, deleteService, deleteAsset } from '../actions';

export const dynamic = 'force-dynamic';
const ERR = {
  brand: 'Isi nama bisnis dan pilih warna yang valid',
  branch: 'Isi nama gerai dan kode 1-2 huruf atau angka',
  code: 'Kode gerai sudah dipakai',
  last: 'Harus ada minimal satu gerai aktif',
  used: 'Gerai ini sudah punya data (order, pengguna, stok, dan lainnya). Nonaktifkan saja agar data tetap aman.',
  svc: 'Isi nama layanan dan harga',
};
const IMGS = [
  ['logo', 'Logo / ikon aplikasi', HAS_ART ? '/img/app.webp' : null, 600],
  ['avatar', 'Foto maskot di sidebar', HAS_ART ? '/img/av.webp' : null, 400],
  ['hero_left', 'Gambar banner kiri', HAS_ART ? '/img/bl.webp' : null, 900],
  ['hero_right', 'Gambar banner kanan', HAS_ART ? '/img/br.webp' : null, 900],
  ['login_bg', 'Latar halaman login (gaya Sederhana)', null, 1600],
];

export default async function Pengaturan({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  if (me.role !== 'Pemilik') redirect('/dashboard');
  const sp = await searchParams;
  const S = await getSettings();
  const branches = await sql`select b.*, (select count(*)::int from orders where branch_id = b.id) as n from branches b order by b.id`;
  const services = await sql`select * from services order by sort, id`;
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Pengaturan</h2>
      {sp.ok && <div className="card">✅ Tersimpan.</div>}
      {ERR[sp.e] && <div className="err">{ERR[sp.e]}</div>}

      <h2>Identitas bisnis dan tampilan</h2>
      <form className="card" action={saveBrand}>
        <label>Nama bisnis (tampil di sidebar, login, nota)</label><input name="business_name" defaultValue={S.business_name} maxLength={60} required />
        <label>Slogan</label><input name="tagline" defaultValue={S.tagline} maxLength={80} />
        <div className="row">
          <div><label>Warna utama</label><input className="sw" type="color" name="color" defaultValue={S.color} /></div>
          <div><label>Gaya halaman login</label><select name="login_style" defaultValue={S.login_style}><option value="sederhana">Sederhana (logo dan warna)</option>{HAS_ART && <option value="ilustrasi">Ilustrasi toko dan maskot</option>}</select></div>
        </div>
        <label>Judul banner dashboard</label><input name="hero_title" defaultValue={S.hero_title} maxLength={80} />
        <label>Teks banner dashboard</label><input name="hero_text" defaultValue={S.hero_text} maxLength={160} />
        <label>Judul banner bawah</label><input name="banner_title" defaultValue={S.banner_title} maxLength={80} />
        <label>Teks banner bawah</label><input name="banner_text" defaultValue={S.banner_text} maxLength={160} />
        <button className="btn" style={{ marginTop: 10 }}>Simpan tampilan</button>
      </form>

      <h2>Gambar dan maskot</h2>
      <p className="mu">Unggah gambar sendiri untuk mengganti gambar bawaan. Gambar dikecilkan otomatis. Tekan "Pakai bawaan" untuk mengembalikan.</p>
      {IMGS.map(([k, label, dflt, max]) => {
        const custom = !!S.img[k], src = imgUrl(S, k, dflt);
        return (
          <div className="card" key={k}>
            <b>{label}</b>
            <div className="pv">{src ? <img src={src} alt="" /> : <span className="mu">Belum ada gambar</span>}<span className="mu">{custom ? 'Gambar kustom' : dflt ? 'Gambar bawaan' : ''}</span></div>
            <div className="acts"><ImageUpload k={k} max={max} />{custom && <form action={deleteAsset}><input type="hidden" name="key" value={k} /><button className="btn alt">Pakai bawaan</button></form>}</div>
          </div>
        );
      })}

      <h2>Gerai</h2>
      {branches.map((b) => (
        <div className="card" key={b.id} style={b.active ? undefined : { opacity: 0.6 }}>
          <form action={saveBranch}>
            <input type="hidden" name="id" value={b.id} />
            <div className="row"><input name="name" defaultValue={b.name} required /><input name="code" defaultValue={b.code} maxLength={2} required /></div>
            <input name="address" defaultValue={b.address} placeholder="Alamat gerai" />
            <div className="mu">{b.n} order · {b.active ? 'Aktif' : 'Nonaktif'}</div>
            <button className="btn alt" style={{ marginTop: 6 }}>Simpan</button>
          </form>
          <div className="acts">
            <form action={toggleBranch}><input type="hidden" name="id" value={b.id} /><button className="btn alt">{b.active ? 'Nonaktifkan' : 'Aktifkan'}</button></form>
            <form action={deleteBranch}><input type="hidden" name="id" value={b.id} /><button className="btn alt">🗑 Hapus gerai</button></form>
          </div>
        </div>
      ))}
      <form className="card" action={addBranch}>
        <b>+ Tambah gerai</b>
        <div className="row"><input name="name" placeholder="Nama gerai" required /><input name="code" placeholder="Kode (A-Z, 1-2 huruf)" maxLength={2} required /></div>
        <input name="address" placeholder="Alamat gerai" />
        <button className="btn" style={{ marginTop: 8 }}>Tambah gerai</button>
      </form>
      <p className="mu">Gerai yang sudah punya data hanya bisa dinonaktifkan. Kode gerai menjadi awalan nomor order baru.</p>

      <h2>Layanan dan harga</h2>
      {services.map((v) => (
        <div className="card" key={v.id} style={v.active ? undefined : { opacity: 0.6 }}>
          <form action={saveService}>
            <input type="hidden" name="id" value={v.id} />
            <div className="row"><input name="name" defaultValue={v.name} required /><input name="price" type="number" min="0" defaultValue={v.price} required /></div>
            <div className="row"><input name="unit" defaultValue={v.unit} placeholder="Satuan" /><input name="sort" type="number" defaultValue={v.sort} placeholder="Urutan" /></div>
            <label><input type="checkbox" name="express" defaultChecked={v.express} />Layanan express (estimasi lebih cepat)</label>
            <div className="mu">{rp(v.price)}/{v.unit} · {v.active ? 'Aktif' : 'Nonaktif'}</div>
            <button className="btn alt" style={{ marginTop: 6 }}>Simpan</button>
          </form>
          <div className="acts">
            <form action={toggleService}><input type="hidden" name="id" value={v.id} /><button className="btn alt">{v.active ? 'Nonaktifkan' : 'Aktifkan'}</button></form>
            <form action={deleteService}><input type="hidden" name="id" value={v.id} /><button className="btn alt">🗑 Hapus</button></form>
          </div>
        </div>
      ))}
      <form className="card" action={addService}>
        <b>+ Tambah layanan</b>
        <div className="row"><input name="name" placeholder="Nama layanan" required /><input name="price" type="number" min="0" placeholder="Harga Rp" required /></div>
        <div className="row"><input name="unit" placeholder="Satuan (kg, pcs, psg)" defaultValue="kg" /><input name="sort" type="number" placeholder="Urutan" defaultValue={services.length} /></div>
        <label><input type="checkbox" name="express" />Layanan express</label>
        <button className="btn" style={{ marginTop: 8 }}>Tambah layanan</button>
      </form>
      <p className="mu">Menghapus layanan tidak mengubah order lama, karena nama dan harga tersimpan di order.</p>

      <h2>Aturan operasional</h2>
      <form className="card" action={saveRules}>
        <div className="row">
          <div><label>Kg per 1 cap loyalitas</label><input name="kg_per_stamp" type="number" step="any" min="0.5" defaultValue={S.kg_per_stamp} /></div>
          <div><label>Cap untuk hadiah</label><input name="reward_stamps" type="number" min="1" defaultValue={S.reward_stamps} /></div>
        </div>
        <label>Hadiah (kg cuci gratis)</label><input name="reward_kg" type="number" step="any" min="0.5" defaultValue={S.reward_kg} />
        <div className="row">
          <div><label>Estimasi reguler (jam)</label><input name="hours_regular" type="number" min="1" defaultValue={S.hours_regular} /></div>
          <div><label>Estimasi express (jam)</label><input name="hours_express" type="number" min="1" defaultValue={S.hours_express} /></div>
        </div>
        <label>Catatan di bawah nota</label><textarea name="nota_footer" rows="3" defaultValue={S.nota_footer} maxLength={400} />
        <label>Kalimat penutup pesan WhatsApp</label><input name="wa_greeting" defaultValue={S.wa_greeting} maxLength={200} />
        <button className="btn" style={{ marginTop: 10 }}>Simpan aturan</button>
      </form>
      <p className="mu">Zona antar-jemput dan pengguna diatur di menu Pengguna.</p>
    </Shell>
  );
}

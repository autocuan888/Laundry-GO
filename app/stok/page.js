import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import Shell from '../../components/Shell';
import { addStock, seedStock, adjustStock, delStock } from '../actions';

export const dynamic = 'force-dynamic';

export default async function Stok({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const own = me.role === 'Pemilik', adm = own || me.role === 'Admin Gerai';
  const branches = await sql`select * from branches where active order by id`;
  const bsel = own ? Number(sp.b) || 0 : me.branch_id, scope = bsel || null;
  const items = await sql`select s.*, b.name as branch_name from stock_items s join branches b on b.id = s.branch_id
    where s.active and (${scope}::int is null or s.branch_id = ${scope}) order by s.branch_id, s.name`;
  const num = (v) => Number(v).toLocaleString('id-ID');
  return (
    <Shell me={me}>
      <h2 style={{ marginTop: 18 }}>Stok bahan</h2>
      {sp.e && <div className="err">Pilih gerai dan isi nama bahan</div>}
      {own && (
        <nav className="chips">
          <a className={!bsel ? 'on' : ''} href="/stok">Semua gerai</a>
          {branches.map((b) => <a key={b.id} className={bsel === b.id ? 'on' : ''} href={`/stok?b=${b.id}`}>{b.name}</a>)}
        </nav>
      )}
      {adm && (
        <details className="card">
          <summary><b>+ Tambah bahan</b></summary>
          <form action={addStock}>
            {own && (bsel ? <input type="hidden" name="branch" value={bsel} /> : <select name="branch" required defaultValue=""><option value="">Pilih gerai</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>)}
            <div className="row"><input name="name" placeholder="Nama bahan" required /><input name="unit" placeholder="Satuan (liter, pak)" /></div>
            <div className="row"><input name="qty" type="number" step="any" min="0" placeholder="Stok awal" /><input name="min" type="number" step="any" min="0" placeholder="Stok minimum" /></div>
            <button className="btn" style={{ marginTop: 8 }}>Tambah bahan</button>
          </form>
          {!items.length && (scope || !own) && (
            <form action={seedStock} style={{ marginTop: 8 }}>{own && <input type="hidden" name="branch" value={scope} />}<button className="btn alt">Isi contoh bahan (deterjen, pewangi, dll.)</button></form>
          )}
        </details>
      )}
      {items.map((s) => {
        const low = Number(s.qty) <= Number(s.min_qty);
        return (
          <div className="card" key={s.id}>
            <div className="hr"><b>{s.name}</b>{low && <span className="pill bad">Menipis</span>}{!bsel && <span className="mu">{s.branch_name}</span>}</div>
            <div><b>{num(s.qty)}</b> {s.unit} <span className="mu">(minimum {num(s.min_qty)})</span></div>
            <form className="acts" action={adjustStock}>
              <input type="hidden" name="id" value={s.id} />
              <input name="qty" type="number" step="any" min="0" defaultValue="1" style={{ width: 90 }} />
              <button className="btn alt" name="dir" value="out">− Pakai</button>
              <button className="btn alt" name="dir" value="in">+ Masuk</button>
            </form>
            {adm && <form action={delStock} style={{ marginTop: 6 }}><input type="hidden" name="id" value={s.id} /><button className="btn alt" style={{ fontSize: 13, padding: '6px 12px' }}>✕ Hapus bahan</button></form>}
          </div>
        );
      })}
      {!items.length && <p className="mu">{own && !bsel ? 'Belum ada bahan. Pilih satu gerai untuk menambah.' : 'Belum ada bahan.'}</p>}
    </Shell>
  );
}

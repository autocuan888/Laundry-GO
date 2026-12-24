import { redirect } from 'next/navigation';
import { sql } from '../../lib/db';
import { currentUser } from '../../lib/auth';
import { ST, rp, wibDay } from '../../lib/util';
import Shell from '../../components/Shell';
import { getSettings, imgUrl } from '../../lib/settings';
import { HAS_ART } from '../../lib/art';

export const dynamic = 'force-dynamic';

const wib = (offset = 0) => new Date(Date.now() + offset * 864e5).toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).slice(0, 10);
const delta = (a, b) => {
  const pct = b ? Math.round(((a - b) / b) * 100) : a ? 100 : 0;
  return <small className={a >= b ? 'up' : 'dn'}>{a >= b ? '▲' : '▼'} {Math.abs(pct)}% vs kemarin</small>;
};
const shirt = (n) => (/Express/.test(n) ? 's2' : /Reguler|Setrika/.test(n) ? 's1' : 's3');
const EMO = ['👕', '✅', '⏳', '💰'];
const COLS = ['#6fa8f0', '#f4a86a', '#f2d06b', '#f2a3c6'];

export default async function Dashboard({ searchParams }) {
  const me = await currentUser();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const CF = await getSettings();
  const heroL = imgUrl(CF, 'hero_left', HAS_ART ? '/img/bl.webp' : null), heroR = imgUrl(CF, 'hero_right', HAS_ART ? '/img/br.webp' : null);
  const own = me.role === 'Pemilik', adm = own || me.role === 'Admin Gerai';
  const branches = await sql`select * from branches where active order by id`;
  const bsel = own ? Number(sp.b) || 0 : me.branch_id, scope = bsel || null;
  const day = wibDay(), yday = wib(-1);

  const [k] = await sql`select
    count(*) filter (where (o.created_at at time zone 'Asia/Jakarta')::date = ${day}::date)::int as today,
    count(*) filter (where (o.created_at at time zone 'Asia/Jakarta')::date = ${yday}::date)::int as yday,
    count(*) filter (where o.status = 5 and (o.updated_at at time zone 'Asia/Jakarta')::date = ${day}::date)::int as done,
    count(*) filter (where o.status < 5)::int as proses,
    count(*) filter (where o.status = 4)::int as siap,
    coalesce(avg(o.rating), 0)::float as rate
    from orders o where not o.canceled and (${scope}::int is null or o.branch_id = ${scope})`;
  const [m] = await sql`select
    coalesce(sum(p.amount) filter (where (p.created_at at time zone 'Asia/Jakarta')::date = ${day}::date), 0)::int as om,
    coalesce(sum(p.amount) filter (where (p.created_at at time zone 'Asia/Jakarta')::date = ${yday}::date), 0)::int as omy
    from all_payments p where (${scope}::int is null or p.branch_id = ${scope})`;
  const perDay = await sql`select (o.created_at at time zone 'Asia/Jakarta')::date::text as d, count(*)::int as n
    from orders o where not o.canceled and o.created_at > now() - interval '8 days' and (${scope}::int is null or o.branch_id = ${scope}) group by 1`;
  const svc = await sql`select i->>'n' as name, count(*)::int as n from orders o, jsonb_array_elements(o.items) i
    where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) group by 1 order by 2 desc limit 4`;
  const recent = await sql`select o.no, o.status, o.items from orders o where not o.canceled and (${scope}::int is null or o.branch_id = ${scope}) order by o.created_at desc limit 3`;
  const [lw] = await sql`select count(*)::int as n from stock_items where active and qty <= min_qty and (${scope}::int is null or branch_id = ${scope})`;

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = wib(i - 6), t = new Date(Date.now() + (i - 6) * 864e5);
    return [t.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short' }), perDay.find((x) => x.d === d)?.n || 0];
  });
  const mx = Math.max(5, ...days.map((d) => d[1]));
  const tt = svc.reduce((a, x) => a + x.n, 0) || 1;
  let off = 0;
  const arcs = svc.map((x, i) => { const p = (x.n / tt) * 100, el = <circle key={x.name} cx="50" cy="50" r="34" fill="none" stroke={COLS[i]} strokeWidth="18" pathLength="100" strokeDasharray={`${p} ${100 - p}`} strokeDashoffset={-off} transform="rotate(-90 50 50)" />; off += p; return el; });
  const S = [
    ['c1', 'i1', 'Order Hari Ini', k.today, delta(k.today, k.yday)],
    ['c2', 'i2', 'Selesai Hari Ini', k.done, <small key="a">⭐ {k.rate ? k.rate.toFixed(1) : '-'} rata-rata rating</small>],
    ['c3', 'i3', 'Dalam Proses', k.proses, <small key="b">{k.siap} siap diambil</small>],
    adm ? ['c4', 'i4', 'Omzet Hari Ini', rp(m.om), delta(m.om, m.omy)] : ['c4', 'i4', 'Siap Diambil', k.siap, <small key="c">menunggu pelanggan</small>],
  ];

  return (
    <Shell me={me}>
      <div className="dh">
        <h1>Dashboard</h1>
        <form action="/order"><input name="q" placeholder="Cari order atau pelanggan…" /></form>
        <a className="bell" href="/order?f=siap" title="Cucian siap diambil">🔔{k.siap > 0 && <span className="badge">{k.siap}</span>}</a>
      </div>
      {own && (
        <nav className="chips">
          <a className={!bsel ? 'on' : ''} href="/dashboard">Semua gerai</a>
          {branches.map((b) => <a key={b.id} className={bsel === b.id ? 'on' : ''} href={`/dashboard?b=${b.id}`}>{b.name}</a>)}
        </nav>
      )}
      <div className="hero2">
        {heroL && <img src={heroL} className="hl" alt="" />}
        <div className="ht"><h2>{CF.hero_title}</h2><p>{CF.hero_text}</p><a className="btn" href="/kasir">Terima Order ▸</a></div>
        {heroR && <img src={heroR} className="hr2" alt="" />}
      </div>
      <div className="sts">
        {S.map((x, i) => (<div key={x[2]} className={'st ' + x[0]}>{HAS_ART ? <img className="si" src={`/img/${x[1]}.webp`} alt="" /> : <span className="si e">{EMO[i]}</span>}<div className="mu">{x[2]}</div><b>{x[3]}</b>{x[4]}</div>))}
      </div>
      <div className="g2">
        <div className="panel"><h4>Ikhtisar Order 7 Hari</h4>
          <svg viewBox="0 0 300 124" className="chs">
            {days.map((d, i) => { const h = (d[1] / mx) * 90, x = 14 + i * 40; return (<g key={i}><rect x={x} y={100 - h} width="26" height={h} rx="8" fill={i % 2 ? '#f6b3d0' : '#7fb4ee'} /><text x={x + 13} y="116" textAnchor="middle">{d[0]}</text>{d[1] > 0 && <text x={x + 13} y={95 - h} textAnchor="middle">{d[1]}</text>}</g>); })}
          </svg>
        </div>
        <div className="panel"><h4>Layanan Populer</h4>
          <div className="dn2">
            <svg viewBox="0 0 100 100" width="130" height="130">{arcs.length ? arcs : <circle cx="50" cy="50" r="34" fill="none" stroke="#dfe8f7" strokeWidth="18" />}</svg>
            <div>{svc.length ? svc.map((x, i) => <div className="lg" key={x.name}><i style={{ background: COLS[i] }} />{x.name} <b>{Math.round((x.n / tt) * 100)}%</b></div>) : <span className="mu">Belum ada data</span>}</div>
          </div>
        </div>
      </div>
      <div className="g2">
        <div className="panel">
          <div className="ph"><h4>Transaksi Terbaru</h4><a className="sa" href="/order">Lihat Semua</a></div>
          {recent.map((o) => (<a key={o.no} className="tr" href={`/order?q=${encodeURIComponent(o.no)}&f=semua`}>{HAS_ART ? <img className="ti" src={`/img/${shirt(o.items[0]?.n || '')}.webp`} alt="" /> : <span className="ti e">👕</span>}<span><b>{o.items[0]?.n}</b><br /><span className="mu">#{o.no} • {ST[o.status]}</span></span><span className="pl">▶</span></a>))}
          {!recent.length && <p className="mu">Belum ada transaksi.</p>}
        </div>
        <div className="panel promo">
          <div className="ph"><h4>Pengingat Pelanggan</h4><a className="sa" href="/order?f=siap">Lihat Semua</a></div>
          <div className="pt"><div className="mu">Cucian yang menunggu diambil</div><div className="pr"><b>{k.siap}</b> order siap diambil</div><a className="btn" href="/order?f=siap">Lihat order ▸</a>{lw.n > 0 && <div className="mu" style={{ marginTop: 8 }}>⚠ {lw.n} bahan stok menipis · <a href="/stok">lihat stok</a></div>}</div>
          {HAS_ART && <img src="/img/tow.webp" className="tw2" alt="" />}
        </div>
      </div>
      <div className={'ban' + (HAS_ART ? '' : ' noart')}>{HAS_ART && <img src="/img/mach.webp" alt="" />}<div><b>{CF.banner_title}</b><div style={{ fontSize: 14 }}>{CF.banner_text}</div></div><a className="btn alt" href="/kasir">Terima Order →</a></div>
    </Shell>
  );
}

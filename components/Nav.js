'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logout } from '../app/actions';

const ITEMS = [['/dashboard', '🏠', 'Dashboard'], ['/kasir', '🧾', 'Kasir'], ['/order', '📦', 'Order'], ['/antar', '🚚', 'Antar-Jemput'], ['/komplain', '📣', 'Komplain'], ['/pelanggan', '🙋', 'Pelanggan'], ['/paket', '🎟️', 'Paket'], ['/stok', '🧴', 'Stok'], ['/staf', '🧑‍🔧', 'Staf'], ['/laporan', '📊', 'Laporan', 'adm'], ['/pengguna', '👥', 'Pengguna', 'own'], ['/pengaturan', '⚙️', 'Pengaturan', 'own'], ['/akun', '🔑', 'Akun']];

export default function Nav({ role }) {
  const own = role === 'Pemilik', adm = own || role === 'Admin Gerai';
  const p = usePathname();
  return (
    <nav>
      {ITEMS.filter((i) => !i[3] || (i[3] === 'own' ? own : adm)).map((i) => (
        <Link key={i[0]} href={i[0]} className={p.startsWith(i[0]) ? 'on' : ''}><span>{i[1]}</span>{i[2]}</Link>
      ))}
      <a href="/cek" target="_blank" rel="noopener"><span>🔍</span>Cek Status</a>
      <form action={logout} style={{ display: 'contents' }}><button><span>🚪</span>Keluar</button></form>
    </nav>
  );
}

export const ST = ['Diterima', 'Dicuci', 'Dikeringkan', 'Disetrika', 'Siap', 'Selesai'];
export const RK = [['Merah', '#ef8a8a'], ['Biru', '#7fb4ee'], ['Hijau', '#86d4a0'], ['Kuning', '#f2d06b'], ['Ungu', '#b7a0ea'], ['Oranye', '#f4a86a'], ['Pink', '#f2a3c6'], ['Abu', '#b3bec4']];
export const rp = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
export const fmt = (d) => new Date(d).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export const wibDay = () => new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).slice(0, 10);

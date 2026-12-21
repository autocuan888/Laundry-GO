"use client";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { uploadPhoto } from '../app/actions';

async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const r = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * r);
  c.height = Math.round(bmp.height * r);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal memproses foto'))), 'image/jpeg', 0.72));
}

export default function PhotoUpload({ orderId }) {
  const [kind, setKind] = useState('Terima');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const router = useRouter();
  async function onPick(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true); setMsg('');
    try {
      const blob = await shrink(f);
      const fd = new FormData();
      fd.append('id', String(orderId)); fd.append('kind', kind); fd.append('photo', blob, 'foto.jpg');
      const r = await uploadPhoto(fd);
      if (r && r.error) setMsg(r.error); else router.refresh();
    } catch (err) {
      setMsg(err.message || 'Gagal mengunggah foto');
    }
    setBusy(false);
  }
  return (
    <div className="acts">
      <select value={kind} onChange={(e) => setKind(e.target.value)}><option>Terima</option><option>Serah</option><option>Lainnya</option></select>
      <label className="btn alt" style={{ margin: 0, cursor: 'pointer' }}>{busy ? 'Mengunggah…' : '📷 Tambah foto'}<input type="file" accept="image/*" capture="environment" hidden onChange={onPick} disabled={busy} /></label>
      {msg && <span className="mu">{msg}</span>}
    </div>
  );
}

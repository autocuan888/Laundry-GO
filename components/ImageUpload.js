'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { uploadAsset } from '../app/actions';

async function shrink(file, max) {
  const bmp = await createImageBitmap(file);
  const r = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * r);
  c.height = Math.round(bmp.height * r);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const to = (type, q) => new Promise((res) => c.toBlob(res, type, q));
  let b = await to('image/webp', 0.85);
  if (!b || b.type !== 'image/webp') b = await to('image/jpeg', 0.85);
  return b;
}

export default function ImageUpload({ k, max = 1400 }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const router = useRouter();
  async function onPick(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true); setMsg('');
    try {
      const blob = await shrink(f, max);
      if (!blob || blob.size > 900000) throw new Error('Gambar terlalu besar, pilih gambar yang lebih kecil');
      const fd = new FormData();
      fd.append('key', k); fd.append('file', blob, 'gambar');
      const r = await uploadAsset(fd);
      if (r && r.error) setMsg(r.error); else { setMsg('Tersimpan'); router.refresh(); }
    } catch (err) {
      setMsg(err.message || 'Gagal mengunggah');
    }
    setBusy(false);
  }
  return (
    <span>
      <label className="btn alt" style={{ cursor: 'pointer', margin: 0 }}>{busy ? 'Mengunggah…' : 'Pilih gambar'}<input type="file" accept="image/*" hidden onChange={onPick} disabled={busy} /></label>
      {msg && <span className="mu" style={{ marginLeft: 8 }}>{msg}</span>}
    </span>
  );
}

'use client';
import { useState } from 'react';

const lock = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="#2f78e0"><rect x="4" y="10" width="16" height="11" rx="3" /><path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="#2f78e0" strokeWidth="2.4" /></svg>
);

export function PwInput({ name = 'password', placeholder = 'Password', autoComplete = 'current-password' }) {
  const [show, setShow] = useState(false);
  return (
    <div className="fi">
      {lock}
      <input name={name} type={show ? 'text' : 'password'} placeholder={placeholder} autoComplete={autoComplete} required />
      <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="Lihat password">👁️</button>
    </div>
  );
}

export function Forgot() {
  const [m, setM] = useState(false);
  return (
    <div className="fgp">
      <button type="button" className="lnk2" onClick={() => setM(!m)}>Lupa Password?</button>
      {m && <div className="mu small">Minta pemilik mengatur ulang password Anda.</div>}
    </div>
  );
}

export function Social() {
  const [m, setM] = useState(false);
  return (
    <>
      <div className="soc">
        {['g', 'a', 'f'].map((k) => (
          <button key={k} type="button" onClick={() => setM(true)}><img src={`/img/${k}.webp`} alt={k} /></button>
        ))}
      </div>
      {m && <div className="mu small">Login Google, Apple, dan Facebook belum tersedia. Gunakan username dan password.</div>}
    </>
  );
}

'use client';

export default function PrintBtn({ label = '🖨️ Cetak' }) {
  return <button className="btn" onClick={() => window.print()}>{label}</button>;
}

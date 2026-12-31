import { getSettings } from '../lib/settings';

export const dynamic = 'force-dynamic';

export default async function manifest() {
  const s = await getSettings();
  const v = s.img.logo || '0';
  return {
    name: s.business_name,
    short_name: String(s.business_name).slice(0, 12),
    description: 'Aplikasi operasional laundry',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#eef4ff',
    theme_color: s.color,
    lang: 'id',
    icons: [
      { src: `/pwa/192?v=${v}`, sizes: '192x192', type: 'image/png' },
      { src: `/pwa/512?v=${v}`, sizes: '512x512', type: 'image/png' },
      { src: `/pwa/512?v=${v}`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

import './globals.css';
import { getSettings, themeCss } from '../lib/settings';
import RegisterSW from '../components/RegisterSW';

export async function generateMetadata() {
  const s = await getSettings();
  return {
    title: s.business_name,
    description: 'Aplikasi operasional laundry',
    icons: { icon: `/pwa/192?v=${s.img.logo || '0'}`, apple: `/pwa/180?v=${s.img.logo || '0'}` },
    appleWebApp: { capable: true, title: String(s.business_name).slice(0, 14), statusBarStyle: 'default' },
  };
}

export async function generateViewport() {
  const s = await getSettings();
  return { themeColor: s.color, width: 'device-width', initialScale: 1 };
}

export default async function RootLayout({ children }) {
  const s = await getSettings();
  return (
    <html lang="id">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800&display=swap" />
        <style dangerouslySetInnerHTML={{ __html: themeCss(s) }} />
      </head>
      <body>{children}<RegisterSW /></body>
    </html>
  );
}

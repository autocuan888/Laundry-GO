import './globals.css';

export const metadata = { title: 'Laundry Ops', description: 'Aplikasi operasional laundry' };

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

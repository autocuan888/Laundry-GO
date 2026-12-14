import './globals.css';

export const metadata = { title: 'Laundry Ops', description: 'Aplikasi operasional laundry' };

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}

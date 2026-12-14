import { sql } from '../../../lib/db';

export const dynamic = 'force-dynamic';

// Buka /api/health untuk memeriksa apakah variabel dan database sudah benar.
export async function GET() {
  const r = {
    hasDatabaseUrl: !!process.env.DATABASE_URL,
    hasAuthSecret: !!process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 32,
    db: false,
  };
  try {
    const [x] = await sql`select count(*)::int as n from branches`;
    r.db = true;
    r.branches = x.n;
  } catch {
    r.error = 'Koneksi database gagal. Periksa DATABASE_URL.';
  }
  return Response.json(r, { status: r.db && r.hasAuthSecret ? 200 : 500 });
}

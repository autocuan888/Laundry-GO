import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { sql } from './db';

const key = () => {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET belum diisi');
  return new TextEncoder().encode(s || 'dev-only-secret-change-me');
};

export async function createSession(user) {
  const token = await new SignJWT({ id: user.id }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('7d').sign(key());
  (await cookies()).set('lw', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7 });
}

export async function destroySession() {
  (await cookies()).delete('lw');
}

export async function currentUser() {
  try {
    const token = (await cookies()).get('lw')?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, key());
    const r = await sql`select u.id, u.username, u.name, u.role, u.branch_id, b.name as branch_name
      from users u left join branches b on b.id = u.branch_id where u.id = ${payload.id} and u.active`;
    return r[0] || null;
  } catch {
    return null;
  }
}

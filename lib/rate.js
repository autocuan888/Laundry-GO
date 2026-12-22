import { headers } from 'next/headers';
import { sql } from './db';

export async function clientIp() {
  const h = await headers();
  return (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown';
}

// true bila percobaan pada kunci ini sudah mencapai batas
export async function peek(key, max) {
  const r = await sql`select count from rate_limits where key = ${key} and reset_at > now()`;
  return (r[0]?.count || 0) >= max;
}

// catat satu percobaan gagal; jendela waktu dihitung dalam detik
export async function hit(key, secs) {
  await sql`insert into rate_limits (key, count, reset_at) values (${key}, 1, now() + make_interval(secs => ${secs}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then now() + make_interval(secs => ${secs}) else rate_limits.reset_at end`;
  if (Math.random() < 0.02) await sql`delete from rate_limits where reset_at < now() - interval '1 day'`;
}

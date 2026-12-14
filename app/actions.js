'use server';
import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { sql } from '../lib/db';
import { createSession, destroySession, currentUser } from '../lib/auth';
import { ST, wibDay } from '../lib/util';

const need = async () => { const u = await currentUser(); if (!u) redirect('/login'); return u; };
const isAdm = (u) => u.role === 'Pemilik' || u.role === 'Admin Gerai';
const canSee = (u, o) => u.role === 'Pemilik' || o.branch_id === u.branch_id;
const str = (fd, k) => String(fd.get(k) || '').trim();
const okUser = (s) => /^[a-z0-9_]{3,20}$/.test(s);

export async function login(fd) {
  const username = str(fd, 'username').toLowerCase();
  const r = await sql`select id, pass_hash from users where username = ${username} and active`;
  if (!r[0] || !(await bcrypt.compare(String(fd.get('password') || ''), r[0].pass_hash))) redirect('/login?e=1');
  await createSession(r[0]);
  redirect('/dashboard');
}

export async function logout() { await destroySession(); redirect('/login'); }

export async function setupOwner(fd) {
  const [{ n }] = await sql`select count(*)::int as n from users`;
  if (n > 0) redirect('/login');
  const name = str(fd, 'name'), username = str(fd, 'username').toLowerCase(), pw = String(fd.get('password') || '');
  if (!name || !okUser(username) || pw.length < 6) redirect('/login?e=2');
  const hash = await bcrypt.hash(pw, 10);
  const r = await sql`insert into users (username, name, role, pass_hash) values (${username}, ${name}, 'Pemilik', ${hash}) returning id`;
  await createSession(r[0]);
  redirect('/dashboard');
}

export async function addUser(fd) {
  const me = await need();
  if (me.role !== 'Pemilik') redirect('/dashboard');
  const name = str(fd, 'name'), username = str(fd, 'username').toLowerCase(), pw = String(fd.get('password') || '');
  const role = ['Karyawan', 'Admin Gerai', 'Pemilik'].includes(str(fd, 'role')) ? str(fd, 'role') : 'Karyawan';
  const branch = role === 'Pemilik' ? null : Number(fd.get('branch')) || null;
  if (!name || !okUser(username) || pw.length < 6 || (role !== 'Pemilik' && !branch)) redirect('/dashboard?e=user');
  const dup = await sql`select 1 from users where username = ${username}`;
  if (dup[0]) redirect('/dashboard?e=dup');
  const hash = await bcrypt.hash(pw, 10);
  await sql`insert into users (username, name, role, branch_id, pass_hash) values (${username}, ${name}, ${role}, ${branch}, ${hash})`;
  revalidatePath('/dashboard');
  redirect('/dashboard');
}

export async function resetPw(fd) {
  const me = await need();
  if (me.role !== 'Pemilik') redirect('/dashboard');
  const pw = String(fd.get('password') || '');
  if (pw.length < 6) redirect('/dashboard?e=user');
  await sql`update users set pass_hash = ${await bcrypt.hash(pw, 10)} where id = ${Number(fd.get('id'))}`;
  redirect('/dashboard');
}

export async function createOrder(fd) {
  const me = await need();
  const bid = me.role === 'Pemilik' ? Number(fd.get('branch')) : me.branch_id;
  if (!bid) redirect('/dashboard?e=branch');
  const name = str(fd, 'name');
  if (!name) redirect('/dashboard?e=name');
  const svs = await sql`select id, name, unit, price, express from services where active`;
  const items = []; let kg = 0, total = 0, express = false;
  for (const i of [1, 2, 3]) {
    const s = svs.find((x) => x.id === Number(fd.get('s' + i))), q = Number(fd.get('q' + i));
    if (!s || !(q > 0)) continue;
    items.push({ n: s.name, u: s.unit, q, p: s.price });
    total += Math.round(q * s.price);
    if (s.unit === 'kg') kg += q;
    if (s.express) express = true;
  }
  if (!items.length) redirect('/dashboard?e=items');
  const fee = Math.max(0, Number(fd.get('fee')) || 0);
  total += fee;
  const method = str(fd, 'method') || 'Belum bayar';
  const paid = method === 'Belum bayar' ? 0 : Math.min(total, Number(fd.get('paid')) || total);
  const day = wibDay(), dd = day.slice(8, 10) + day.slice(5, 7);
  const [{ n }] = await sql`select count(*)::int as n from orders where branch_id = ${bid} and (created_at at time zone 'Asia/Jakarta')::date = ${day}::date`;
  const [b] = await sql`select code from branches where id = ${bid}`;
  const no = `${b.code}${dd}-${String(n + 1).padStart(3, '0')}${'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]}`;
  const hours = express ? 8 : 48;
  const [o] = await sql`insert into orders (no, branch_id, customer_name, phone, items, kg, fee, total, bags, item_count, rack, note, due_at, pickup, delivery, staff, created_by)
    values (${no}, ${bid}, ${name}, ${str(fd, 'phone')}, ${JSON.stringify(items)}::jsonb, ${kg}, ${fee}, ${total}, ${Math.max(1, Number(fd.get('bags')) || 1)}, ${Number(fd.get('ic')) || 0}, ${(n + 1) % 8}, ${str(fd, 'note')}, now() + make_interval(hours => ${hours}), ${fd.get('pickup') === 'on'}, ${fd.get('delivery') === 'on'}, ${me.name}, ${me.id}) returning id`;
  if (paid > 0) await sql`insert into payments (order_id, amount, method, by_user) values (${o.id}, ${paid}, ${method}, ${me.id})`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${o.id}, 'dibuat', ${no}, ${me.id})`;
  revalidatePath('/dashboard');
  redirect('/dashboard');
}

export async function advance(fd) {
  const me = await need(), id = Number(fd.get('id'));
  const [o] = await sql`select o.*, coalesce((select sum(amount) from payments where order_id = o.id), 0)::int as paid from orders o where o.id = ${id}`;
  if (!o || o.canceled || !canSee(me, o) || o.status >= 5) redirect('/dashboard');
  if (o.status === 4 && o.paid < o.total) redirect('/dashboard?e=unpaid');
  await sql`update orders set status = status + 1, updated_at = now() where id = ${id}`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${id}, 'status', ${ST[o.status + 1]}, ${me.id})`;
  revalidatePath('/dashboard');
  redirect('/dashboard');
}

export async function payOrder(fd) {
  const me = await need(), id = Number(fd.get('id'));
  const [o] = await sql`select o.*, coalesce((select sum(amount) from payments where order_id = o.id), 0)::int as paid from orders o where o.id = ${id}`;
  if (!o || o.canceled || !canSee(me, o)) redirect('/dashboard');
  const rest = o.total - o.paid, amt = Math.min(rest, Number(fd.get('amount')) || rest);
  if (amt <= 0) redirect('/dashboard');
  const method = ['Tunai', 'QRIS', 'Transfer'].includes(str(fd, 'method')) ? str(fd, 'method') : 'Tunai';
  await sql`insert into payments (order_id, amount, method, by_user) values (${id}, ${amt}, ${method}, ${me.id})`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${id}, 'bayar', ${method + ' ' + amt}, ${me.id})`;
  revalidatePath('/dashboard');
  redirect('/dashboard');
}

export async function cancelOrder(fd) {
  const me = await need(), id = Number(fd.get('id')), why = str(fd, 'reason');
  const [o] = await sql`select * from orders where id = ${id}`;
  if (!o || !isAdm(me) || !canSee(me, o)) redirect('/dashboard');
  if (!why) redirect('/dashboard?e=reason');
  await sql`update orders set canceled = true, cancel_reason = ${why}, updated_at = now() where id = ${id}`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${id}, 'batal', ${why}, ${me.id})`;
  revalidatePath('/dashboard');
  redirect('/dashboard');
}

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
  if (me.role !== 'Pemilik') redirect('/pengguna');
  const name = str(fd, 'name'), username = str(fd, 'username').toLowerCase(), pw = String(fd.get('password') || '');
  const role = ['Karyawan', 'Admin Gerai', 'Pemilik'].includes(str(fd, 'role')) ? str(fd, 'role') : 'Karyawan';
  const branch = role === 'Pemilik' ? null : Number(fd.get('branch')) || null;
  if (!name || !okUser(username) || pw.length < 6 || (role !== 'Pemilik' && !branch)) redirect('/pengguna?e=user');
  const dup = await sql`select 1 from users where username = ${username}`;
  if (dup[0]) redirect('/pengguna?e=dup');
  const hash = await bcrypt.hash(pw, 10);
  await sql`insert into users (username, name, role, branch_id, pass_hash) values (${username}, ${name}, ${role}, ${branch}, ${hash})`;
  revalidatePath('/pengguna');
  redirect('/pengguna');
}

export async function resetPw(fd) {
  const me = await need();
  if (me.role !== 'Pemilik') redirect('/pengguna');
  const pw = String(fd.get('password') || '');
  if (pw.length < 6) redirect('/pengguna?e=user');
  await sql`update users set pass_hash = ${await bcrypt.hash(pw, 10)} where id = ${Number(fd.get('id'))}`;
  redirect('/pengguna');
}

export async function createOrder(fd) {
  const me = await need();
  const bid = me.role === 'Pemilik' ? Number(fd.get('branch')) : me.branch_id;
  if (!bid) redirect('/kasir?e=branch');
  const name = str(fd, 'name');
  if (!name) redirect('/kasir?e=name');
  const svs = await sql`select id, name, unit, price, express from services where active order by sort`;
  const items = []; let kg = 0, total = 0, express = false;
  for (const i of [1, 2, 3]) {
    const s = svs.find((x) => x.id === Number(fd.get('s' + i))), q = Number(fd.get('q' + i));
    if (!s || !(q > 0)) continue;
    items.push({ n: s.name, u: s.unit, q, p: s.price });
    total += Math.round(q * s.price);
    if (s.unit === 'kg') kg += q;
    if (s.express) express = true;
  }
  if (!items.length) redirect('/kasir?e=items');
  const fee = Math.max(0, Number(fd.get('fee')) || 0);
  total += fee;

  // pelanggan dan loyalitas: 1 cap per 3 kg, 10 cap = gratis 3 kg reguler
  const phone = str(fd, 'phone'), digits = phone.replace(/\D/g, '');
  let cust = digits
    ? (await sql`select * from customers where regexp_replace(phone, '[^0-9]', '', 'g') = ${digits} limit 1`)[0]
    : (await sql`select * from customers where lower(name) = ${name.toLowerCase()} and phone = '' limit 1`)[0];
  if (!cust) cust = (await sql`insert into customers (name, phone) values (${name}, ${phone}) returning *`)[0];
  const free = svs.find((x) => x.unit === 'kg' && !x.express);
  const redeem = fd.get('redeem') === 'on' && cust.stamps >= 10 && !!free;
  const disc = redeem ? Math.min(total, 3 * free.price) : 0;
  total -= disc;
  const stamps = cust.stamps - (redeem ? 10 : 0) + Math.floor(kg / 3);

  const method = str(fd, 'method') || 'Belum bayar';
  const paid = method === 'Belum bayar' ? 0 : Math.min(total, Number(fd.get('paid')) || total);
  const day = wibDay(), dd = day.slice(8, 10) + day.slice(5, 7);
  const [{ n }] = await sql`select count(*)::int as n from orders where branch_id = ${bid} and (created_at at time zone 'Asia/Jakarta')::date = ${day}::date`;
  const [b] = await sql`select code from branches where id = ${bid}`;
  const no = `${b.code}${dd}-${String(n + 1).padStart(3, '0')}${'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]}`;
  const hours = express ? 8 : 48;
  const [o] = await sql`insert into orders (no, branch_id, customer_id, customer_name, phone, items, kg, fee, discount, total, bags, item_count, rack, note, due_at, pickup, delivery, staff, created_by)
    values (${no}, ${bid}, ${cust.id}, ${name}, ${phone}, ${JSON.stringify(items)}::jsonb, ${kg}, ${fee}, ${disc}, ${total}, ${Math.max(1, Number(fd.get('bags')) || 1)}, ${Number(fd.get('ic')) || 0}, ${(n + 1) % 8}, ${str(fd, 'note')}, now() + make_interval(hours => ${hours}), ${fd.get('pickup') === 'on'}, ${fd.get('delivery') === 'on'}, ${me.name}, ${me.id}) returning id`;
  await sql`update customers set stamps = ${stamps}, phone = case when phone = '' then ${phone} else phone end where id = ${cust.id}`;
  if (paid > 0) await sql`insert into payments (order_id, amount, method, by_user) values (${o.id}, ${paid}, ${method}, ${me.id})`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${o.id}, 'dibuat', ${no}, ${me.id})`;
  revalidatePath('/order');
  redirect('/order');
}

export async function advance(fd) {
  const me = await need(), id = Number(fd.get('id'));
  const [o] = await sql`select o.*, coalesce((select sum(amount) from payments where order_id = o.id), 0)::int as paid from orders o where o.id = ${id}`;
  if (!o || o.canceled || !canSee(me, o) || o.status >= 5) redirect('/order');
  if (o.status === 4 && o.paid < o.total) redirect('/order?e=unpaid');
  await sql`update orders set status = status + 1, updated_at = now() where id = ${id}`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${id}, 'status', ${ST[o.status + 1]}, ${me.id})`;
  revalidatePath('/order');
  redirect('/order');
}

export async function payOrder(fd) {
  const me = await need(), id = Number(fd.get('id'));
  const [o] = await sql`select o.*, coalesce((select sum(amount) from payments where order_id = o.id), 0)::int as paid from orders o where o.id = ${id}`;
  if (!o || o.canceled || !canSee(me, o)) redirect('/order');
  const rest = o.total - o.paid, amt = Math.min(rest, Number(fd.get('amount')) || rest);
  if (amt <= 0) redirect('/order');
  const method = ['Tunai', 'QRIS', 'Transfer'].includes(str(fd, 'method')) ? str(fd, 'method') : 'Tunai';
  await sql`insert into payments (order_id, amount, method, by_user) values (${id}, ${amt}, ${method}, ${me.id})`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${id}, 'bayar', ${method + ' ' + amt}, ${me.id})`;
  revalidatePath('/order');
  redirect('/order');
}

export async function cancelOrder(fd) {
  const me = await need(), id = Number(fd.get('id')), why = str(fd, 'reason');
  const [o] = await sql`select * from orders where id = ${id}`;
  if (!o || !isAdm(me) || !canSee(me, o)) redirect('/order');
  if (!why) redirect('/order?e=reason');
  await sql`update orders set canceled = true, cancel_reason = ${why}, updated_at = now() where id = ${id}`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${id}, 'batal', ${why}, ${me.id})`;
  revalidatePath('/order');
  redirect('/order');
}

export async function addExpense(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/dashboard');
  const bid = me.role === 'Pemilik' ? Number(fd.get('branch')) : me.branch_id;
  const d = str(fd, 'date'), desc = str(fd, 'desc'), amt = Number(fd.get('amount'));
  const back = `/laporan?d=${/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : wibDay()}${bid ? '&b=' + bid : ''}`;
  if (!bid || !desc || !(amt > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) redirect(back + '&e=exp');
  await sql`insert into expenses (branch_id, date, description, amount, by_user) values (${bid}, ${d}::date, ${desc}, ${Math.round(amt)}, ${me.id})`;
  redirect(back);
}

export async function delExpense(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/dashboard');
  const [x] = await sql`select * from expenses where id = ${Number(fd.get('id'))}`;
  if (x && (me.role === 'Pemilik' || x.branch_id === me.branch_id)) await sql`delete from expenses where id = ${x.id}`;
  redirect(str(fd, 'back') || '/laporan');
}

export async function closeCash(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/dashboard');
  const bid = me.role === 'Pemilik' ? Number(fd.get('branch')) : me.branch_id, d = str(fd, 'date');
  const back = `/laporan?d=${d}&b=${bid}`;
  if (!bid || !/^\d{4}-\d{2}-\d{2}$/.test(d) || fd.get('counted') === '' || fd.get('counted') === null) redirect(back + '&e=cash');
  const [c] = await sql`select coalesce(sum(p.amount), 0)::int as cash from payments p join orders o on o.id = p.order_id
    where o.branch_id = ${bid} and not o.canceled and p.method = 'Tunai' and (p.created_at at time zone 'Asia/Jakarta')::date = ${d}::date`;
  const [x] = await sql`select coalesce(sum(amount), 0)::int as ex from expenses where branch_id = ${bid} and date = ${d}::date`;
  const expected = c.cash - x.ex, counted = Math.round(Number(fd.get('counted')) || 0);
  await sql`insert into closings (branch_id, date, counted, expected, diff, by_user) values (${bid}, ${d}::date, ${counted}, ${expected}, ${counted - expected}, ${me.id})
    on conflict (branch_id, date) do update set counted = excluded.counted, expected = excluded.expected, diff = excluded.diff, by_user = excluded.by_user, created_at = now()`;
  redirect(back);
}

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
const okDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);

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
  const zoneRow = (await sql`select * from zones where id = ${Number(fd.get('zone')) || 0}`)[0];
  const wantsTrip = fd.get('pickup') === 'on' || fd.get('delivery') === 'on';
  const fee = Math.max(0, Number(fd.get('fee')) || (wantsTrip && zoneRow ? zoneRow.fee : 0));
  total += fee;

  // pelanggan dan loyalitas: 1 cap per 3 kg, 10 cap = gratis 3 kg reguler
  const phone = str(fd, 'phone'), digits = phone.replace(/\D/g, '');
  let cust = digits
    ? (await sql`select * from customers where regexp_replace(phone, '[^0-9]', '', 'g') = ${digits} limit 1`)[0]
    : (await sql`select * from customers where lower(name) = ${name.toLowerCase()} and phone = '' limit 1`)[0];
  if (!cust) cust = (await sql`insert into customers (name, phone) values (${name}, ${phone}) returning *`)[0];
  // paket langganan: kuota kg dipakai untuk layanan per kg
  let subId = null, subKg = 0, subDisc = 0;
  if (fd.get('usesub') === 'on') {
    const sb = (await sql`select * from subscriptions where customer_id = ${cust.id} and status = 'aktif' and end_date >= ${wibDay()}::date and used_kg < quota_kg order by end_date limit 1`)[0];
    if (sb) {
      let left = Number(sb.quota_kg) - Number(sb.used_kg);
      for (const it of items) {
        if (it.u !== 'kg' || left <= 0) continue;
        const c = Math.min(left, it.q);
        subDisc += Math.round(c * it.p); subKg += c; left -= c;
      }
      if (subKg > 0) { subId = sb.id; total -= subDisc; }
    }
  }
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
  const [o] = await sql`insert into orders (no, branch_id, customer_id, customer_name, phone, address, zone, items, kg, fee, discount, total, subscription_id, sub_kg, sub_discount, bags, item_count, rack, note, due_at, pickup, delivery, staff, created_by)
    values (${no}, ${bid}, ${cust.id}, ${name}, ${phone}, ${str(fd, 'address')}, ${zoneRow ? zoneRow.name : ''}, ${JSON.stringify(items)}::jsonb, ${kg}, ${fee}, ${disc}, ${total}, ${subId}, ${subKg}, ${subDisc}, ${Math.max(1, Number(fd.get('bags')) || 1)}, ${Number(fd.get('ic')) || 0}, ${(n + 1) % 8}, ${str(fd, 'note')}, now() + make_interval(hours => ${hours}), ${fd.get('pickup') === 'on'}, ${fd.get('delivery') === 'on'}, ${me.name}, ${me.id}) returning id`;
  await sql`update customers set stamps = ${stamps}, phone = case when phone = '' then ${phone} else phone end where id = ${cust.id}`;
  if (subId) await sql`update subscriptions set used_kg = used_kg + ${subKg} where id = ${subId}`;
  if (paid > 0) await sql`insert into payments (order_id, amount, method, by_user) values (${o.id}, ${paid}, ${method}, ${me.id})`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${o.id}, 'dibuat', ${no}, ${me.id})`;
  revalidatePath('/order');
  redirect('/order/' + encodeURIComponent(no) + '/label');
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
  if (o.subscription_id && Number(o.sub_kg) > 0) await sql`update subscriptions set used_kg = greatest(0, used_kg - ${o.sub_kg}) where id = ${o.subscription_id}`;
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
  const back = `/laporan?d=${okDay(d) ? d : wibDay()}${bid ? '&b=' + bid : ''}`;
  if (!bid || !desc || !(amt > 0) || !okDay(d)) redirect(back + '&e=exp');
  await sql`insert into expenses (branch_id, date, description, amount, by_user) values (${bid}, ${d}::date, ${desc}, ${Math.round(amt)}, ${me.id})`;
  redirect(back);
}

export async function delExpense(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/dashboard');
  const [x] = await sql`select * from expenses where id = ${Number(fd.get('id'))}`;
  if (x && (me.role === 'Pemilik' || x.branch_id === me.branch_id)) await sql`delete from expenses where id = ${x.id}`;
  const back = str(fd, 'back');
  redirect(back.startsWith('/laporan') ? back : '/laporan');
}

export async function closeCash(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/dashboard');
  const bid = me.role === 'Pemilik' ? Number(fd.get('branch')) : me.branch_id, d = str(fd, 'date');
  const back = `/laporan?d=${d}&b=${bid}`;
  if (!bid || !okDay(d) || fd.get('counted') === '' || fd.get('counted') === null) redirect(back + '&e=cash');
  const [c] = await sql`select coalesce(sum(p.amount), 0)::int as cash from all_payments p where p.branch_id = ${bid} and p.method = 'Tunai' and (p.created_at at time zone 'Asia/Jakarta')::date = ${d}::date`;
  const [x] = await sql`select coalesce(sum(amount), 0)::int as ex from expenses where branch_id = ${bid} and date = ${d}::date`;
  const expected = c.cash - x.ex, counted = Math.round(Number(fd.get('counted')) || 0);
  await sql`insert into closings (branch_id, date, counted, expected, diff, by_user) values (${bid}, ${d}::date, ${counted}, ${expected}, ${counted - expected}, ${me.id})
    on conflict (branch_id, date) do update set counted = excluded.counted, expected = excluded.expected, diff = excluded.diff, by_user = excluded.by_user, created_at = now()`;
  redirect(back);
}

export async function addStock(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/stok');
  const bid = me.role === 'Pemilik' ? Number(fd.get('branch')) : me.branch_id, name = str(fd, 'name');
  if (!bid || !name) redirect('/stok?e=add');
  await sql`insert into stock_items (branch_id, name, unit, qty, min_qty) values (${bid}, ${name}, ${str(fd, 'unit') || 'unit'}, ${Math.max(0, Number(fd.get('qty')) || 0)}, ${Math.max(0, Number(fd.get('min')) || 0)})`;
  redirect('/stok' + (me.role === 'Pemilik' ? '?b=' + bid : ''));
}

export async function seedStock(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/stok');
  const bid = me.role === 'Pemilik' ? Number(fd.get('branch')) : me.branch_id;
  if (!bid) redirect('/stok?e=add');
  const rows = [['Deterjen cair', 'liter', 20, 5], ['Pewangi', 'liter', 10, 3], ['Pelembut', 'liter', 10, 3], ['Plastik kemasan', 'pak', 20, 5], ['Gas LPG', 'tabung', 3, 1]];
  for (const r of rows) await sql`insert into stock_items (branch_id, name, unit, qty, min_qty) values (${bid}, ${r[0]}, ${r[1]}, ${r[2]}, ${r[3]})`;
  redirect('/stok' + (me.role === 'Pemilik' ? '?b=' + bid : ''));
}

export async function adjustStock(fd) {
  const me = await need(), id = Number(fd.get('id'));
  const [it] = await sql`select * from stock_items where id = ${id}`;
  if (!it || !canSee(me, it)) redirect('/stok');
  const n = Math.abs(Number(fd.get('qty')) || 0), delta = fd.get('dir') === 'in' ? n : -n;
  if (!n) redirect('/stok');
  await sql`update stock_items set qty = greatest(0, qty + ${delta}) where id = ${id}`;
  await sql`insert into stock_log (item_id, delta, by_user) values (${id}, ${delta}, ${me.id})`;
  redirect('/stok' + (me.role === 'Pemilik' ? '?b=' + it.branch_id : ''));
}

export async function delStock(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/stok');
  const [it] = await sql`select * from stock_items where id = ${Number(fd.get('id'))}`;
  if (it && canSee(me, it)) await sql`delete from stock_items where id = ${it.id}`;
  redirect('/stok');
}

export async function clockIn() {
  const me = await need();
  if (me.role !== 'Pemilik') await sql`insert into attendance (user_id, branch_id, date) values (${me.id}, ${me.branch_id}, ${wibDay()}::date) on conflict (user_id, date) do nothing`;
  redirect('/staf');
}

export async function clockOut() {
  const me = await need();
  await sql`update attendance set clock_out = now() where user_id = ${me.id} and date = ${wibDay()}::date and clock_out is null`;
  redirect('/staf');
}

export async function saveRate(fd) {
  const me = await need();
  if (me.role !== 'Pemilik') redirect('/staf');
  await sql`update users set daily_rate = ${Math.max(0, Math.round(Number(fd.get('rate')) || 0))}, commission_pct = ${Math.max(0, Number(fd.get('com')) || 0)} where id = ${Number(fd.get('id'))}`;
  const m = str(fd, 'm');
  redirect('/staf' + (/^\d{4}-\d{2}$/.test(m) ? '?m=' + m : ''));
}

export async function courierDone(fd) {
  const me = await need(), id = Number(fd.get('id')), kind = str(fd, 'kind');
  const [o] = await sql`select * from orders where id = ${id}`;
  if (!o || o.canceled || !canSee(me, o)) redirect('/antar');
  if (kind === 'pickup') await sql`update orders set pickup_done = true, updated_at = now() where id = ${id}`;
  else if (kind === 'delivery') await sql`update orders set delivery_done = true, updated_at = now() where id = ${id}`;
  else redirect('/antar');
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${id}, ${kind}, 'selesai', ${me.id})`;
  redirect('/antar');
}

export async function addComplaint(fd) {
  const me = await need();
  const no = str(fd, 'no'), desc = str(fd, 'desc');
  const [o] = await sql`select * from orders where upper(no) = ${no.toUpperCase()}`;
  if (!o || !canSee(me, o)) redirect('/komplain?e=order');
  if (!desc) redirect('/komplain?e=desc');
  const types = ['Luntur', 'Noda tidak hilang', 'Rusak', 'Hilang/tertukar', 'Terlambat', 'Lainnya'];
  const sols = ['Cuci ulang', 'Diskon', 'Ganti rugi', 'Lainnya'];
  const type = types.includes(str(fd, 'type')) ? str(fd, 'type') : 'Lainnya';
  const sol = sols.includes(str(fd, 'solution')) ? str(fd, 'solution') : 'Lainnya';
  await sql`insert into complaints (branch_id, order_id, order_no, customer_name, type, solution, amount, description, by_user)
    values (${o.branch_id}, ${o.id}, ${o.no}, ${o.customer_name}, ${type}, ${sol}, ${Math.max(0, Math.round(Number(fd.get('amount')) || 0))}, ${desc}, ${me.id})`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${o.id}, 'komplain', ${type}, ${me.id})`;
  redirect('/komplain');
}

export async function advanceComplaint(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/komplain');
  const [c] = await sql`select * from complaints where id = ${Number(fd.get('id'))}`;
  if (!c || !canSee(me, c)) redirect('/komplain');
  if (c.status === 'Baru') await sql`update complaints set status = 'Diproses' where id = ${c.id}`;
  else if (c.status === 'Diproses') {
    let eid = null;
    if (c.solution === 'Ganti rugi' && c.amount > 0) {
      const [x] = await sql`insert into expenses (branch_id, date, description, amount, by_user) values (${c.branch_id}, ${wibDay()}::date, ${'Ganti rugi ' + c.order_no}, ${c.amount}, ${me.id}) returning id`;
      eid = x.id;
    }
    await sql`update complaints set status = 'Selesai', resolved_at = now(), expense_id = ${eid} where id = ${c.id}`;
  }
  redirect('/komplain');
}

export async function addZone(fd) {
  const me = await need();
  if (me.role !== 'Pemilik') redirect('/pengguna');
  const name = str(fd, 'name'), fee = Number(fd.get('fee'));
  if (!name || !(fee >= 0) || fd.get('fee') === '') redirect('/pengguna?e=zone');
  await sql`insert into zones (name, fee) values (${name}, ${Math.round(fee)})`;
  redirect('/pengguna');
}

export async function saveZone(fd) {
  const me = await need();
  if (me.role !== 'Pemilik') redirect('/pengguna');
  const name = str(fd, 'name');
  if (!name) redirect('/pengguna?e=zone');
  await sql`update zones set name = ${name}, fee = ${Math.max(0, Math.round(Number(fd.get('fee')) || 0))} where id = ${Number(fd.get('id'))}`;
  redirect('/pengguna');
}

export async function delZone(fd) {
  const me = await need();
  if (me.role !== 'Pemilik') redirect('/pengguna');
  await sql`delete from zones where id = ${Number(fd.get('id'))}`;
  redirect('/pengguna');
}

export async function rateOrder(fd) {
  const me = await need(), id = Number(fd.get('id')), r = Math.round(Number(fd.get('rating')));
  const [o] = await sql`select * from orders where id = ${id}`;
  if (!o || o.canceled || o.status !== 5 || !canSee(me, o) || !(r >= 1 && r <= 5)) redirect('/order');
  await sql`update orders set rating = ${r} where id = ${id}`;
  redirect('/order?f=selesai');
}

export async function addSubscription(fd) {
  const me = await need();
  const bid = me.role === 'Pemilik' ? Number(fd.get('branch')) : me.branch_id;
  const name = str(fd, 'name'), plan = str(fd, 'plan') || 'Paket', quota = Number(fd.get('quota')), price = Math.round(Number(fd.get('price')));
  const months = Math.max(1, Math.round(Number(fd.get('months')) || 1));
  if (!bid || !name || !(quota > 0) || !(price > 0)) redirect('/paket?e=1');
  const method = ['Tunai', 'QRIS', 'Transfer'].includes(str(fd, 'method')) ? str(fd, 'method') : 'Tunai';
  const phone = str(fd, 'phone'), digits = phone.replace(/\D/g, '');
  let cust = digits
    ? (await sql`select * from customers where regexp_replace(phone, '[^0-9]', '', 'g') = ${digits} limit 1`)[0]
    : (await sql`select * from customers where lower(name) = ${name.toLowerCase()} limit 1`)[0];
  if (!cust) cust = (await sql`insert into customers (name, phone) values (${name}, ${phone}) returning *`)[0];
  const day = wibDay();
  const [s] = await sql`insert into subscriptions (customer_id, customer_name, phone, plan, quota_kg, price, months, start_date, end_date, branch_id, created_by)
    values (${cust.id}, ${cust.name}, ${cust.phone || phone}, ${plan}, ${quota}, ${price}, ${months}, ${day}::date, (${day}::date + make_interval(months => ${months}))::date, ${bid}, ${me.id}) returning id`;
  await sql`insert into subscription_payments (subscription_id, branch_id, amount, method, by_user) values (${s.id}, ${bid}, ${price}, ${method}, ${me.id})`;
  redirect('/paket');
}

export async function renewSubscription(fd) {
  const me = await need(), id = Number(fd.get('id'));
  const [s] = await sql`select * from subscriptions where id = ${id}`;
  if (!s) redirect('/paket');
  const bid = me.role === 'Pemilik' ? s.branch_id : me.branch_id;
  const method = ['Tunai', 'QRIS', 'Transfer'].includes(str(fd, 'method')) ? str(fd, 'method') : 'Tunai';
  await sql`update subscriptions set used_kg = 0, status = 'aktif', end_date = (greatest(end_date, ${wibDay()}::date) + make_interval(months => ${s.months}))::date where id = ${id}`;
  await sql`insert into subscription_payments (subscription_id, branch_id, amount, method, by_user) values (${id}, ${bid}, ${s.price}, ${method}, ${me.id})`;
  redirect('/paket');
}

export async function stopSubscription(fd) {
  const me = await need();
  if (!isAdm(me)) redirect('/paket');
  await sql`update subscriptions set status = 'stop' where id = ${Number(fd.get('id'))}`;
  redirect('/paket');
}

export async function uploadPhoto(fd) {
  const me = await currentUser();
  if (!me) return { error: 'Sesi berakhir, silakan masuk ulang' };
  const id = Number(fd.get('id'));
  const [o] = await sql`select id, branch_id from orders where id = ${id}`;
  if (!o || !canSee(me, o)) return { error: 'Order tidak ditemukan' };
  const f = fd.get('photo');
  if (!f || typeof f.arrayBuffer !== 'function') return { error: 'Foto tidak ditemukan' };
  const buf = Buffer.from(await f.arrayBuffer());
  if (buf.length > 900000) return { error: 'Foto terlalu besar' };
  if (!(buf[0] === 0xff && buf[1] === 0xd8)) return { error: 'Hanya foto JPEG yang diterima' };
  const [{ n }] = await sql`select count(*)::int as n from order_photos where order_id = ${id}`;
  if (n >= 10) return { error: 'Maksimal 10 foto per order' };
  const kind = ['Terima', 'Serah', 'Lainnya'].includes(String(fd.get('kind'))) ? String(fd.get('kind')) : 'Lainnya';
  await sql`insert into order_photos (order_id, kind, mime, data, by_user) values (${id}, ${kind}, 'image/jpeg', decode(${buf.toString('hex')}, 'hex'), ${me.id})`;
  await sql`insert into order_events (order_id, kind, detail, by_user) values (${id}, 'foto', ${kind}, ${me.id})`;
  revalidatePath('/order');
  return { ok: true };
}

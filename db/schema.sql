-- Skema database Laundry Ops (sudah dijalankan di Neon, project "laundry-ops").
-- Disimpan di sini sebagai dokumentasi dan untuk membuat ulang database bila perlu.
CREATE TABLE branches (id serial PRIMARY KEY, code text UNIQUE NOT NULL, name text NOT NULL, address text DEFAULT '', created_at timestamptz DEFAULT now());
CREATE TABLE users (id serial PRIMARY KEY, username text UNIQUE NOT NULL, name text NOT NULL, role text NOT NULL CHECK (role IN ('Pemilik','Admin Gerai','Karyawan')), branch_id int REFERENCES branches(id), pass_hash text NOT NULL, active boolean DEFAULT true, created_at timestamptz DEFAULT now(), daily_rate int NOT NULL DEFAULT 0, commission_pct numeric NOT NULL DEFAULT 0);
CREATE TABLE services (id serial PRIMARY KEY, name text NOT NULL, unit text NOT NULL DEFAULT 'kg', price int NOT NULL, express boolean DEFAULT false, active boolean DEFAULT true, sort int DEFAULT 0);
CREATE TABLE customers (id serial PRIMARY KEY, name text NOT NULL, phone text DEFAULT '', address text DEFAULT '', stamps int DEFAULT 0, created_at timestamptz DEFAULT now());
CREATE TABLE orders (id serial PRIMARY KEY, no text UNIQUE NOT NULL, branch_id int NOT NULL REFERENCES branches(id), customer_id int REFERENCES customers(id), customer_name text NOT NULL, phone text DEFAULT '', address text DEFAULT '', items jsonb NOT NULL DEFAULT '[]', kg numeric DEFAULT 0, fee int DEFAULT 0, discount int DEFAULT 0, total int NOT NULL DEFAULT 0, status int NOT NULL DEFAULT 0, bags int DEFAULT 1, item_count int DEFAULT 0, rack int DEFAULT 0, note text DEFAULT '', due_at timestamptz, pickup boolean DEFAULT false, delivery boolean DEFAULT false, zone text DEFAULT '', staff text DEFAULT '', canceled boolean DEFAULT false, cancel_reason text DEFAULT '', rating int, created_by int REFERENCES users(id), created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TABLE payments (id serial PRIMARY KEY, order_id int NOT NULL REFERENCES orders(id) ON DELETE CASCADE, amount int NOT NULL, method text NOT NULL, by_user int REFERENCES users(id), created_at timestamptz DEFAULT now());
CREATE TABLE order_events (id serial PRIMARY KEY, order_id int REFERENCES orders(id) ON DELETE CASCADE, kind text NOT NULL, detail text DEFAULT '', by_user int REFERENCES users(id), created_at timestamptz DEFAULT now());
CREATE TABLE expenses (id serial PRIMARY KEY, branch_id int NOT NULL REFERENCES branches(id), date date NOT NULL, description text NOT NULL, amount int NOT NULL CHECK (amount > 0), by_user int REFERENCES users(id), created_at timestamptz DEFAULT now());
CREATE TABLE closings (id serial PRIMARY KEY, branch_id int NOT NULL REFERENCES branches(id), date date NOT NULL, counted int NOT NULL, expected int NOT NULL, diff int NOT NULL, by_user int REFERENCES users(id), created_at timestamptz DEFAULT now(), UNIQUE (branch_id, date));
CREATE TABLE stock_items (id serial PRIMARY KEY, branch_id int NOT NULL REFERENCES branches(id), name text NOT NULL, unit text NOT NULL DEFAULT 'unit', qty numeric NOT NULL DEFAULT 0, min_qty numeric NOT NULL DEFAULT 0, active boolean DEFAULT true, created_at timestamptz DEFAULT now());
CREATE TABLE stock_log (id serial PRIMARY KEY, item_id int NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE, delta numeric NOT NULL, by_user int REFERENCES users(id), note text DEFAULT '', created_at timestamptz DEFAULT now());
CREATE TABLE attendance (id serial PRIMARY KEY, user_id int NOT NULL REFERENCES users(id), branch_id int REFERENCES branches(id), date date NOT NULL, clock_in timestamptz NOT NULL DEFAULT now(), clock_out timestamptz, UNIQUE (user_id, date));
CREATE INDEX orders_branch_created ON orders (branch_id, created_at DESC);
CREATE INDEX orders_status ON orders (status);
CREATE INDEX orders_customer ON orders (customer_id);
CREATE INDEX payments_order ON payments (order_id);
CREATE INDEX expenses_branch_date ON expenses (branch_id, date);
CREATE INDEX customers_phone ON customers (regexp_replace(phone, '[^0-9]', '', 'g'));
CREATE INDEX stock_branch ON stock_items (branch_id);
CREATE INDEX attendance_date ON attendance (date);
INSERT INTO branches (code, name) VALUES ('A','Gerai 1'),('B','Gerai 2');
INSERT INTO services (name, unit, price, express, sort) VALUES ('Kiloan Reguler','kg',7000,false,0),('Kiloan Express','kg',12000,true,1),('Setrika Saja','kg',5000,false,2),('Bed Cover','pcs',30000,false,3),('Selimut','pcs',25000,false,4),('Sepatu','psg',35000,false,5),('Jas/Gaun','pcs',30000,false,6);

-- Tambahan setelah versi awal (sudah dijalankan di Neon):
CREATE TABLE zones (id serial PRIMARY KEY, name text NOT NULL, fee int NOT NULL DEFAULT 0, active boolean DEFAULT true);
CREATE TABLE complaints (id serial PRIMARY KEY, branch_id int NOT NULL REFERENCES branches(id), order_id int REFERENCES orders(id), order_no text NOT NULL, customer_name text NOT NULL, type text NOT NULL, solution text NOT NULL, amount int NOT NULL DEFAULT 0, description text NOT NULL, status text NOT NULL DEFAULT 'Baru' CHECK (status IN ('Baru','Diproses','Selesai')), by_user int REFERENCES users(id), expense_id int REFERENCES expenses(id), resolved_at timestamptz, created_at timestamptz DEFAULT now());
ALTER TABLE orders ADD COLUMN pickup_done boolean NOT NULL DEFAULT false, ADD COLUMN delivery_done boolean NOT NULL DEFAULT false;
CREATE TABLE subscriptions (id serial PRIMARY KEY, customer_id int REFERENCES customers(id), customer_name text NOT NULL, phone text DEFAULT '', plan text NOT NULL, quota_kg numeric NOT NULL, used_kg numeric NOT NULL DEFAULT 0, price int NOT NULL, months int NOT NULL DEFAULT 1, start_date date NOT NULL, end_date date NOT NULL, status text NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif','stop')), branch_id int REFERENCES branches(id), created_by int REFERENCES users(id), created_at timestamptz DEFAULT now());
CREATE TABLE subscription_payments (id serial PRIMARY KEY, subscription_id int NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE, branch_id int REFERENCES branches(id), amount int NOT NULL, method text NOT NULL, by_user int REFERENCES users(id), created_at timestamptz DEFAULT now());
ALTER TABLE orders ADD COLUMN subscription_id int REFERENCES subscriptions(id), ADD COLUMN sub_kg numeric NOT NULL DEFAULT 0, ADD COLUMN sub_discount int NOT NULL DEFAULT 0;
CREATE VIEW all_payments AS SELECT p.id, o.branch_id, p.amount, p.method, p.created_at, 'order'::text AS kind FROM payments p JOIN orders o ON o.id = p.order_id WHERE NOT o.canceled UNION ALL SELECT sp.id + 1000000000, sp.branch_id, sp.amount, sp.method, sp.created_at, 'paket'::text FROM subscription_payments sp;
CREATE TABLE order_photos (id serial PRIMARY KEY, order_id int NOT NULL REFERENCES orders(id) ON DELETE CASCADE, kind text NOT NULL DEFAULT 'Lainnya', mime text NOT NULL DEFAULT 'image/jpeg', data bytea NOT NULL, by_user int REFERENCES users(id), created_at timestamptz DEFAULT now());
CREATE INDEX order_photos_order ON order_photos (order_id);
INSERT INTO zones (name, fee) VALUES ('0-3 km', 5000), ('3-6 km', 10000), ('Di atas 6 km', 15000);

-- Versi 0.6:
CREATE TABLE rate_limits (key text PRIMARY KEY, count int NOT NULL DEFAULT 0, reset_at timestamptz NOT NULL);
CREATE TABLE app_settings (key text PRIMARY KEY, value jsonb NOT NULL);
CREATE TABLE app_images (key text PRIMARY KEY, mime text NOT NULL, data bytea NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE branches ADD COLUMN active boolean NOT NULL DEFAULT true;

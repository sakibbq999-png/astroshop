CREATE TABLE IF NOT EXISTS products (
 id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, description TEXT DEFAULT '',
 category TEXT DEFAULT 'General', image_url TEXT DEFAULT '',
 price_bdt NUMERIC(12,2) NOT NULL DEFAULT 0,
 price_usd NUMERIC(12,2) NOT NULL DEFAULT 0,
 stock INTEGER NOT NULL DEFAULT 0, active BOOLEAN DEFAULT TRUE,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS orders (
 id TEXT PRIMARY KEY, customer_name TEXT NOT NULL, phone TEXT NOT NULL,
 address TEXT NOT NULL, note TEXT DEFAULT '', currency TEXT NOT NULL,
 subtotal NUMERIC(12,2) NOT NULL, delivery_fee NUMERIC(12,2) NOT NULL,
 total NUMERIC(12,2) NOT NULL, payment_method TEXT NOT NULL,
 items JSONB NOT NULL, status TEXT DEFAULT 'pending',
 telegram_sent BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders(created_at DESC);
INSERT INTO products(name,description,category,image_url,price_bdt,price_usd,stock)
SELECT 'Aurora Wireless Headphones','Immersive sound with a clean modern design.','Electronics',
'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=85',4590,42,12
WHERE NOT EXISTS (SELECT 1 FROM products);

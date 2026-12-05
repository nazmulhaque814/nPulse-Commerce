-- nPulse Commerce PostgreSQL Schema (Multi-Tenant: One Account = One Business)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  owner_name VARCHAR(120) NOT NULL DEFAULT 'Business Owner',
  phone VARCHAR(40) DEFAULT '',
  email VARCHAR(160) DEFAULT '',
  address TEXT DEFAULT '',
  language VARCHAR(10) NOT NULL DEFAULT 'en',
  currency VARCHAR(10) NOT NULL DEFAULT 'BDT',
  plan VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
  subscription_status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  phone VARCHAR(40) DEFAULT '',
  password_hash TEXT NOT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'moderator'
    CHECK (role IN ('owner', 'moderator', 'packing_staff', 'manager', 'sales', 'delivery', 'platform_admin')),
  salary NUMERIC(12, 2) NOT NULL DEFAULT 0,
  image_url TEXT DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  permissions JSONB NOT NULL DEFAULT '{"canCreateOrders":true,"canManageInventory":true,"canViewPurchaseCost":false,"canViewFinance":false}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(160) NOT NULL,
  sku VARCHAR(80) NOT NULL,
  category VARCHAR(100) NOT NULL DEFAULT 'Uncategorized',
  selling_price NUMERIC(12, 2) NOT NULL CHECK (selling_price >= 0),
  unit VARCHAR(30) NOT NULL DEFAULT 'Piece',
  low_stock_alert_qty INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_alert_qty >= 0),
  image_url TEXT DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, sku)
);

CREATE TABLE IF NOT EXISTS batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  batch_code VARCHAR(80) NOT NULL,
  purchased_qty INTEGER NOT NULL CHECK (purchased_qty > 0),
  remaining_qty INTEGER NOT NULL CHECK (remaining_qty >= 0),
  total_purchase_cost NUMERIC(12, 2) NOT NULL CHECK (total_purchase_cost >= 0),
  unit_cost NUMERIC(12, 4) NOT NULL CHECK (unit_cost >= 0),
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  adjustments JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, batch_code)
);

CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(140) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(160) DEFAULT '',
  address TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, phone)
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  order_code VARCHAR(40) NOT NULL,
  customer_name VARCHAR(140) NOT NULL,
  customer_phone VARCHAR(40) NOT NULL,
  customer_email VARCHAR(160) DEFAULT '',
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  batch_id UUID REFERENCES batches(id) ON DELETE SET NULL,
  batch_code VARCHAR(80) DEFAULT '',
  product_name VARCHAR(160) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price > 0),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  unit_cost_snapshot NUMERIC(12, 4),
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (due_amount >= 0),
  status VARCHAR(40) NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'Processing', 'Submitted to Courier', 'Completed', 'Cancelled')),
  priority VARCHAR(20) NOT NULL DEFAULT 'Normal' CHECK (priority IN ('Normal', 'Urgent')),
  deadline TIMESTAMPTZ,
  action_tag VARCHAR(100) DEFAULT '',
  moderator_name VARCHAR(120) DEFAULT '',
  packing_staff_name VARCHAR(120) DEFAULT '',
  packed_at TIMESTAMPTZ,
  notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  issues JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, order_code)
);

CREATE TABLE IF NOT EXISTS income_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  source VARCHAR(160) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expense_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Operations',
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  employee_name VARCHAR(120) DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  tag VARCHAR(60) NOT NULL DEFAULT 'Business Note',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(160) NOT NULL,
  purpose VARCHAR(30) NOT NULL CHECK (purpose IN ('reset_password', 'founder_login')),
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON otp_codes(email, purpose, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_business ON products(business_id);
CREATE INDEX IF NOT EXISTS idx_batches_business_product ON batches(business_id, product_id);
CREATE INDEX IF NOT EXISTS idx_orders_business_status ON orders(business_id, status, is_deleted);
CREATE INDEX IF NOT EXISTS idx_expenses_business ON expense_entries(business_id, entry_date);

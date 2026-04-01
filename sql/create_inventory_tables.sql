    -- ============================================================================
    -- INVENTORY MANAGEMENT SYSTEM
    -- For Futuristeeth Dental Clinic Management
    -- ============================================================================

    -- 1. INVENTORY CATEGORIES TABLE
    -- Categorizes inventory items (consumables, equipment, materials, etc.)
    BEGIN;
    
    CREATE TABLE IF NOT EXISTS inventory_categories (
    category_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_id VARCHAR(20) UNIQUE NOT NULL,
    category_name VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    color VARCHAR(20),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    -- 2. INVENTORY SUPPLIERS TABLE
    -- Stores vendor/supplier information
    CREATE TABLE IF NOT EXISTS inventory_suppliers (
    supplier_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_id VARCHAR(20) UNIQUE NOT NULL,
    supplier_name VARCHAR(150) NOT NULL,
    contact_person VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    city VARCHAR(50),
    state_province VARCHAR(50),
    postal_code VARCHAR(20),
    country VARCHAR(50),
    payment_terms VARCHAR(100),
    tax_id VARCHAR(50),
    notes TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    -- 3. INVENTORY ITEMS TABLE
    -- Individual inventory items (syringes, crowns, burs, etc.)
    CREATE TABLE IF NOT EXISTS inventory_items (
    item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_id VARCHAR(20) UNIQUE NOT NULL,
    item_name VARCHAR(150) NOT NULL,
    category_id UUID NOT NULL REFERENCES inventory_categories(category_id),
    sku VARCHAR(100) UNIQUE,
    description TEXT,
    unit_of_measure VARCHAR(20),
    reorder_level INTEGER DEFAULT 10,
    reorder_quantity INTEGER DEFAULT 50,
    unit_cost DECIMAL(10, 2),
    preferred_supplier_id UUID REFERENCES inventory_suppliers(supplier_id),
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    -- 4. INVENTORY LOCATIONS TABLE
    -- Storage locations within the clinic
    CREATE TABLE IF NOT EXISTS inventory_locations (
    location_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_id VARCHAR(20) UNIQUE NOT NULL,
    location_name VARCHAR(100) NOT NULL,
    location_type VARCHAR(50),
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    -- 5. INVENTORY STOCK TABLE
    -- Current stock levels by location
    CREATE TABLE IF NOT EXISTS inventory_stock (
    stock_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID NOT NULL REFERENCES inventory_items(item_id),
    location_id UUID NOT NULL REFERENCES inventory_locations(location_id),
    quantity_on_hand INTEGER DEFAULT 0,
    quantity_reserved INTEGER DEFAULT 0,
    quantity_available INTEGER GENERATED ALWAYS AS (quantity_on_hand - quantity_reserved) STORED,
    last_counted_at TIMESTAMP WITH TIME ZONE,
    last_updated_by UUID REFERENCES auth.users(id),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(item_id, location_id)
    );

    -- 6. INVENTORY TRANSACTIONS TABLE
    -- Audit trail for all stock movements
    CREATE TABLE IF NOT EXISTS inventory_transactions (
    transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_id VARCHAR(20) UNIQUE NOT NULL,
    item_id UUID NOT NULL REFERENCES inventory_items(item_id),
    location_id UUID NOT NULL REFERENCES inventory_locations(location_id),
    transaction_type VARCHAR(50) NOT NULL, -- 'purchase', 'usage', 'adjustment', 'transfer', 'count'
    quantity_change INTEGER NOT NULL,
    quantity_before INTEGER,
    quantity_after INTEGER,
    reference_type VARCHAR(50), -- 'purchase_order', 'appointment', 'manual_adjustment'
    reference_id UUID,
    notes TEXT,
    created_by UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    -- 7. INVENTORY PURCHASE ORDERS TABLE
    -- Track purchase orders from suppliers
    CREATE TABLE IF NOT EXISTS inventory_purchase_orders (
    order_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_id VARCHAR(20) UNIQUE NOT NULL,
    supplier_id UUID NOT NULL REFERENCES inventory_suppliers(supplier_id),
    order_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expected_delivery_date DATE,
    actual_delivery_date DATE,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'ordered', 'received', 'cancelled'
    total_amount DECIMAL(12, 2),
    notes TEXT,
    created_by UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    -- 8. INVENTORY PURCHASE ORDER ITEMS TABLE
    -- Line items for purchase orders
    CREATE TABLE IF NOT EXISTS inventory_purchase_order_items (
    order_item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES inventory_purchase_orders(order_id),
    item_id UUID NOT NULL REFERENCES inventory_items(item_id),
    quantity_ordered INTEGER NOT NULL,
    quantity_received INTEGER DEFAULT 0,
    unit_price DECIMAL(10, 2) NOT NULL,
    line_total DECIMAL(12, 2) GENERATED ALWAYS AS (quantity_ordered * unit_price) STORED,
    notes TEXT
    );

    -- ============================================================================
    -- INDEXES FOR PERFORMANCE
    -- ============================================================================

    CREATE INDEX IF NOT EXISTS idx_inventory_items_category ON inventory_items(category_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_items_supplier ON inventory_items(preferred_supplier_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_stock_item ON inventory_stock(item_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_stock_location ON inventory_stock(location_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_transactions_item ON inventory_transactions(item_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_transactions_location ON inventory_transactions(location_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_transactions_type ON inventory_transactions(transaction_type);
    CREATE INDEX IF NOT EXISTS idx_inventory_transactions_created ON inventory_transactions(created_at);
    CREATE INDEX IF NOT EXISTS idx_inventory_po_supplier ON inventory_purchase_orders(supplier_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_po_status ON inventory_purchase_orders(status);
    CREATE INDEX IF NOT EXISTS idx_inventory_po_items_order ON inventory_purchase_order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_po_items_item ON inventory_purchase_order_items(item_id);

    -- ============================================================================
    -- DISPLAY_ID SEQUENCE & TRIGGER FUNCTIONS
    -- ============================================================================

    -- Create sequences for display_id generation
    CREATE SEQUENCE IF NOT EXISTS inv_cat_display_id_seq START 1;
    CREATE SEQUENCE IF NOT EXISTS inv_supp_display_id_seq START 1;
    CREATE SEQUENCE IF NOT EXISTS inv_item_display_id_seq START 1;
    CREATE SEQUENCE IF NOT EXISTS inv_loc_display_id_seq START 1;
    CREATE SEQUENCE IF NOT EXISTS inv_trans_display_id_seq START 1;
    CREATE SEQUENCE IF NOT EXISTS inv_po_display_id_seq START 1;

    -- Function to generate display_id for inventory_categories
    CREATE OR REPLACE FUNCTION generate_inventory_category_display_id()
    RETURNS TRIGGER AS $$
    BEGIN
    IF NEW.display_id IS NULL THEN
        SELECT 'CAT-' || LPAD(nextval('inv_cat_display_id_seq')::TEXT, 3, '0')
        INTO NEW.display_id;
    END IF;
    RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    -- Function to generate display_id for inventory_suppliers
    CREATE OR REPLACE FUNCTION generate_inventory_supplier_display_id()
    RETURNS TRIGGER AS $$
    BEGIN
    IF NEW.display_id IS NULL THEN
        SELECT 'SUPP-' || LPAD(nextval('inv_supp_display_id_seq')::TEXT, 3, '0')
        INTO NEW.display_id;
    END IF;
    RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    -- Function to generate display_id for inventory_items
    CREATE OR REPLACE FUNCTION generate_inventory_item_display_id()
    RETURNS TRIGGER AS $$
    BEGIN
    IF NEW.display_id IS NULL THEN
        SELECT 'INVITEM-' || LPAD(nextval('inv_item_display_id_seq')::TEXT, 3, '0')
        INTO NEW.display_id;
    END IF;
    RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    -- Function to generate display_id for inventory_locations
    CREATE OR REPLACE FUNCTION generate_inventory_location_display_id()
    RETURNS TRIGGER AS $$
    BEGIN
    IF NEW.display_id IS NULL THEN
        SELECT 'LOC-' || LPAD(nextval('inv_loc_display_id_seq')::TEXT, 3, '0')
        INTO NEW.display_id;
    END IF;
    RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    -- Function to generate display_id for inventory_transactions
    CREATE OR REPLACE FUNCTION generate_inventory_transaction_display_id()
    RETURNS TRIGGER AS $$
    BEGIN
    IF NEW.display_id IS NULL THEN
        SELECT 'INVTX-' || LPAD(nextval('inv_trans_display_id_seq')::TEXT, 3, '0')
        INTO NEW.display_id;
    END IF;
    RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    -- Function to generate display_id for inventory_purchase_orders
    CREATE OR REPLACE FUNCTION generate_inventory_po_display_id()
    RETURNS TRIGGER AS $$
    BEGIN
    IF NEW.display_id IS NULL THEN
        SELECT 'PO-' || LPAD(nextval('inv_po_display_id_seq')::TEXT, 3, '0')
        INTO NEW.display_id;
    END IF;
    RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    -- ============================================================================
    -- TRIGGERS FOR DISPLAY_ID GENERATION
    -- ============================================================================

    DROP TRIGGER IF EXISTS trigger_inventory_category_display_id ON inventory_categories;
    CREATE TRIGGER trigger_inventory_category_display_id
    BEFORE INSERT ON inventory_categories
    FOR EACH ROW
    EXECUTE FUNCTION generate_inventory_category_display_id();

    DROP TRIGGER IF EXISTS trigger_inventory_supplier_display_id ON inventory_suppliers;
    CREATE TRIGGER trigger_inventory_supplier_display_id
    BEFORE INSERT ON inventory_suppliers
    FOR EACH ROW
    EXECUTE FUNCTION generate_inventory_supplier_display_id();

    DROP TRIGGER IF EXISTS trigger_inventory_item_display_id ON inventory_items;
    CREATE TRIGGER trigger_inventory_item_display_id
    BEFORE INSERT ON inventory_items
    FOR EACH ROW
    EXECUTE FUNCTION generate_inventory_item_display_id();

    DROP TRIGGER IF EXISTS trigger_inventory_location_display_id ON inventory_locations;
    CREATE TRIGGER trigger_inventory_location_display_id
    BEFORE INSERT ON inventory_locations
    FOR EACH ROW
    EXECUTE FUNCTION generate_inventory_location_display_id();

    DROP TRIGGER IF EXISTS trigger_inventory_transaction_display_id ON inventory_transactions;
    CREATE TRIGGER trigger_inventory_transaction_display_id
    BEFORE INSERT ON inventory_transactions
    FOR EACH ROW
    EXECUTE FUNCTION generate_inventory_transaction_display_id();

    DROP TRIGGER IF EXISTS trigger_inventory_po_display_id ON inventory_purchase_orders;
    CREATE TRIGGER trigger_inventory_po_display_id
    BEFORE INSERT ON inventory_purchase_orders
    FOR EACH ROW
    EXECUTE FUNCTION generate_inventory_po_display_id();

        -- ============================================================================
        -- INITIAL DATA (OPTIONAL - MOCK SEED)
        -- ============================================================================

        DO $$
        DECLARE
            seed_user_id UUID := '83123f7e-b4bb-4477-80f0-d03d9958a20d'::uuid;
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = seed_user_id) THEN
                RAISE NOTICE 'Seed user % does not exist in auth.users; inventory seed may fail on FK columns.', seed_user_id;
            END IF;
        END $$;

        TRUNCATE TABLE
            inventory_purchase_order_items,
            inventory_transactions,
            inventory_stock,
            inventory_purchase_orders,
            inventory_items,
            inventory_suppliers,
            inventory_locations,
            inventory_categories
        RESTART IDENTITY;

        ALTER SEQUENCE IF EXISTS inv_cat_display_id_seq RESTART WITH 1;
        ALTER SEQUENCE IF EXISTS inv_supp_display_id_seq RESTART WITH 1;
        ALTER SEQUENCE IF EXISTS inv_item_display_id_seq RESTART WITH 1;
        ALTER SEQUENCE IF EXISTS inv_loc_display_id_seq RESTART WITH 1;
        ALTER SEQUENCE IF EXISTS inv_trans_display_id_seq RESTART WITH 1;
        ALTER SEQUENCE IF EXISTS inv_po_display_id_seq RESTART WITH 1;

        INSERT INTO inventory_categories (display_id, category_name, description, icon, color, is_active) VALUES
        ('CAT-001', 'Consumables', 'Single-use items such as gloves, masks, and bibs', 'droplet', 'blue', true),
        ('CAT-002', 'Materials', 'Dental materials for restorative procedures', 'flask', 'green', true),
        ('CAT-003', 'Instruments', 'Reusable instruments and burs', 'wrench', 'orange', true),
        ('CAT-004', 'PPE', 'Personal protective equipment for clinic safety', 'shield', 'red', true)
        ON CONFLICT (display_id) DO NOTHING;

        INSERT INTO inventory_suppliers (display_id, supplier_name, contact_person, email, phone, address, city, state_province, postal_code, country, payment_terms, tax_id, notes, is_active) VALUES
        ('SUPP-001', 'SmileCare Dental Supply', 'Ana Reyes', 'ana@smilecare.ph', '+63-917-100-9001', '12 Health Ave', 'Quezon City', 'NCR', '1100', 'Philippines', 'Net 30', 'TIN-9001', 'Primary consumables vendor', true),
        ('SUPP-002', 'ProDent Materials', 'Mark Santos', 'mark@prodent.ph', '+63-917-100-9002', '88 Med St', 'Makati', 'NCR', '1200', 'Philippines', 'Net 45', 'TIN-9002', 'Composite and cement supplier', true),
        ('SUPP-003', 'ClinicTools Hub', 'Lea Cruz', 'lea@clinictools.ph', '+63-917-100-9003', '45 Sterile Rd', 'Pasig', 'NCR', '1600', 'Philippines', 'Net 30', 'TIN-9003', 'Instrument and bur provider', true)
        ON CONFLICT (display_id) DO NOTHING;

        INSERT INTO inventory_locations (display_id, location_name, location_type, description, is_active) VALUES
        ('LOC-001', 'FuturisTeeth Clinic', 'clinic', 'Primary and only stock location for the clinic', true)
        ON CONFLICT (display_id) DO NOTHING;

        INSERT INTO inventory_items
        (display_id, item_name, category_id, sku, description, unit_of_measure, reorder_level, reorder_quantity, unit_cost, preferred_supplier_id, is_active, notes)
        SELECT v.display_id, v.item_name, c.category_id, v.sku, v.description, v.unit_of_measure, v.reorder_level, v.reorder_quantity, v.unit_cost, s.supplier_id, true, v.notes
        FROM (
            VALUES
                ('INVITEM-001', 'Latex Gloves Medium', 'Consumables', 'SKU-PPE-GLV-M', 'Examination gloves medium', 'box', 30, 100, 180.00, 'SUPP-001', 'Daily clinic use'),
                ('INVITEM-002', 'Surgical Mask 3-Ply', 'PPE', 'SKU-PPE-MSK-3P', 'Disposable 3-ply masks', 'box', 25, 80, 120.00, 'SUPP-001', 'Frontdesk and operatory use'),
                ('INVITEM-003', 'Composite Resin A2', 'Materials', 'SKU-MAT-COMP-A2', 'Light-cure composite shade A2', 'syringe', 20, 60, 950.00, 'SUPP-002', 'Restorative procedures'),
                ('INVITEM-004', 'Etchant Gel 37%', 'Materials', 'SKU-MAT-ETCH-37', 'Phosphoric acid etchant', 'syringe', 15, 50, 420.00, 'SUPP-002', 'Bonding protocol'),
                ('INVITEM-005', 'Diamond Bur Round #2', 'Instruments', 'SKU-INS-BUR-R2', 'Round diamond bur size #2', 'piece', 40, 120, 95.00, 'SUPP-003', 'High-turnover bur')
        ) AS v(display_id, item_name, category_name, sku, description, unit_of_measure, reorder_level, reorder_quantity, unit_cost, supplier_display_id, notes)
        JOIN inventory_categories c ON c.category_name = v.category_name
        JOIN inventory_suppliers s ON s.display_id = v.supplier_display_id
        ON CONFLICT (display_id) DO NOTHING;

        INSERT INTO inventory_stock (item_id, location_id, quantity_on_hand, quantity_reserved, last_counted_at, last_updated_by)
        SELECT
            i.item_id,
            l.location_id,
            x.quantity_on_hand,
            x.quantity_reserved,
            NOW() - (x.days_ago || ' days')::interval,
            '83123f7e-b4bb-4477-80f0-d03d9958a20d'::uuid
        FROM (
            VALUES
                ('INVITEM-001', 'LOC-001', 140, 10, 2),
                ('INVITEM-002', 'LOC-001', 90, 5, 3),
                ('INVITEM-003', 'LOC-001', 45, 2, 1),
                ('INVITEM-004', 'LOC-001', 35, 1, 4),
                ('INVITEM-005', 'LOC-001', 180, 15, 2)
        ) AS x(item_display_id, location_display_id, quantity_on_hand, quantity_reserved, days_ago)
        JOIN inventory_items i ON i.display_id = x.item_display_id
        JOIN inventory_locations l ON l.display_id = x.location_display_id
        ON CONFLICT (item_id, location_id) DO UPDATE
        SET
            quantity_on_hand = EXCLUDED.quantity_on_hand,
            quantity_reserved = EXCLUDED.quantity_reserved,
            last_counted_at = EXCLUDED.last_counted_at,
            last_updated_by = EXCLUDED.last_updated_by,
            updated_at = NOW();

        INSERT INTO inventory_purchase_orders
        (display_id, supplier_id, order_date, expected_delivery_date, actual_delivery_date, status, total_amount, notes, created_by)
        SELECT
            po.display_id,
            s.supplier_id,
            po.order_date,
            po.expected_delivery_date,
            po.actual_delivery_date,
            po.status,
            po.total_amount,
            po.notes,
            '83123f7e-b4bb-4477-80f0-d03d9958a20d'::uuid
        FROM (
            VALUES
                ('PO-001', 'SUPP-002', NOW() - INTERVAL '15 days', CURRENT_DATE - 8, CURRENT_DATE - 7, 'received', 21400.00, 'Monthly restorative materials order'),
                ('PO-002', 'SUPP-001', NOW() - INTERVAL '5 days', CURRENT_DATE + 2, NULL, 'ordered', 17600.00, 'PPE replenishment order')
        ) AS po(display_id, supplier_display_id, order_date, expected_delivery_date, actual_delivery_date, status, total_amount, notes)
        JOIN inventory_suppliers s ON s.display_id = po.supplier_display_id
        ON CONFLICT (display_id) DO UPDATE
        SET
            supplier_id = EXCLUDED.supplier_id,
            status = EXCLUDED.status,
            total_amount = EXCLUDED.total_amount,
            notes = EXCLUDED.notes,
            updated_at = NOW();

        INSERT INTO inventory_purchase_order_items (order_id, item_id, quantity_ordered, quantity_received, unit_price, notes)
        SELECT o.order_id, i.item_id, x.quantity_ordered, x.quantity_received, x.unit_price, x.notes
        FROM (
            VALUES
                ('PO-001', 'INVITEM-003', 30, 30, 930.00, 'Composite fully delivered'),
                ('PO-001', 'INVITEM-004', 25, 25, 410.00, 'Etchant fully delivered'),
                ('PO-002', 'INVITEM-001', 80, 0, 175.00, 'Awaiting delivery'),
                ('PO-002', 'INVITEM-002', 60, 0, 110.00, 'Awaiting delivery')
        ) AS x(po_display_id, item_display_id, quantity_ordered, quantity_received, unit_price, notes)
        JOIN inventory_purchase_orders o ON o.display_id = x.po_display_id
        JOIN inventory_items i ON i.display_id = x.item_display_id
        WHERE NOT EXISTS (
            SELECT 1
            FROM inventory_purchase_order_items poi
            WHERE poi.order_id = o.order_id
                AND poi.item_id = i.item_id
                AND poi.quantity_ordered = x.quantity_ordered
        );

        INSERT INTO inventory_transactions
        (display_id, item_id, location_id, transaction_type, quantity_change, quantity_before, quantity_after, reference_type, reference_id, notes, created_by, expiry_date, lot_number, source_batch_id, customer_type, patient_id, walkin_name, walkin_phone)
        VALUES
        ('INVTX-001', (SELECT item_id FROM inventory_items WHERE display_id = 'INVITEM-003'), (SELECT location_id FROM inventory_locations WHERE display_id = 'LOC-001'), 'purchase', 30, 15, 45, 'purchase_order', NULL, 'Received composite from PO-001', '83123f7e-b4bb-4477-80f0-d03d9958a20d', CURRENT_DATE + 420, 'LOT-COMP-2601', NULL, NULL, NULL, NULL, NULL),
        ('INVTX-002', (SELECT item_id FROM inventory_items WHERE display_id = 'INVITEM-003'), (SELECT location_id FROM inventory_locations WHERE display_id = 'LOC-001'), 'usage', -3, 45, 42, 'appointment', NULL, 'Walk-in restoration consumption', '83123f7e-b4bb-4477-80f0-d03d9958a20d', CURRENT_DATE + 420, 'LOT-COMP-2601', NULL, 'walkin', NULL, 'Juan Dela Cruz', '+63-917-555-0199'),
        ('INVTX-003', (SELECT item_id FROM inventory_items WHERE display_id = 'INVITEM-001'), (SELECT location_id FROM inventory_locations WHERE display_id = 'LOC-001'), 'adjustment', -5, 140, 135, 'manual_adjustment', NULL, 'Damaged box removed from stock', '83123f7e-b4bb-4477-80f0-d03d9958a20d', CURRENT_DATE + 700, 'LOT-GLV-2603', NULL, NULL, NULL, NULL, NULL)
        ON CONFLICT (display_id) DO NOTHING;

        INSERT INTO inventory_transactions
        (display_id, item_id, location_id, transaction_type, quantity_change, quantity_before, quantity_after, reference_type, reference_id, notes, created_by, customer_type, patient_id)
        SELECT
            'INVTX-004',
            i.item_id,
            l.location_id,
            'usage',
            -1,
            42,
            41,
            'appointment',
            NULL,
            'Registered patient treatment usage',
            '83123f7e-b4bb-4477-80f0-d03d9958a20d'::uuid,
            'registered',
            p.patient_id
        FROM inventory_items i
        JOIN inventory_locations l ON l.display_id = 'LOC-001'
        CROSS JOIN LATERAL (
            SELECT patient_id
            FROM public.patients
            ORDER BY created_at NULLS LAST, patient_id
            LIMIT 1
        ) p
        WHERE i.display_id = 'INVITEM-003'
        ON CONFLICT (display_id) DO NOTHING;

        SELECT setval(
            'inv_cat_display_id_seq',
            COALESCE((SELECT MAX(NULLIF(regexp_replace(display_id, '\D', '', 'g'), '')::int) FROM inventory_categories), 1),
            true
        );

        SELECT setval(
            'inv_supp_display_id_seq',
            COALESCE((SELECT MAX(NULLIF(regexp_replace(display_id, '\D', '', 'g'), '')::int) FROM inventory_suppliers), 1),
            true
        );

        SELECT setval(
            'inv_item_display_id_seq',
            COALESCE((SELECT MAX(NULLIF(regexp_replace(display_id, '\D', '', 'g'), '')::int) FROM inventory_items), 1),
            true
        );

        SELECT setval(
            'inv_loc_display_id_seq',
            COALESCE((SELECT MAX(NULLIF(regexp_replace(display_id, '\D', '', 'g'), '')::int) FROM inventory_locations), 1),
            true
        );

        SELECT setval(
            'inv_trans_display_id_seq',
            COALESCE((SELECT MAX(NULLIF(regexp_replace(display_id, '\D', '', 'g'), '')::int) FROM inventory_transactions), 1),
            true
        );

        SELECT setval(
            'inv_po_display_id_seq',
            COALESCE((SELECT MAX(NULLIF(regexp_replace(display_id, '\D', '', 'g'), '')::int) FROM inventory_purchase_orders), 1),
            true
        );

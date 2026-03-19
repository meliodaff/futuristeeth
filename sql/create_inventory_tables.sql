    -- ============================================================================
    -- INVENTORY MANAGEMENT SYSTEM
    -- For Futuristeeth Dental Clinic Management
    -- ============================================================================

    -- 1. INVENTORY CATEGORIES TABLE
    -- Categorizes inventory items (consumables, equipment, materials, etc.)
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
    -- INITIAL DATA (OPTIONAL - Examples)
    -- ============================================================================

    -- Reset inventory data (safe order for foreign-key dependencies)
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

    -- Reset display_id sequences so IDs start clean on reseed
    ALTER SEQUENCE inv_cat_display_id_seq RESTART WITH 1;
    ALTER SEQUENCE inv_supp_display_id_seq RESTART WITH 1;
    ALTER SEQUENCE inv_item_display_id_seq RESTART WITH 1;
    ALTER SEQUENCE inv_loc_display_id_seq RESTART WITH 1;
    ALTER SEQUENCE inv_trans_display_id_seq RESTART WITH 1;
    ALTER SEQUENCE inv_po_display_id_seq RESTART WITH 1;

    -- Sample categories
    INSERT INTO inventory_categories (category_name, description, icon) VALUES
    ('Consumables', 'Single-use items (syringes, gloves, masks)', 'droplet'),
    ('Materials', 'Dental materials (amalgam, composite, cements)', 'vials'),
    ('Equipment', 'Instruments and tools', 'wrench'),
    ('Supplies', 'Office and clinic supplies', 'box')
    ON CONFLICT DO NOTHING;

    -- Single location setup (current clinic-only setup)
    INSERT INTO inventory_locations (location_name, location_type, description) VALUES
    ('FuturisTeeth Clinic', 'clinic', 'Primary and only stock location for current setup')
    ON CONFLICT DO NOTHING;

    -- Sample suppliers
    INSERT INTO inventory_suppliers (supplier_name, contact_person, email, phone, address, city, state_province, postal_code, country, payment_terms, tax_id, notes) VALUES
    ('Dental Supplies Plus', 'John Smith', 'john@dentalsuppliesplus.com', '+1-800-555-0101', '123 Medical Ave', 'Los Angeles', 'CA', '90001', 'USA', 'Net 30', 'TAX123456', 'Primary supplier for consumables'),
    ('ProDental Equipment Co.', 'Maria Garcia', 'maria@prodental.com', '+1-800-555-0102', '456 Industrial Blvd', 'Chicago', 'IL', '60601', 'USA', 'Net 45', 'TAX789012', 'Equipment and instruments'),
    ('MedMaterials International', 'Chen Wei', 'support@medmaterials.com', '+1-800-555-0103', '789 Commerce St', 'New York', 'NY', '10001', 'USA', 'Net 30', 'TAX345678', 'Dental materials and composites'),
    ('Quick Supply Distributors', 'Lisa Johnson', 'orders@quicksupply.com', '+1-800-555-0104', '321 Distribution Way', 'Houston', 'TX', '77001', 'USA', 'Net 15', 'TAX901234', 'Emergency/rush orders available')
    ON CONFLICT DO NOTHING;

    -- Sample items (with supplier reference)
    -- NOTE: Sample suppliers must exist first; these will reference them by email domain match
    INSERT INTO inventory_items (item_name, category_id, sku, description, unit_of_measure, reorder_level, reorder_quantity, unit_cost, is_active, notes) 
    SELECT 
    CASE WHEN cat.category_name = 'Consumables' THEN 'Dental Syringes 30G' ELSE NULL END,
    cat.category_id,
    'SKU-SYR-30G',
    'Sterile dental syringes 30 gauge',
    'Box of 100',
    50,
    200,
    45.00,
    true,
    'For local anesthetic administration'
    FROM inventory_categories cat WHERE cat.category_name = 'Consumables' AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE sku = 'SKU-SYR-30G')
    UNION ALL
    SELECT 
    CASE WHEN cat.category_name = 'Consumables' THEN 'Latex Examination Gloves' ELSE NULL END,
    cat.category_id,
    'SKU-GLOVE-100',
    'Powdered latex examination gloves',
    'Box of 100 pairs',
    200,
    500,
    12.50,
    true,
    'Standard protection gloves'
    FROM inventory_categories cat WHERE cat.category_name = 'Consumables' AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE sku = 'SKU-GLOVE-100')
    UNION ALL
    SELECT 
    CASE WHEN cat.category_name = 'Consumables' THEN 'Surgical Masks' ELSE NULL END,
    cat.category_id,
    'SKU-MASK-SURGICAL',
    'Disposable surgical masks',
    'Box of 50',
    100,
    300,
    8.99,
    true,
    'Level 3 protection'
    FROM inventory_categories cat WHERE cat.category_name = 'Consumables' AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE sku = 'SKU-MASK-SURGICAL')
    UNION ALL
    SELECT 
    CASE WHEN cat.category_name = 'Materials' THEN 'Composite Resin Z350' ELSE NULL END,
    cat.category_id,
    'SKU-COMP-Z350',
    'Light-cured composite resin',
    'Syringe',
    20,
    100,
    3.50,
    true,
    'Universal composite for restorations'
    FROM inventory_categories cat WHERE cat.category_name = 'Materials' AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE sku = 'SKU-COMP-Z350')
    UNION ALL
    SELECT 
    CASE WHEN cat.category_name = 'Materials' THEN 'Glass Ionomer Cement' ELSE NULL END,
    cat.category_id,
    'SKU-GIC-STANDARD',
    'Light-cured glass ionomer cement',
    'Syringe',
    15,
    50,
    2.75,
    true,
    'For bases and liners'
    FROM inventory_categories cat WHERE cat.category_name = 'Materials' AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE sku = 'SKU-GIC-STANDARD')
    UNION ALL
    SELECT 
    CASE WHEN cat.category_name = 'Equipment' THEN 'Diamond Bur Round 2.0mm' ELSE NULL END,
    cat.category_id,
    'SKU-BUR-DIAMOND-2.0',
    'Diamond round bur for polishing',
    'Individual',
    15,
    50,
    4.25,
    true,
    'High-speed handpiece compatible'
    FROM inventory_categories cat WHERE cat.category_name = 'Equipment' AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE sku = 'SKU-BUR-DIAMOND-2.0')
    UNION ALL
    SELECT 
    CASE WHEN cat.category_name = 'Equipment' THEN 'Suction Tips Autoclavable' ELSE NULL END,
    cat.category_id,
    'SKU-SUCTION-TIPS',
    'Reusable autoclavable suction tips',
    'Pack of 10',
    10,
    30,
    15.00,
    true,
    'Universal fit'
    FROM inventory_categories cat WHERE cat.category_name = 'Equipment' AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE sku = 'SKU-SUCTION-TIPS')
    UNION ALL
    SELECT 
    CASE WHEN cat.category_name = 'Supplies' THEN 'Patient Bibs Disposable' ELSE NULL END,
    cat.category_id,
    'SKU-BIB-DISP',
    'Disposable patient bibs with fasteners',
    'Box of 500',
    300,
    1000,
    22.50,
    true,
    'Blue color, 13" x 18"'
    FROM inventory_categories cat WHERE cat.category_name = 'Supplies' AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE sku = 'SKU-BIB-DISP')
    UNION ALL
    SELECT 
    CASE WHEN cat.category_name = 'Supplies' THEN 'Gauze Squares 4x4' ELSE NULL END,
    cat.category_id,
    'SKU-GAUZE-4x4',
    'Sterile gauze squares 4x4 inches',
    'Box of 200',
    100,
    500,
    18.00,
    true,
    '8-ply non-sterile'
    FROM inventory_categories cat WHERE cat.category_name = 'Supplies' AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE sku = 'SKU-GAUZE-4x4')
    ON CONFLICT DO NOTHING;

    -- Sample stock levels (single clinic location, ready for future multi-location scaling)
    INSERT INTO inventory_stock (item_id, location_id, quantity_on_hand, quantity_reserved)
    SELECT 
    i.item_id,
    l.location_id,
    300 as quantity_on_hand,
    0
    FROM inventory_items i
    CROSS JOIN inventory_locations l
    WHERE NOT EXISTS (
    SELECT 1 FROM inventory_stock 
    WHERE inventory_stock.item_id = i.item_id 
    AND inventory_stock.location_id = l.location_id
    )
    ON CONFLICT (item_id, location_id) DO NOTHING;

    -- Sample purchase orders (if needed - requires user_id, so this may need adjustment for your test user)
    -- Uncomment and modify if you have a test user ID available
    /*
    INSERT INTO inventory_purchase_orders (supplier_id, expected_delivery_date, status, total_amount, notes, created_by)
    SELECT 
    s.supplier_id,
    CURRENT_DATE + INTERVAL '7 days',
    'pending',
    2500.00,
    'Initial stock replenishment',
    (SELECT user_id FROM auth.users LIMIT 1)
    FROM inventory_suppliers s
    WHERE s.supplier_name = 'Dental Supplies Plus'
    LIMIT 1
    ON CONFLICT DO NOTHING;
    */

    -- Sample transactions log (if needed - requires user_id)
    -- Uncomment and modify if you have a test user ID available
    /*
    INSERT INTO inventory_transactions (item_id, location_id, transaction_type, quantity_change, quantity_before, quantity_after, notes, created_by)
    SELECT 
    i.item_id,
    l.location_id,
    'purchase',
    100,
    0,
    100,
    'Initial stock received',
    (SELECT user_id FROM auth.users LIMIT 1)
    FROM inventory_items i
    CROSS JOIN inventory_locations l
    WHERE l.location_type = 'storage'
    LIMIT 1
    ON CONFLICT DO NOTHING;
    */

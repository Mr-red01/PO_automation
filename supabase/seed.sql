-- Oakmere Industrial PO Automation — Idempotent Seed Script
-- Generated from scripts/seed-data.ts
-- Safe to run multiple times. Contains NO DROP, DELETE, or TRUNCATE statements.
-- Paste directly into Supabase Dashboard -> SQL Editor, or run via psql.

DO $$
DECLARE
  v_oakmere_id uuid;
  v_company_b_id uuid;
  v_customer_id uuid;
BEGIN
  -- 1. Companies
  INSERT INTO public.companies (name, slug)
  VALUES ('Oakmere Industrial', 'oakmere-industrial')
  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_oakmere_id;

  INSERT INTO public.companies (name, slug)
  VALUES ('Test Company B', 'test-company-b')
  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_company_b_id;

  -- 2. Sequential Sales Order Counters
  INSERT INTO public.company_counters (company_id, last_so_number)
  VALUES (v_oakmere_id, 5000), (v_company_b_id, 5000)
  ON CONFLICT (company_id) DO NOTHING;

  -- 3. Oakmere Industrial Parts (60 parts, including all 10 sample PO SKUs)
  INSERT INTO public.parts (company_id, part_number, description, category, unit, unit_price, active)
  VALUES
    (v_oakmere_id, 'OAK-CRT-101', '2-Shelf Steel Utility Cart, 24x36, 500 lb Cap', 'Steel Carts', 'EA', 189.00, true),
    (v_oakmere_id, 'OAK-CRT-102', '3-Shelf Steel Utility Cart, 24x36, 700 lb Cap', 'Steel Carts', 'EA', 229.00, true),
    (v_oakmere_id, 'OAK-CRT-103', 'Heavy-Duty Welded Service Cart, 24x48, 1200 lb Cap', 'Steel Carts', 'EA', 269.00, true),
    (v_oakmere_id, 'OAK-CRT-104', 'Deep-Lip Steel Stock Cart, 18x32, 600 lb Cap', 'Steel Carts', 'EA', 174.50, true),
    (v_oakmere_id, 'OAK-CRT-105', 'Stainless Top Prep Cart, 24x36, Locking Casters', 'Steel Carts', 'EA', 349.00, true),
    (v_oakmere_id, 'OAK-CRT-106', 'Order Picker Ladder Cart, 3-Step, 800 lb Cap', 'Steel Carts', 'EA', 412.00, true),
    (v_oakmere_id, 'OAK-CRT-107', 'Flatbed Steel Platform Truck, 24x48, 2000 lb Cap', 'Steel Carts', 'EA', 295.00, true),
    (v_oakmere_id, 'OAK-CRT-108', 'Flatbed Steel Platform Truck, 30x60, 2500 lb Cap', 'Steel Carts', 'EA', 368.00, true),
    (v_oakmere_id, 'OAK-CRT-109', 'Enclosed Locking Maintenance Cart, 24x36, 2-Drawer', 'Steel Carts', 'EA', 589.00, true),
    (v_oakmere_id, 'OAK-CRT-110', '5-Drawer Rolling Tool Cart, Red Powder Coat', 'Steel Carts', 'EA', 499.00, true),
    (v_oakmere_id, 'OAK-CRT-111', 'A-Frame Sheet & Panel Cart, 3000 lb Cap', 'Steel Carts', 'EA', 624.00, true),
    (v_oakmere_id, 'OAK-CRT-112', 'Tilt-Handle Bar Stock Cart, 24x60, 2400 lb Cap', 'Steel Carts', 'EA', 445.00, true),
    (v_oakmere_id, 'OAK-CRT-113', 'Low-Profile Drum Dolly Cart, 55-Gal Steel Ring', 'Steel Carts', 'EA', 118.00, true),
    (v_oakmere_id, 'OAK-CRT-114', 'Bin-Ready Parts Cart, 24x36, w/ 12 Hanging Rails', 'Steel Carts', 'EA', 315.00, true),
    (v_oakmere_id, 'OAK-CRT-115', 'Mobile Instrument Cart, 18x24, ESD Mat Top', 'Steel Carts', 'EA', 279.00, true),
    (v_oakmere_id, 'OAK-CRT-116', 'High-Capacity Mesh Cage Cart, 24x48, Hinged Gate', 'Steel Carts', 'EA', 685.00, true),
    (v_oakmere_id, 'OAK-CRT-117', 'Steel Folding Shelf Cart, 18x30, Compact', 'Steel Carts', 'EA', 156.00, true),
    (v_oakmere_id, 'OAK-CRT-118', 'Ergonomic Scissor-Lift Table Cart, 1100 lb Cap', 'Steel Carts', 'EA', 890.00, true),
    (v_oakmere_id, 'OAK-CRT-119', 'Dual-Handle Heavy Haul Wagon, 30x48, Pneumatic', 'Steel Carts', 'EA', 429.00, true),
    (v_oakmere_id, 'OAK-CRT-120', 'Replacement 5-Inch Swivel Caster Kit (Set of 4)', 'Steel Carts', 'SET', 68.00, true),
    (v_oakmere_id, 'OAK-SHV-201', '5-Tier Rivet Steel Shelving, 36x18x72, 800 lb/Shelf', 'Shelving', 'EA', 164.00, true),
    (v_oakmere_id, 'OAK-SHV-202', '5-Tier Rivet Steel Shelving, 48x24x72, 800 lb/Shelf', 'Shelving', 'EA', 218.00, true),
    (v_oakmere_id, 'OAK-SHV-203', '5-Tier Rivet Steel Shelving, 48x24x84, 1000 lb/Shelf', 'Shelving', 'EA', 264.00, true),
    (v_oakmere_id, 'OAK-SHV-204', '6-Tier Open Steel Clip Shelving, 36x12x84', 'Shelving', 'EA', 185.00, true),
    (v_oakmere_id, 'OAK-SHV-205', '6-Tier Closed Steel Clip Shelving, 36x18x84', 'Shelving', 'EA', 242.00, true),
    (v_oakmere_id, 'OAK-SHV-206', 'Wide-Span Bulk Rack Starter, 60x24x84, 3-Level', 'Shelving', 'EA', 398.00, true),
    (v_oakmere_id, 'OAK-SHV-207', 'Wide-Span Bulk Rack Add-On, 60x24x84, 3-Level', 'Shelving', 'EA', 329.00, true),
    (v_oakmere_id, 'OAK-SHV-208', 'Wide-Span Bulk Rack Starter, 72x36x84, 4-Level', 'Shelving', 'EA', 545.00, true),
    (v_oakmere_id, 'OAK-SHV-209', 'Galvanized Wire Decking Panel, 48x24', 'Shelving', 'EA', 34.50, true),
    (v_oakmere_id, 'OAK-SHV-210', 'Galvanized Wire Decking Panel, 60x24', 'Shelving', 'EA', 42.00, true),
    (v_oakmere_id, 'OAK-SHV-211', 'Chrome Wire Metro Shelving, 48x18x72, 4-Tier', 'Shelving', 'EA', 179.00, true),
    (v_oakmere_id, 'OAK-SHV-212', 'Mobile Chrome Wire Rack, 48x24x76, w/ Casters', 'Shelving', 'EA', 238.00, true),
    (v_oakmere_id, 'OAK-SHV-213', 'Single-Sided Cantilever Bar Rack, 72" High', 'Shelving', 'EA', 780.00, true),
    (v_oakmere_id, 'OAK-SHV-214', 'Wall-Mount Steel Louvered Bin Panel, 36x24', 'Shelving', 'EA', 89.00, true),
    (v_oakmere_id, 'OAK-SHV-215', 'Steel Bin Shelving Unit, 36x12x84, 36 Bins Included', 'Shelving', 'EA', 425.00, true),
    (v_oakmere_id, 'OAK-SHV-216', 'Pallet Rack Upright Frame, 42x120, Teardrop', 'Shelving', 'EA', 148.00, true),
    (v_oakmere_id, 'OAK-SHV-217', 'Pallet Rack Step Beam, 96" Length, Pair', 'Shelving', 'SET', 96.00, true),
    (v_oakmere_id, 'OAK-SHV-218', 'Seismic Floor Anchor Bolt Kit (Pack of 8)', 'Shelving', 'SET', 24.00, true),
    (v_oakmere_id, 'OAK-SHV-219', 'Extra Steel Deck Shelf, 48x24, Powder-Coated', 'Shelving', 'EA', 48.00, true),
    (v_oakmere_id, 'OAK-SHV-220', 'Row Spacer Bracket, 12", Galvanized (Pair)', 'Shelving', 'SET', 18.50, true),
    (v_oakmere_id, 'OAK-WBK-301', 'Maple Top Steel Workbench, 60x30x34, Open Frame', 'Workbenches', 'EA', 465.00, true),
    (v_oakmere_id, 'OAK-WBK-302', 'Maple Top Steel Workbench, 72x30x34, Open Frame', 'Workbenches', 'EA', 535.00, true),
    (v_oakmere_id, 'OAK-WBK-303', 'Steel Top Heavy Fabrication Bench, 60x30x34, 12ga', 'Workbenches', 'EA', 590.00, true),
    (v_oakmere_id, 'OAK-WBK-304', 'Steel Top Heavy Fabrication Bench, 72x36x34, 12ga', 'Workbenches', 'EA', 685.00, true),
    (v_oakmere_id, 'OAK-WBK-305', 'Welding Table Workbench, 48x30, 3/8" Slotted Plate', 'Workbenches', 'EA', 795.00, true),
    (v_oakmere_id, 'OAK-WBK-306', 'ESD Laminate Electronics Workbench, 60x30, Adj Height', 'Workbenches', 'EA', 615.00, true),
    (v_oakmere_id, 'OAK-WBK-307', 'ESD Laminate Electronics Workbench, 72x30, Adj Height', 'Workbenches', 'EA', 695.00, true),
    (v_oakmere_id, 'OAK-WBK-308', 'Packing Station Workbench, 60x30, w/ Paper Roll Rack', 'Workbenches', 'EA', 548.00, true),
    (v_oakmere_id, 'OAK-WBK-309', 'Rolling Steel Workbench, 48x24, Locking Casters', 'Workbenches', 'EA', 428.00, true),
    (v_oakmere_id, 'OAK-WBK-310', 'Double-Drawer Cabinet Workbench, 72x30, Butcher Block', 'Workbenches', 'EA', 940.00, true),
    (v_oakmere_id, 'OAK-WBK-311', 'Crank-Adjust Ergonomic Workbench, 60x30, Maple Top', 'Workbenches', 'EA', 875.00, true),
    (v_oakmere_id, 'OAK-WBK-312', 'Electric Lift Workbench, 60x30, Dual Motor', 'Workbenches', 'EA', 1290.00, true),
    (v_oakmere_id, 'OAK-WBK-313', 'Overhead Steel Riser Shelf, 60" Wide, w/ LED Bar', 'Workbenches', 'EA', 245.00, true),
    (v_oakmere_id, 'OAK-WBK-314', 'Overhead Steel Riser Shelf, 72" Wide, w/ LED Bar', 'Workbenches', 'EA', 278.00, true),
    (v_oakmere_id, 'OAK-WBK-315', 'Under-Bench Locking Drawer Module, 2-Drawer', 'Workbenches', 'EA', 195.00, true),
    (v_oakmere_id, 'OAK-WBK-316', 'Under-Bench Lower Steel Shelf, 60x24', 'Workbenches', 'EA', 84.00, true),
    (v_oakmere_id, 'OAK-WBK-317', 'Integrated 6-Outlet Power Strip Mount, 48" Steel', 'Workbenches', 'EA', 72.00, true),
    (v_oakmere_id, 'OAK-WBK-318', 'Pegboard Back Panel Assembly, 60x24, Steel', 'Workbenches', 'EA', 112.00, true),
    (v_oakmere_id, 'OAK-WBK-319', 'Bench-Mount 6-Inch Heavy Cast Iron Vise', 'Workbenches', 'EA', 168.00, true),
    (v_oakmere_id, 'OAK-WBK-320', 'Anti-Fatigue Interlocking Floor Mat, 36x60', 'Workbenches', 'EA', 62.00, true)
  ON CONFLICT (company_id, part_number) DO UPDATE SET
    description = EXCLUDED.description,
    category = EXCLUDED.category,
    unit = EXCLUDED.unit,
    unit_price = EXCLUDED.unit_price,
    active = true;

  -- 4. Test Company B Parts (3 parts for RLS isolation verification)
  INSERT INTO public.parts (company_id, part_number, description, category, unit, unit_price, active)
  VALUES
    (v_company_b_id, 'TCB-VAL-01', 'Brass Gate Valve, 2-Inch Threaded', 'General', 'EA', 84.00, true),
    (v_company_b_id, 'TCB-VAL-02', 'Stainless Ball Valve, 1.5-Inch Flanged', 'General', 'EA', 129.00, true),
    (v_company_b_id, 'TCB-GSK-09', 'EPDM Flange Gasket Pack (10 ct)', 'General', 'SET', 38.50, true)
  ON CONFLICT (company_id, part_number) DO UPDATE SET
    description = EXCLUDED.description,
    category = EXCLUDED.category,
    unit = EXCLUDED.unit,
    unit_price = EXCLUDED.unit_price,
    active = true;

  -- 5. Oakmere Industrial Customers (20) & Buyers
  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Midwest Logistics Group', 'midwest logistics', 'MLG-1001', '{"name":"Midwest Logistics Group","address":"420 W Fulton Market, Suite 300","city":"Chicago","state":"IL","postal_code":"60607","country":"USA"}'::jsonb, '{"name":"Midwest Logistics Dock 4","address":"1850 Industrial Pkwy","city":"Joliet","state":"IL","postal_code":"60436","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Hannah Keller', 'h.keller@midwestlogistics.example', '(312) 555-0148'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('h.keller@midwestlogistics.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Harborline Supply Co.', 'harborline supply', 'HLS-1002', '{"name":"Harborline Supply Co.","address":"1105 Alaskan Way S","city":"Seattle","state":"WA","postal_code":"98134","country":"USA"}'::jsonb, '{"name":"Harborline Receiving Warehouse","address":"7420 E Marginal Way S","city":"Tukwila","state":"WA","postal_code":"98168","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'David Chen', 'dchen@harborlinesupply.example', '(206) 555-0192'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('dchen@harborlinesupply.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Redwood Precision Tooling', 'redwood precision tooling', 'RPT-1003', '{"name":"Redwood Precision Tooling","address":"880 Marina Blvd","city":"San Leandro","state":"CA","postal_code":"94577","country":"USA"}'::jsonb, '{"name":"Redwood Plant B","address":"892 Marina Blvd","city":"San Leandro","state":"CA","postal_code":"94577","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Carla Morales', 'cmorales@redwoodtooling.example', '(510) 555-0167'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('cmorales@redwoodtooling.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Great Lakes Fulfillment', 'great lakes fulfillment', 'GLF-1004', '{"name":"Great Lakes Fulfillment","address":"2900 Euclid Ave","city":"Cleveland","state":"OH","postal_code":"44115","country":"USA"}'::jsonb, '{"name":"Great Lakes Hub #2","address":"5510 Brookpark Rd","city":"Parma","state":"OH","postal_code":"44129","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Trevor Novak', 'tnovak@glfulfillment.example', '(216) 555-0131'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('tnovak@glfulfillment.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Keystone Packaging Systems', 'keystone packaging systems', 'KPS-1005', '{"name":"Keystone Packaging Systems","address":"640 Harrisburg Pike","city":"Lancaster","state":"PA","postal_code":"17603","country":"USA"}'::jsonb, '{"name":"Keystone Packaging Systems","address":"640 Harrisburg Pike, Bay 7","city":"Lancaster","state":"PA","postal_code":"17603","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Rachel Okafor', 'rokafor@keystonepack.example', '(717) 555-0184'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('rokafor@keystonepack.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Bluegrass Medical Depot', 'bluegrass medical depot', 'BMD-1006', '{"name":"Bluegrass Medical Depot","address":"1400 Commerce Crossings","city":"Louisville","state":"KY","postal_code":"40229","country":"USA"}'::jsonb, '{"name":"Bluegrass Distribution East","address":"1412 Commerce Crossings","city":"Louisville","state":"KY","postal_code":"40229","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Kevin Patel', 'kpatel@bluegrassmed.example', '(502) 555-0115'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('kpatel@bluegrassmed.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Northstar Aerospace Parts', 'northstar aerospace parts', 'NAP-1007', '{"name":"Northstar Aerospace Parts","address":"3100 E 78th St","city":"Bloomington","state":"MN","postal_code":"55425","country":"USA"}'::jsonb, '{"name":"Northstar Hangar 3 Receiving","address":"3120 E 78th St","city":"Bloomington","state":"MN","postal_code":"55425","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Megan Lindstrom', 'mlindstrom@northstaraero.example', '(612) 555-0123'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('mlindstrom@northstaraero.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Lone Star Fleet Services', 'lone star fleet services', 'LSF-1008', '{"name":"Lone Star Fleet Services","address":"905 Regal Row","city":"Dallas","state":"TX","postal_code":"75247","country":"USA"}'::jsonb, '{"name":"Lone Star Central Garage","address":"915 Regal Row, Gate C","city":"Dallas","state":"TX","postal_code":"75247","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Diego Ramirez', 'dramirez@lonestarfleet.example', '(214) 555-0176'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('dramirez@lonestarfleet.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Peachtree Cold Chain', 'peachtree cold chain', 'PCC-1009', '{"name":"Peachtree Cold Chain","address":"2250 Fulton Industrial Blvd","city":"Atlanta","state":"GA","postal_code":"30336","country":"USA"}'::jsonb, '{"name":"Peachtree Cold Chain Dock 9","address":"2258 Fulton Industrial Blvd","city":"Atlanta","state":"GA","postal_code":"30336","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Simone Brooks', 'sbrooks@peachtreecold.example', '(404) 555-0159'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('sbrooks@peachtreecold.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Cascade Electronics Assembly', 'cascade electronics assembly', 'CEA-1010', '{"name":"Cascade Electronics Assembly","address":"4700 NW Evergreen Pkwy","city":"Hillsboro","state":"OR","postal_code":"97124","country":"USA"}'::jsonb, '{"name":"Cascade ESD Assembly Line 2","address":"4700 NW Evergreen Pkwy","city":"Hillsboro","state":"OR","postal_code":"97124","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Jordan Sato', 'jsato@cascadeelec.example', '(503) 555-0188'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('jsato@cascadeelec.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Ironbridge Auto Components', 'ironbridge auto components', 'IAC-1011', '{"name":"Ironbridge Auto Components","address":"6000 Oakman Blvd","city":"Dearborn","state":"MI","postal_code":"48126","country":"USA"}'::jsonb, '{"name":"Ironbridge Plant 1 Receiving","address":"6014 Oakman Blvd","city":"Dearborn","state":"MI","postal_code":"48126","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Brian Kowalski', 'bkowalski@ironbridgeauto.example', '(313) 555-0102'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('bkowalski@ironbridgeauto.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Sunbelt Solar Hardware', 'sunbelt solar hardware', 'SSH-1012', '{"name":"Sunbelt Solar Hardware","address":"3420 W Buckeye Rd","city":"Phoenix","state":"AZ","postal_code":"85009","country":"USA"}'::jsonb, '{"name":"Sunbelt Staging Yard","address":"3450 W Buckeye Rd","city":"Phoenix","state":"AZ","postal_code":"85009","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Priya Nair', 'pnair@sunbeltsolar.example', '(602) 555-0141'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('pnair@sunbeltsolar.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Chesapeake Marine Outfitters', 'chesapeake marine outfitters', 'CMO-1013', '{"name":"Chesapeake Marine Outfitters","address":"1720 Broening Hwy","city":"Baltimore","state":"MD","postal_code":"21224","country":"USA"}'::jsonb, '{"name":"Chesapeake Marine Pier 6","address":"1720 Broening Hwy","city":"Baltimore","state":"MD","postal_code":"21224","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Owen Gallagher', 'ogallagher@chesapeakemarine.example', '(410) 555-0196'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('ogallagher@chesapeakemarine.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Heartland Ag Machinery', 'heartland ag machinery', 'HAM-1014', '{"name":"Heartland Ag Machinery","address":"2815 NE Broadway Ave","city":"Des Moines","state":"IA","postal_code":"50313","country":"USA"}'::jsonb, '{"name":"Heartland Parts Barn","address":"2830 NE Broadway Ave","city":"Des Moines","state":"IA","postal_code":"50313","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Lori Halvorsen', 'lhalvorsen@heartlandag.example', '(515) 555-0162'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('lhalvorsen@heartlandag.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Tri-State Pharma Packaging', 'tri state pharma packaging', 'TPP-1015', '{"name":"Tri-State Pharma Packaging","address":"410 Raritan Center Pkwy","city":"Edison","state":"NJ","postal_code":"08837","country":"USA"}'::jsonb, '{"name":"Tri-State Clean Receiving","address":"412 Raritan Center Pkwy","city":"Edison","state":"NJ","postal_code":"08837","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Nina Alvarez', 'nalvarez@tristatepharma.example', '(973) 555-0129'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('nalvarez@tristatepharma.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Prairie Wind Energy Ops', 'prairie wind energy ops', 'PWE-1016', '{"name":"Prairie Wind Energy Ops","address":"1200 S Meridian Ave","city":"Wichita","state":"KS","postal_code":"67213","country":"USA"}'::jsonb, '{"name":"Prairie Wind Maintenance Shop","address":"1210 S Meridian Ave","city":"Wichita","state":"KS","postal_code":"67213","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Caleb Foster', 'cfoster@prairiewind.example', '(316) 555-0171'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('cfoster@prairiewind.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Allegheny Print & Bindery', 'allegheny print bindery', 'APB-1017', '{"name":"Allegheny Print & Bindery","address":"780 Smallman St","city":"Pittsburgh","state":"PA","postal_code":"15222","country":"USA"}'::jsonb, '{"name":"Allegheny Loading Dock A","address":"784 Smallman St","city":"Pittsburgh","state":"PA","postal_code":"15222","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Grace Kim', 'gkim@alleghenyprint.example', '(412) 555-0137'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('gkim@alleghenyprint.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Granary Hill Markets', 'granary hill markets', 'GHM-1018', '{"name":"Granary Hill Markets","address":"5300 E 48th Ave","city":"Denver","state":"CO","postal_code":"80216","country":"USA"}'::jsonb, '{"name":"Granary Hill Backroom Dock","address":"5312 E 48th Ave","city":"Denver","state":"CO","postal_code":"80216","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Ethan Brooks', 'ebrooks@granaryhill.example', '(303) 555-0180'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('ebrooks@granaryhill.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Kettle River Grocers', 'kettle river grocers', 'KRG-1019', '{"name":"Kettle River Grocers","address":"1940 Arcade St","city":"St. Paul","state":"MN","postal_code":"55109","country":"USA"}'::jsonb, '{"name":"Kettle River Receiving Bay 2","address":"1955 Arcade St","city":"St. Paul","state":"MN","postal_code":"55109","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Marcus Thibodeaux', 'mthibodeaux@kettleriver.example', '(651) 555-0152'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('mthibodeaux@kettleriver.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_oakmere_id, 'Northfield Market', 'northfield market', 'NFM-1020', '{"name":"Northfield Market","address":"215 Division St S","city":"Northfield","state":"MN","postal_code":"55057","country":"USA"}'::jsonb, '{"name":"Northfield Market Dock 3","address":"215 Division St S","city":"Northfield","state":"MN","postal_code":"55057","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_oakmere_id, v_customer_id, 'Hannah Fitzgerald', 'hfitzgerald@northfieldmarket.example', '(507) 555-0118'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_oakmere_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('hfitzgerald@northfieldmarket.example')
  );

  -- 6. Test Company B Customers (2) & Buyers
  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_company_b_id, 'Beacon Waterworks LLC', 'beacon waterworks', 'BWW-9001', '{"name":"Beacon Waterworks LLC","address":"100 River Rd","city":"Hartford","state":"CT","postal_code":"06103","country":"USA"}'::jsonb, '{"name":"Beacon Waterworks Depot","address":"102 River Rd","city":"Hartford","state":"CT","postal_code":"06103","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_company_b_id, v_customer_id, 'Samira Haddad', 'shaddad@beaconwater.example', '(800) 555-0199'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_company_b_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('shaddad@beaconwater.example')
  );

  INSERT INTO public.customers (company_id, name, normalized_name, account_code, bill_to, ship_to)
  VALUES (v_company_b_id, 'Coastal Piping Corp', 'coastal piping', 'CPC-9002', '{"name":"Coastal Piping Corp","address":"450 Pier Ave","city":"Providence","state":"RI","postal_code":"02905","country":"USA"}'::jsonb, '{"name":"Coastal Piping Warehouse","address":"450 Pier Ave","city":"Providence","state":"RI","postal_code":"02905","country":"USA"}'::jsonb)
  ON CONFLICT (company_id, normalized_name) DO UPDATE SET
    name = EXCLUDED.name,
    account_code = EXCLUDED.account_code,
    bill_to = EXCLUDED.bill_to,
    ship_to = EXCLUDED.ship_to,
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.buyers (company_id, customer_id, name, email, phone)
  SELECT v_company_b_id, v_customer_id, 'Leo Bennett', 'lbennett@coastalpiping.example', '(800) 555-0188'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.buyers b
    WHERE b.company_id = v_company_b_id
      AND b.customer_id = v_customer_id
      AND lower(b.email) = lower('lbennett@coastalpiping.example')
  );

  -- 7. Link specific existing auth user to Oakmere Industrial (create or update profile)
  INSERT INTO public.profiles (id, company_id, full_name, email, role)
  SELECT
    u.id,
    v_oakmere_id,
    COALESCE(NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(u.email, '@', 1)),
    u.email,
    'admin'
  FROM auth.users u
  WHERE lower(u.email) = lower('rohithpoojary.offical@gmail.com')
  ON CONFLICT (id) DO UPDATE SET
    company_id = EXCLUDED.company_id,
    email = EXCLUDED.email,
    role = EXCLUDED.role;

  -- 8. Also attach any other existing auth user that has no profiles row yet to Oakmere
  INSERT INTO public.profiles (id, company_id, full_name, email, role)
  SELECT
    u.id,
    v_oakmere_id,
    COALESCE(NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(COALESCE(u.email, 'staff'), '@', 1)),
    COALESCE(u.email, u.id::text || '@unknown.local'),
    'staff'
  FROM auth.users u
  WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
  ON CONFLICT (id) DO NOTHING;
END $$;

-- Verification summary
SELECT
  c.name AS company,
  c.slug,
  (SELECT count(*) FROM public.customers cu WHERE cu.company_id = c.id) AS customers,
  (SELECT count(*) FROM public.parts p WHERE p.company_id = c.id) AS parts,
  (SELECT count(*) FROM public.profiles pr WHERE pr.company_id = c.id) AS linked_profiles
FROM public.companies c
ORDER BY c.name;

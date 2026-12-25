export interface SeedAddress {
  name: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
}

export interface SeedCustomer {
  name: string;
  account_code: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string;
  bill_to: SeedAddress;
  ship_to: SeedAddress;
}

export interface SeedPart {
  part_number: string;
  description: string;
  category: "Steel Carts" | "Shelving" | "Workbenches" | "General";
  unit: string;
  unit_price: number;
}

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(inc|llc|ltd|corp|corporation|co|company|group|industrial)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const OAKMERE_SLUG = "oakmere-industrial";
export const COMPANY_B_SLUG = "test-company-b";

export const OAKMERE_PARTS: SeedPart[] = [
  // Steel Carts (20)
  { part_number: "OAK-CRT-101", description: "2-Shelf Steel Utility Cart, 24x36, 500 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 189.00 },
  { part_number: "OAK-CRT-102", description: "3-Shelf Steel Utility Cart, 24x36, 700 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 229.00 },
  { part_number: "OAK-CRT-103", description: "Heavy-Duty Welded Service Cart, 24x48, 1200 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 269.00 },
  { part_number: "OAK-CRT-104", description: "Deep-Lip Steel Stock Cart, 18x32, 600 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 174.50 },
  { part_number: "OAK-CRT-105", description: "Stainless Top Prep Cart, 24x36, Locking Casters", category: "Steel Carts", unit: "EA", unit_price: 349.00 },
  { part_number: "OAK-CRT-106", description: "Order Picker Ladder Cart, 3-Step, 800 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 412.00 },
  { part_number: "OAK-CRT-107", description: "Flatbed Steel Platform Truck, 24x48, 2000 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 295.00 },
  { part_number: "OAK-CRT-108", description: "Flatbed Steel Platform Truck, 30x60, 2500 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 368.00 },
  { part_number: "OAK-CRT-109", description: "Enclosed Locking Maintenance Cart, 24x36, 2-Drawer", category: "Steel Carts", unit: "EA", unit_price: 589.00 },
  { part_number: "OAK-CRT-110", description: "5-Drawer Rolling Tool Cart, Red Powder Coat", category: "Steel Carts", unit: "EA", unit_price: 499.00 },
  { part_number: "OAK-CRT-111", description: "A-Frame Sheet & Panel Cart, 3000 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 624.00 },
  { part_number: "OAK-CRT-112", description: "Tilt-Handle Bar Stock Cart, 24x60, 2400 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 445.00 },
  { part_number: "OAK-CRT-113", description: "Low-Profile Drum Dolly Cart, 55-Gal Steel Ring", category: "Steel Carts", unit: "EA", unit_price: 118.00 },
  { part_number: "OAK-CRT-114", description: "Bin-Ready Parts Cart, 24x36, w/ 12 Hanging Rails", category: "Steel Carts", unit: "EA", unit_price: 315.00 },
  { part_number: "OAK-CRT-115", description: "Mobile Instrument Cart, 18x24, ESD Mat Top", category: "Steel Carts", unit: "EA", unit_price: 279.00 },
  { part_number: "OAK-CRT-116", description: "High-Capacity Mesh Cage Cart, 24x48, Hinged Gate", category: "Steel Carts", unit: "EA", unit_price: 685.00 },
  { part_number: "OAK-CRT-117", description: "Steel Folding Shelf Cart, 18x30, Compact", category: "Steel Carts", unit: "EA", unit_price: 156.00 },
  { part_number: "OAK-CRT-118", description: "Ergonomic Scissor-Lift Table Cart, 1100 lb Cap", category: "Steel Carts", unit: "EA", unit_price: 890.00 },
  { part_number: "OAK-CRT-119", description: "Dual-Handle Heavy Haul Wagon, 30x48, Pneumatic", category: "Steel Carts", unit: "EA", unit_price: 429.00 },
  { part_number: "OAK-CRT-120", description: "Replacement 5-Inch Swivel Caster Kit (Set of 4)", category: "Steel Carts", unit: "SET", unit_price: 68.00 },

  // Shelving (20)
  { part_number: "OAK-SHV-201", description: "5-Tier Rivet Steel Shelving, 36x18x72, 800 lb/Shelf", category: "Shelving", unit: "EA", unit_price: 164.00 },
  { part_number: "OAK-SHV-202", description: "5-Tier Rivet Steel Shelving, 48x24x72, 800 lb/Shelf", category: "Shelving", unit: "EA", unit_price: 218.00 },
  { part_number: "OAK-SHV-203", description: "5-Tier Rivet Steel Shelving, 48x24x84, 1000 lb/Shelf", category: "Shelving", unit: "EA", unit_price: 264.00 },
  { part_number: "OAK-SHV-204", description: "6-Tier Open Steel Clip Shelving, 36x12x84", category: "Shelving", unit: "EA", unit_price: 185.00 },
  { part_number: "OAK-SHV-205", description: "6-Tier Closed Steel Clip Shelving, 36x18x84", category: "Shelving", unit: "EA", unit_price: 242.00 },
  { part_number: "OAK-SHV-206", description: "Wide-Span Bulk Rack Starter, 60x24x84, 3-Level", category: "Shelving", unit: "EA", unit_price: 398.00 },
  { part_number: "OAK-SHV-207", description: "Wide-Span Bulk Rack Add-On, 60x24x84, 3-Level", category: "Shelving", unit: "EA", unit_price: 329.00 },
  { part_number: "OAK-SHV-208", description: "Wide-Span Bulk Rack Starter, 72x36x84, 4-Level", category: "Shelving", unit: "EA", unit_price: 545.00 },
  { part_number: "OAK-SHV-209", description: "Galvanized Wire Decking Panel, 48x24", category: "Shelving", unit: "EA", unit_price: 34.50 },
  { part_number: "OAK-SHV-210", description: "Galvanized Wire Decking Panel, 60x24", category: "Shelving", unit: "EA", unit_price: 42.00 },
  { part_number: "OAK-SHV-211", description: "Chrome Wire Metro Shelving, 48x18x72, 4-Tier", category: "Shelving", unit: "EA", unit_price: 179.00 },
  { part_number: "OAK-SHV-212", description: "Mobile Chrome Wire Rack, 48x24x76, w/ Casters", category: "Shelving", unit: "EA", unit_price: 238.00 },
  { part_number: "OAK-SHV-213", description: "Single-Sided Cantilever Bar Rack, 72\" High", category: "Shelving", unit: "EA", unit_price: 780.00 },
  { part_number: "OAK-SHV-214", description: "Wall-Mount Steel Louvered Bin Panel, 36x24", category: "Shelving", unit: "EA", unit_price: 89.00 },
  { part_number: "OAK-SHV-215", description: "Steel Bin Shelving Unit, 36x12x84, 36 Bins Included", category: "Shelving", unit: "EA", unit_price: 425.00 },
  { part_number: "OAK-SHV-216", description: "Pallet Rack Upright Frame, 42x120, Teardrop", category: "Shelving", unit: "EA", unit_price: 148.00 },
  { part_number: "OAK-SHV-217", description: "Pallet Rack Step Beam, 96\" Length, Pair", category: "Shelving", unit: "SET", unit_price: 96.00 },
  { part_number: "OAK-SHV-218", description: "Seismic Floor Anchor Bolt Kit (Pack of 8)", category: "Shelving", unit: "SET", unit_price: 24.00 },
  { part_number: "OAK-SHV-219", description: "Extra Steel Deck Shelf, 48x24, Powder-Coated", category: "Shelving", unit: "EA", unit_price: 48.00 },
  { part_number: "OAK-SHV-220", description: "Row Spacer Bracket, 12\", Galvanized (Pair)", category: "Shelving", unit: "SET", unit_price: 18.50 },

  // Workbenches (20)
  { part_number: "OAK-WBK-301", description: "Maple Top Steel Workbench, 60x30x34, Open Frame", category: "Workbenches", unit: "EA", unit_price: 465.00 },
  { part_number: "OAK-WBK-302", description: "Maple Top Steel Workbench, 72x30x34, Open Frame", category: "Workbenches", unit: "EA", unit_price: 535.00 },
  { part_number: "OAK-WBK-303", description: "Steel Top Heavy Fabrication Bench, 60x30x34, 12ga", category: "Workbenches", unit: "EA", unit_price: 590.00 },
  { part_number: "OAK-WBK-304", description: "Steel Top Heavy Fabrication Bench, 72x36x34, 12ga", category: "Workbenches", unit: "EA", unit_price: 685.00 },
  { part_number: "OAK-WBK-305", description: "Welding Table Workbench, 48x30, 3/8\" Slotted Plate", category: "Workbenches", unit: "EA", unit_price: 795.00 },
  { part_number: "OAK-WBK-306", description: "ESD Laminate Electronics Workbench, 60x30, Adj Height", category: "Workbenches", unit: "EA", unit_price: 615.00 },
  { part_number: "OAK-WBK-307", description: "ESD Laminate Electronics Workbench, 72x30, Adj Height", category: "Workbenches", unit: "EA", unit_price: 695.00 },
  { part_number: "OAK-WBK-308", description: "Packing Station Workbench, 60x30, w/ Paper Roll Rack", category: "Workbenches", unit: "EA", unit_price: 548.00 },
  { part_number: "OAK-WBK-309", description: "Rolling Steel Workbench, 48x24, Locking Casters", category: "Workbenches", unit: "EA", unit_price: 428.00 },
  { part_number: "OAK-WBK-310", description: "Double-Drawer Cabinet Workbench, 72x30, Butcher Block", category: "Workbenches", unit: "EA", unit_price: 940.00 },
  { part_number: "OAK-WBK-311", description: "Crank-Adjust Ergonomic Workbench, 60x30, Maple Top", category: "Workbenches", unit: "EA", unit_price: 875.00 },
  { part_number: "OAK-WBK-312", description: "Electric Lift Workbench, 60x30, Dual Motor", category: "Workbenches", unit: "EA", unit_price: 1290.00 },
  { part_number: "OAK-WBK-313", description: "Overhead Steel Riser Shelf, 60\" Wide, w/ LED Bar", category: "Workbenches", unit: "EA", unit_price: 245.00 },
  { part_number: "OAK-WBK-314", description: "Overhead Steel Riser Shelf, 72\" Wide, w/ LED Bar", category: "Workbenches", unit: "EA", unit_price: 278.00 },
  { part_number: "OAK-WBK-315", description: "Under-Bench Locking Drawer Module, 2-Drawer", category: "Workbenches", unit: "EA", unit_price: 195.00 },
  { part_number: "OAK-WBK-316", description: "Under-Bench Lower Steel Shelf, 60x24", category: "Workbenches", unit: "EA", unit_price: 84.00 },
  { part_number: "OAK-WBK-317", description: "Integrated 6-Outlet Power Strip Mount, 48\" Steel", category: "Workbenches", unit: "EA", unit_price: 72.00 },
  { part_number: "OAK-WBK-318", description: "Pegboard Back Panel Assembly, 60x24, Steel", category: "Workbenches", unit: "EA", unit_price: 112.00 },
  { part_number: "OAK-WBK-319", description: "Bench-Mount 6-Inch Heavy Cast Iron Vise", category: "Workbenches", unit: "EA", unit_price: 168.00 },
  { part_number: "OAK-WBK-320", description: "Anti-Fatigue Interlocking Floor Mat, 36x60", category: "Workbenches", unit: "EA", unit_price: 62.00 },
];

export const OAKMERE_CUSTOMERS: SeedCustomer[] = [
  {
    name: "Midwest Logistics Group",
    account_code: "MLG-1001",
    buyer_name: "Hannah Keller",
    buyer_email: "h.keller@midwestlogistics.example",
    buyer_phone: "(312) 555-0148",
    bill_to: { name: "Midwest Logistics Group", address: "420 W Fulton Market, Suite 300", city: "Chicago", state: "IL", postal_code: "60607", country: "USA" },
    ship_to: { name: "Midwest Logistics Dock 4", address: "1850 Industrial Pkwy", city: "Joliet", state: "IL", postal_code: "60436", country: "USA" },
  },
  {
    name: "Harborline Supply Co.",
    account_code: "HLS-1002",
    buyer_name: "David Chen",
    buyer_email: "dchen@harborlinesupply.example",
    buyer_phone: "(206) 555-0192",
    bill_to: { name: "Harborline Supply Co.", address: "1105 Alaskan Way S", city: "Seattle", state: "WA", postal_code: "98134", country: "USA" },
    ship_to: { name: "Harborline Receiving Warehouse", address: "7420 E Marginal Way S", city: "Tukwila", state: "WA", postal_code: "98168", country: "USA" },
  },
  {
    name: "Redwood Precision Tooling",
    account_code: "RPT-1003",
    buyer_name: "Carla Morales",
    buyer_email: "cmorales@redwoodtooling.example",
    buyer_phone: "(510) 555-0167",
    bill_to: { name: "Redwood Precision Tooling", address: "880 Marina Blvd", city: "San Leandro", state: "CA", postal_code: "94577", country: "USA" },
    ship_to: { name: "Redwood Plant B", address: "892 Marina Blvd", city: "San Leandro", state: "CA", postal_code: "94577", country: "USA" },
  },
  {
    name: "Great Lakes Fulfillment",
    account_code: "GLF-1004",
    buyer_name: "Trevor Novak",
    buyer_email: "tnovak@glfulfillment.example",
    buyer_phone: "(216) 555-0131",
    bill_to: { name: "Great Lakes Fulfillment", address: "2900 Euclid Ave", city: "Cleveland", state: "OH", postal_code: "44115", country: "USA" },
    ship_to: { name: "Great Lakes Hub #2", address: "5510 Brookpark Rd", city: "Parma", state: "OH", postal_code: "44129", country: "USA" },
  },
  {
    name: "Keystone Packaging Systems",
    account_code: "KPS-1005",
    buyer_name: "Rachel Okafor",
    buyer_email: "rokafor@keystonepack.example",
    buyer_phone: "(717) 555-0184",
    bill_to: { name: "Keystone Packaging Systems", address: "640 Harrisburg Pike", city: "Lancaster", state: "PA", postal_code: "17603", country: "USA" },
    ship_to: { name: "Keystone Packaging Systems", address: "640 Harrisburg Pike, Bay 7", city: "Lancaster", state: "PA", postal_code: "17603", country: "USA" },
  },
  {
    name: "Bluegrass Medical Depot",
    account_code: "BMD-1006",
    buyer_name: "Kevin Patel",
    buyer_email: "kpatel@bluegrassmed.example",
    buyer_phone: "(502) 555-0115",
    bill_to: { name: "Bluegrass Medical Depot", address: "1400 Commerce Crossings", city: "Louisville", state: "KY", postal_code: "40229", country: "USA" },
    ship_to: { name: "Bluegrass Distribution East", address: "1412 Commerce Crossings", city: "Louisville", state: "KY", postal_code: "40229", country: "USA" },
  },
  {
    name: "Northstar Aerospace Parts",
    account_code: "NAP-1007",
    buyer_name: "Megan Lindstrom",
    buyer_email: "mlindstrom@northstaraero.example",
    buyer_phone: "(612) 555-0123",
    bill_to: { name: "Northstar Aerospace Parts", address: "3100 E 78th St", city: "Bloomington", state: "MN", postal_code: "55425", country: "USA" },
    ship_to: { name: "Northstar Hangar 3 Receiving", address: "3120 E 78th St", city: "Bloomington", state: "MN", postal_code: "55425", country: "USA" },
  },
  {
    name: "Lone Star Fleet Services",
    account_code: "LSF-1008",
    buyer_name: "Diego Ramirez",
    buyer_email: "dramirez@lonestarfleet.example",
    buyer_phone: "(214) 555-0176",
    bill_to: { name: "Lone Star Fleet Services", address: "905 Regal Row", city: "Dallas", state: "TX", postal_code: "75247", country: "USA" },
    ship_to: { name: "Lone Star Central Garage", address: "915 Regal Row, Gate C", city: "Dallas", state: "TX", postal_code: "75247", country: "USA" },
  },
  {
    name: "Peachtree Cold Chain",
    account_code: "PCC-1009",
    buyer_name: "Simone Brooks",
    buyer_email: "sbrooks@peachtreecold.example",
    buyer_phone: "(404) 555-0159",
    bill_to: { name: "Peachtree Cold Chain", address: "2250 Fulton Industrial Blvd", city: "Atlanta", state: "GA", postal_code: "30336", country: "USA" },
    ship_to: { name: "Peachtree Cold Chain Dock 9", address: "2258 Fulton Industrial Blvd", city: "Atlanta", state: "GA", postal_code: "30336", country: "USA" },
  },
  {
    name: "Cascade Electronics Assembly",
    account_code: "CEA-1010",
    buyer_name: "Jordan Sato",
    buyer_email: "jsato@cascadeelec.example",
    buyer_phone: "(503) 555-0188",
    bill_to: { name: "Cascade Electronics Assembly", address: "4700 NW Evergreen Pkwy", city: "Hillsboro", state: "OR", postal_code: "97124", country: "USA" },
    ship_to: { name: "Cascade ESD Assembly Line 2", address: "4700 NW Evergreen Pkwy", city: "Hillsboro", state: "OR", postal_code: "97124", country: "USA" },
  },
  {
    name: "Ironbridge Auto Components",
    account_code: "IAC-1011",
    buyer_name: "Brian Kowalski",
    buyer_email: "bkowalski@ironbridgeauto.example",
    buyer_phone: "(313) 555-0102",
    bill_to: { name: "Ironbridge Auto Components", address: "6000 Oakman Blvd", city: "Dearborn", state: "MI", postal_code: "48126", country: "USA" },
    ship_to: { name: "Ironbridge Plant 1 Receiving", address: "6014 Oakman Blvd", city: "Dearborn", state: "MI", postal_code: "48126", country: "USA" },
  },
  {
    name: "Sunbelt Solar Hardware",
    account_code: "SSH-1012",
    buyer_name: "Priya Nair",
    buyer_email: "pnair@sunbeltsolar.example",
    buyer_phone: "(602) 555-0141",
    bill_to: { name: "Sunbelt Solar Hardware", address: "3420 W Buckeye Rd", city: "Phoenix", state: "AZ", postal_code: "85009", country: "USA" },
    ship_to: { name: "Sunbelt Staging Yard", address: "3450 W Buckeye Rd", city: "Phoenix", state: "AZ", postal_code: "85009", country: "USA" },
  },
  {
    name: "Chesapeake Marine Outfitters",
    account_code: "CMO-1013",
    buyer_name: "Owen Gallagher",
    buyer_email: "ogallagher@chesapeakemarine.example",
    buyer_phone: "(410) 555-0196",
    bill_to: { name: "Chesapeake Marine Outfitters", address: "1720 Broening Hwy", city: "Baltimore", state: "MD", postal_code: "21224", country: "USA" },
    ship_to: { name: "Chesapeake Marine Pier 6", address: "1720 Broening Hwy", city: "Baltimore", state: "MD", postal_code: "21224", country: "USA" },
  },
  {
    name: "Heartland Ag Machinery",
    account_code: "HAM-1014",
    buyer_name: "Lori Halvorsen",
    buyer_email: "lhalvorsen@heartlandag.example",
    buyer_phone: "(515) 555-0162",
    bill_to: { name: "Heartland Ag Machinery", address: "2815 NE Broadway Ave", city: "Des Moines", state: "IA", postal_code: "50313", country: "USA" },
    ship_to: { name: "Heartland Parts Barn", address: "2830 NE Broadway Ave", city: "Des Moines", state: "IA", postal_code: "50313", country: "USA" },
  },
  {
    name: "Tri-State Pharma Packaging",
    account_code: "TPP-1015",
    buyer_name: "Nina Alvarez",
    buyer_email: "nalvarez@tristatepharma.example",
    buyer_phone: "(973) 555-0129",
    bill_to: { name: "Tri-State Pharma Packaging", address: "410 Raritan Center Pkwy", city: "Edison", state: "NJ", postal_code: "08837", country: "USA" },
    ship_to: { name: "Tri-State Clean Receiving", address: "412 Raritan Center Pkwy", city: "Edison", state: "NJ", postal_code: "08837", country: "USA" },
  },
  {
    name: "Prairie Wind Energy Ops",
    account_code: "PWE-1016",
    buyer_name: "Caleb Foster",
    buyer_email: "cfoster@prairiewind.example",
    buyer_phone: "(316) 555-0171",
    bill_to: { name: "Prairie Wind Energy Ops", address: "1200 S Meridian Ave", city: "Wichita", state: "KS", postal_code: "67213", country: "USA" },
    ship_to: { name: "Prairie Wind Maintenance Shop", address: "1210 S Meridian Ave", city: "Wichita", state: "KS", postal_code: "67213", country: "USA" },
  },
  {
    name: "Allegheny Print & Bindery",
    account_code: "APB-1017",
    buyer_name: "Grace Kim",
    buyer_email: "gkim@alleghenyprint.example",
    buyer_phone: "(412) 555-0137",
    bill_to: { name: "Allegheny Print & Bindery", address: "780 Smallman St", city: "Pittsburgh", state: "PA", postal_code: "15222", country: "USA" },
    ship_to: { name: "Allegheny Loading Dock A", address: "784 Smallman St", city: "Pittsburgh", state: "PA", postal_code: "15222", country: "USA" },
  },
  {
    name: "Front Range Lab Works",
    account_code: "FRL-1018",
    buyer_name: "Ethan Brooks",
    buyer_email: "ebrooks@frontrangelab.example",
    buyer_phone: "(303) 555-0180",
    bill_to: { name: "Front Range Lab Works", address: "5300 E 48th Ave", city: "Denver", state: "CO", postal_code: "80216", country: "USA" },
    ship_to: { name: "Front Range Lab Annex", address: "5312 E 48th Ave", city: "Denver", state: "CO", postal_code: "80216", country: "USA" },
  },
  {
    name: "Bayou Oilfield Rentals",
    account_code: "BOR-1019",
    buyer_name: "Marcus Thibodeaux",
    buyer_email: "mthibodeaux@bayourentals.example",
    buyer_phone: "(337) 555-0152",
    bill_to: { name: "Bayou Oilfield Rentals", address: "1940 SE Evangeline Thruway", city: "Lafayette", state: "LA", postal_code: "70508", country: "USA" },
    ship_to: { name: "Bayou Shop Yard 2", address: "1955 SE Evangeline Thruway", city: "Lafayette", state: "LA", postal_code: "70508", country: "USA" },
  },
  {
    name: "New England Bakery Supply",
    account_code: "NEB-1020",
    buyer_name: "Hannah Fitzgerald",
    buyer_email: "hfitzgerald@nebakerysupply.example",
    buyer_phone: "(617) 555-0118",
    bill_to: { name: "New England Bakery Supply", address: "215 Widett Cir", city: "Boston", state: "MA", postal_code: "02118", country: "USA" },
    ship_to: { name: "New England Cold Dock 3", address: "215 Widett Cir", city: "Boston", state: "MA", postal_code: "02118", country: "USA" },
  },
];

export const COMPANY_B_PARTS: SeedPart[] = [
  { part_number: "TCB-VAL-01", description: "Brass Gate Valve, 2-Inch Threaded", category: "General", unit: "EA", unit_price: 84.00 },
  { part_number: "TCB-VAL-02", description: "Stainless Ball Valve, 1.5-Inch Flanged", category: "General", unit: "EA", unit_price: 129.00 },
  { part_number: "TCB-GSK-09", description: "EPDM Flange Gasket Pack (10 ct)", category: "General", unit: "SET", unit_price: 38.50 },
];

export const COMPANY_B_CUSTOMERS: SeedCustomer[] = [
  {
    name: "Beacon Waterworks LLC",
    account_code: "BWW-9001",
    buyer_name: "Samira Haddad",
    buyer_email: "shaddad@beaconwater.example",
    buyer_phone: "(800) 555-0199",
    bill_to: { name: "Beacon Waterworks LLC", address: "100 River Rd", city: "Hartford", state: "CT", postal_code: "06103", country: "USA" },
    ship_to: { name: "Beacon Waterworks Depot", address: "102 River Rd", city: "Hartford", state: "CT", postal_code: "06103", country: "USA" },
  },
  {
    name: "Coastal Piping Corp",
    account_code: "CPC-9002",
    buyer_name: "Leo Bennett",
    buyer_email: "lbennett@coastalpiping.example",
    buyer_phone: "(800) 555-0188",
    bill_to: { name: "Coastal Piping Corp", address: "450 Pier Ave", city: "Providence", state: "RI", postal_code: "02905", country: "USA" },
    ship_to: { name: "Coastal Piping Warehouse", address: "450 Pier Ave", city: "Providence", state: "RI", postal_code: "02905", country: "USA" },
  },
];

import ExcelJS from "exceljs";

function sanitizeCell(value: string | null | undefined): string {
  const s = value == null ? "" : String(value);
  // Prevent CSV/Excel formula injection
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

export interface OrderLogExportRow {
  so_number: string;
  po_number: string;
  customer_name: string;
  buyer_name: string | null;
  buyer_email: string | null;
  po_date: string | null;
  requested_ship_date: string | null;
  line_count: number;
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  status: string;
  approved_by_name: string | null;
  approved_at: string;
}

export async function buildOrderLogWorkbook(
  companyName: string,
  rows: OrderLogExportRow[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = `${companyName} PO Automation`;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Order Log", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "Sales Order #", key: "so_number", width: 16 },
    { header: "PO Number", key: "po_number", width: 18 },
    { header: "Customer", key: "customer_name", width: 28 },
    { header: "Buyer", key: "buyer_name", width: 20 },
    { header: "Buyer Email", key: "buyer_email", width: 28 },
    { header: "PO Date", key: "po_date", width: 13 },
    { header: "Req. Ship Date", key: "requested_ship_date", width: 14 },
    { header: "Lines", key: "line_count", width: 8 },
    { header: "Subtotal", key: "subtotal", width: 13, style: { numFmt: "$#,##0.00" } },
    { header: "Tax", key: "tax", width: 11, style: { numFmt: "$#,##0.00" } },
    { header: "Shipping", key: "shipping", width: 12, style: { numFmt: "$#,##0.00" } },
    { header: "Total", key: "total", width: 14, style: { numFmt: "$#,##0.00" } },
    { header: "Status", key: "status", width: 12 },
    { header: "Approved By", key: "approved_by_name", width: 22 },
    { header: "Approved At", key: "approved_at", width: 20 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" },
  };
  headerRow.alignment = { vertical: "middle" };
  headerRow.height = 24;

  for (const r of rows) {
    sheet.addRow({
      so_number: sanitizeCell(r.so_number),
      po_number: sanitizeCell(r.po_number),
      customer_name: sanitizeCell(r.customer_name),
      buyer_name: sanitizeCell(r.buyer_name),
      buyer_email: sanitizeCell(r.buyer_email),
      po_date: sanitizeCell(r.po_date),
      requested_ship_date: sanitizeCell(r.requested_ship_date),
      line_count: Number(r.line_count),
      subtotal: Number(r.subtotal),
      tax: Number(r.tax),
      shipping: Number(r.shipping),
      total: Number(r.total),
      status: sanitizeCell(r.status),
      approved_by_name: sanitizeCell(r.approved_by_name),
      approved_at: r.approved_at ? new Date(r.approved_at).toISOString().replace("T", " ").slice(0, 19) : "",
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

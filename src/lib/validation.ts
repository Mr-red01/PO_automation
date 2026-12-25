import type {
  CatalogPart,
  CRMCustomer,
  POData,
  ValidationCheck,
  ValidationResult,
} from "./types";

const TOLERANCE = 0.01;

export function normalizeCustomerName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(inc|llc|ltd|corp|corporation|co|company|group|industrial)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugifyPathSegment(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  return cleaned || "item";
}

export function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function isValidDateString(value: string): boolean {
  if (!value || !value.trim()) return false;
  const trimmed = value.trim();
  const parsed = Date.parse(trimmed);
  return !Number.isNaN(parsed);
}

export function normalizeIsoDate(value: string): string | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export function validatePOData(
  po: POData,
  parts: Pick<CatalogPart, "part_number" | "unit_price" | "description" | "unit">[],
  customers: Pick<CRMCustomer, "id" | "name" | "normalized_name">[]
): ValidationResult {
  const checks: ValidationCheck[] = [];

  // 1. Totals add up
  const lineMathIssues: string[] = [];
  let computedSubtotal = 0;
  po.lines.forEach((line, idx) => {
    const expectedLine = round2(Number(line.qty) * Number(line.unit_price));
    const statedLine = round2(Number(line.line_total));
    computedSubtotal += expectedLine;
    if (Math.abs(expectedLine - statedLine) > TOLERANCE) {
      lineMathIssues.push(
        `Line ${idx + 1} (${line.part_number || "no SKU"}): ${line.qty} × $${round2(line.unit_price).toFixed(2)} = $${expectedLine.toFixed(2)}, PO says $${statedLine.toFixed(2)}`
      );
    }
  });
  computedSubtotal = round2(computedSubtotal);
  const statedSubtotal = round2(Number(po.subtotal));
  const computedTotal = round2(statedSubtotal + Number(po.tax) + Number(po.shipping));
  const statedTotal = round2(Number(po.total));

  if (Math.abs(computedSubtotal - statedSubtotal) > TOLERANCE) {
    lineMathIssues.push(
      `Subtotal mismatch: lines sum to $${computedSubtotal.toFixed(2)}, PO subtotal is $${statedSubtotal.toFixed(2)}`
    );
  }
  if (Math.abs(computedTotal - statedTotal) > TOLERANCE) {
    lineMathIssues.push(
      `Total mismatch: $${statedSubtotal.toFixed(2)} + $${round2(po.tax).toFixed(2)} tax + $${round2(po.shipping).toFixed(2)} freight = $${computedTotal.toFixed(2)}, PO total is $${statedTotal.toFixed(2)}`
    );
  }
  if (po.lines.length === 0) {
    lineMathIssues.push("No line items extracted from the PO.");
  }

  checks.push({
    key: "totals_add_up",
    label: "Totals add up",
    status: lineMathIssues.length === 0 ? "pass" : "fail",
    summary:
      lineMathIssues.length === 0
        ? `Subtotal $${computedSubtotal.toFixed(2)} · Total $${statedTotal.toFixed(2)}`
        : `${lineMathIssues.length} math issue${lineMathIssues.length === 1 ? "" : "s"}`,
    details: lineMathIssues,
  });

  // 2. Parts exist in price list
  const partMap = new Map<string, Pick<CatalogPart, "part_number" | "unit_price" | "description" | "unit">>();
  for (const p of parts) {
    partMap.set(p.part_number.trim().toUpperCase(), p);
  }
  const missingParts: string[] = [];
  for (const line of po.lines) {
    const sku = line.part_number.trim().toUpperCase();
    if (!sku || !partMap.has(sku)) {
      missingParts.push(sku ? `Unknown SKU: ${sku}` : "Blank part number on line item");
    }
  }
  checks.push({
    key: "parts_exist",
    label: "Parts in catalog",
    status: po.lines.length === 0 ? "fail" : missingParts.length === 0 ? "pass" : "fail",
    summary:
      po.lines.length === 0
        ? "No lines to verify"
        : missingParts.length === 0
          ? `All ${po.lines.length} part${po.lines.length === 1 ? "" : "s"} found`
          : `${missingParts.length} unknown part${missingParts.length === 1 ? "" : "s"}`,
    details: missingParts,
  });

  // 3. Prices match catalog
  const priceMismatches: string[] = [];
  let comparableCount = 0;
  for (const line of po.lines) {
    const sku = line.part_number.trim().toUpperCase();
    const catalog = partMap.get(sku);
    if (!catalog) continue;
    comparableCount++;
    const diff = round2(Number(line.unit_price) - Number(catalog.unit_price));
    if (Math.abs(diff) > TOLERANCE) {
      priceMismatches.push(
        `${sku}: PO $${round2(line.unit_price).toFixed(2)} vs catalog $${round2(catalog.unit_price).toFixed(2)} (${diff > 0 ? "+" : ""}$${diff.toFixed(2)})`
      );
    }
  }
  checks.push({
    key: "prices_match",
    label: "Prices match",
    status:
      comparableCount === 0
        ? "warn"
        : priceMismatches.length === 0
          ? "pass"
          : "warn",
    summary:
      comparableCount === 0
        ? "No catalog SKUs to compare"
        : priceMismatches.length === 0
          ? `${comparableCount}/${comparableCount} match price list`
          : `${priceMismatches.length} price variance${priceMismatches.length === 1 ? "" : "s"}`,
    details: priceMismatches,
  });

  // 4. Customer known or new
  const normalizedInput = normalizeCustomerName(po.customer_name || po.bill_to.name || "");
  const matchedCustomer = normalizedInput
    ? customers.find(
        (c) =>
          c.normalized_name === normalizedInput ||
          c.name.trim().toLowerCase() === po.customer_name.trim().toLowerCase()
      ) ?? null
    : null;

  checks.push({
    key: "customer_status",
    label: matchedCustomer ? "Customer known" : "New customer",
    status: !po.customer_name.trim() ? "fail" : matchedCustomer ? "pass" : "warn",
    summary: !po.customer_name.trim()
      ? "Customer name missing"
      : matchedCustomer
        ? `Matched CRM: ${matchedCustomer.name}`
        : `"${po.customer_name}" will be created in CRM`,
  });

  // 5. Requested ship date present
  const hasShipDate = isValidDateString(po.requested_ship_date);
  checks.push({
    key: "ship_date_present",
    label: "Ship date",
    status: hasShipDate ? "pass" : "warn",
    summary: hasShipDate ? po.requested_ship_date : "Missing requested ship date",
  });

  return {
    checks,
    all_passed: checks.every((c) => c.status === "pass"),
    matched_customer_id: matchedCustomer?.id ?? null,
    matched_customer_name: matchedCustomer?.name ?? null,
    checked_at: new Date().toISOString(),
  };
}

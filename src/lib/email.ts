import { Resend } from "resend";
import type { POData } from "./types";
import { formatCurrency } from "./pricing";

function escapeHtml(input: string): string {
  return String(input)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface SendConfirmationResult {
  messageId: string;
  sentTo: string;
  intendedRecipient: string;
}

/**
 * DEMO MODE ENFORCED:
 * Always sends confirmation emails to process.env.TEST_INBOX,
 * NEVER to the buyer email address extracted from the PO.
 */
export async function sendPOConfirmationEmail(params: {
  po: POData;
  soNumber: string;
  approvedByName: string;
}): Promise<SendConfirmationResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const testInbox = process.env.TEST_INBOX?.trim();
  const from = (process.env.EMAIL_FROM || "Oakmere Orders <onboarding@resend.dev>").trim();

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured on the server.");
  }
  if (!testInbox) {
    throw new Error(
      "TEST_INBOX is not configured. Refusing to send email in Demo Mode without a test inbox."
    );
  }

  const { po, soNumber, approvedByName } = params;
  const intendedRecipient = po.buyer.email || "(no buyer email on PO)";

  const lineRowsHtml = po.lines
    .map(
      (line) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #243041;font-family:monospace;color:#34d399;">${escapeHtml(line.part_number)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #243041;color:#e5e7eb;">${escapeHtml(line.description)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #243041;text-align:right;color:#e5e7eb;">${escapeHtml(String(line.qty))} ${escapeHtml(line.unit)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #243041;text-align:right;color:#e5e7eb;">${escapeHtml(formatCurrency(line.unit_price))}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #243041;text-align:right;font-weight:600;color:#ffffff;">${escapeHtml(formatCurrency(line.line_total))}</td>
      </tr>`
    )
    .join("");

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0a0e14;color:#e5e7eb;padding:24px;">
    <div style="max-width:640px;margin:0 auto;background:#111822;border:1px solid #1e2a3a;border-radius:12px;overflow:hidden;">
      <div style="padding:20px 24px;border-bottom:1px solid #1e2a3a;background:#0e141c;">
        <div style="font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#34d399;font-weight:700;">Oakmere Industrial · Demo Data</div>
        <h1 style="margin:6px 0 0;font-size:20px;color:#ffffff;">Order Confirmation — ${escapeHtml(soNumber)}</h1>
        <p style="margin:6px 0 0;font-size:13px;color:#94a3b8;">PO #${escapeHtml(po.po_number)} received from ${escapeHtml(po.customer_name)}</p>
      </div>
      <div style="margin:16px 24px;padding:10px 14px;border-radius:8px;background:#16241f;border:1px solid #235342;color:#86efac;font-size:12px;">
        <strong>Demo mode active:</strong> This confirmation was routed to <code>${escapeHtml(testInbox)}</code> instead of the PO buyer email (<code>${escapeHtml(intendedRecipient)}</code>).
      </div>
      <div style="padding:0 24px 20px;">
        <p style="font-size:13px;color:#cbd5e1;">Hi ${escapeHtml(po.buyer.name || "Customer")},</p>
        <p style="font-size:13px;color:#cbd5e1;line-height:1.5;">
          Thank you for your purchase order. Our team has reviewed and entered it into Oakmere Industrial's ERP as Sales Order
          <strong>${escapeHtml(soNumber)}</strong>.
        </p>
        <p style="font-size:12px;color:#94a3b8;margin-top:12px;">
          Requested ship date: <strong style="color:#ffffff;">${escapeHtml(po.requested_ship_date || "TBD")}</strong> · Approved by: <strong style="color:#ffffff;">${escapeHtml(approvedByName)}</strong>
        </p>
        <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:12px;">
          <thead>
            <tr style="background:#0e141c;color:#94a3b8;text-transform:uppercase;font-size:10px;letter-spacing:0.06em;">
              <th style="padding:8px 10px;text-align:left;">Part #</th>
              <th style="padding:8px 10px;text-align:left;">Description</th>
              <th style="padding:8px 10px;text-align:right;">Qty</th>
              <th style="padding:8px 10px;text-align:right;">Unit</th>
              <th style="padding:8px 10px;text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>${lineRowsHtml}</tbody>
        </table>
        <div style="margin-top:16px;text-align:right;font-size:13px;color:#cbd5e1;">
          <div>Subtotal: ${escapeHtml(formatCurrency(po.subtotal))}</div>
          <div>Tax: ${escapeHtml(formatCurrency(po.tax))}</div>
          <div>Shipping: ${escapeHtml(formatCurrency(po.shipping))}</div>
          <div style="margin-top:6px;font-size:16px;font-weight:700;color:#34d399;">Total: ${escapeHtml(formatCurrency(po.total))}</div>
        </div>
      </div>
      <div style="padding:14px 24px;border-top:1px solid #1e2a3a;font-size:11px;color:#64748b;background:#0e141c;">
        Oakmere Industrial Order Desk · Fictional Demo Manufacturer · Automated PO Pipeline
      </div>
    </div>
  </div>`;

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from,
    to: [testInbox], // HARDCODED DEMO MODE: never po.buyer.email
    subject: `[DEMO] Order Confirmation ${soNumber} — PO #${po.po_number || "N/A"} (${po.customer_name || "Customer"})`,
    html,
  });

  if (error || !data?.id) {
    throw new Error(error?.message || "Resend failed to return a message ID.");
  }

  return {
    messageId: data.id,
    sentTo: testInbox,
    intendedRecipient,
  };
}

// Published standard per-1M token USD rates for common Gemini models.
// If a model is not listed here or token counts are missing, we return null and display "n/a".
const MODEL_PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  "gemini-2.5-flash": { input: 0.15, output: 0.6 },
  "gemini-2.5-flash-preview": { input: 0.15, output: 0.6 },
  "gemini-2.5-pro": { input: 1.25, output: 10.0 },
  "gemini-2.0-flash": { input: 0.1, output: 0.4 },
  "gemini-2.0-flash-lite": { input: 0.075, output: 0.3 },
  "gemini-1.5-flash": { input: 0.075, output: 0.3 },
  "gemini-1.5-pro": { input: 1.25, output: 5.0 },
};

export function calculateGeminiCostUsd(
  model: string | null | undefined,
  promptTokens: number | null | undefined,
  candidateTokens: number | null | undefined
): number | null {
  if (!model || promptTokens == null || candidateTokens == null) return null;
  if (!Number.isFinite(promptTokens) || !Number.isFinite(candidateTokens)) return null;

  const normalized = model.replace(/^models\//, "").toLowerCase();
  let rates = MODEL_PRICING_PER_1M[normalized];
  if (!rates) {
    // Prefix match for dated snapshots (e.g. gemini-2.5-flash-001)
    const match = Object.keys(MODEL_PRICING_PER_1M).find((k) => normalized.startsWith(k));
    if (!match) return null;
    rates = MODEL_PRICING_PER_1M[match];
  }

  const cost =
    (promptTokens / 1_000_000) * rates.input +
    (candidateTokens / 1_000_000) * rates.output;
  return Number(cost.toFixed(6));
}

export function formatCostUsd(cost: number | null | undefined): string {
  if (cost == null || !Number.isFinite(Number(cost))) return "n/a";
  const num = Number(cost);
  if (num < 0.01) return `$${num.toFixed(5)}`;
  return `$${num.toFixed(4)}`;
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.round(totalSec % 60);
  return `${mins}m ${secs}s`;
}

export function formatCurrency(n: number | null | undefined): string {
  const val = Number(n ?? 0);
  return val.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

import { getSqliteDb } from "../db/sqlite";

export function getUsdToInrRate(): { rate: number; source: string; fetchedAt: string } {
  const db = getSqliteDb();
  const row = db
    .prepare(`SELECT rate, source, fetched_at FROM exchange_rates WHERE base_currency = 'USD' AND quote_currency = 'INR'`)
    .get();
  if (row) {
    return {
      rate: Number(row.rate),
      source: String(row.source),
      fetchedAt: String(row.fetched_at),
    };
  }
  return {
    rate: Number(process.env.DEFAULT_USD_TO_INR_RATE || 84.5),
    source: "env_default",
    fetchedAt: new Date().toISOString(),
  };
}

export async function refreshExchangeRate(): Promise<{ ok: boolean; rate: number; source: string }> {
  const apiUrl = process.env.EXCHANGE_RATE_API_URL || "https://open.er-api.com/v6/latest/USD";
  try {
    const res = await fetch(apiUrl, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { rates?: { INR?: number } };
    const inr = Number(data?.rates?.INR);
    if (!Number.isFinite(inr) || inr <= 0) throw new Error("Invalid INR rate in response");
    const db = getSqliteDb();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO exchange_rates (id, base_currency, quote_currency, rate, source, fetched_at)
       VALUES ('rate-usd-inr', 'USD', 'INR', ?, ?, ?)
       ON CONFLICT(base_currency, quote_currency) DO UPDATE SET rate = excluded.rate, source = excluded.source, fetched_at = excluded.fetched_at`
    ).run(inr, apiUrl, now);
    return { ok: true, rate: inr, source: apiUrl };
  } catch {
    const fallback = getUsdToInrRate();
    return { ok: false, rate: fallback.rate, source: fallback.source };
  }
}

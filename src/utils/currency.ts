import { Currency, USD_TO_INR_RATE } from "../types/studio";

export interface FxRateInfo {
  rate: number;
  updatedAt: string;
  source: "live" | "cached" | "fallback";
  provider: string;
}

const FX_STORAGE_KEY = "afas_fx_usd_inr_v1";

let activeRate: number = (() => {
  if (typeof window === "undefined") return USD_TO_INR_RATE;
  try {
    const raw = window.localStorage.getItem(FX_STORAGE_KEY);
    if (!raw) return USD_TO_INR_RATE;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.rate === "number" && parsed.rate > 40 && parsed.rate < 200) {
      return parsed.rate;
    }
  } catch {
    // ignore storage errors
  }
  return USD_TO_INR_RATE;
})();

export function getActiveUsdToInrRate(): number {
  return activeRate;
}

export function setActiveUsdToInrRate(info: FxRateInfo): void {
  if (typeof info.rate === "number" && info.rate > 40 && info.rate < 200) {
    activeRate = info.rate;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(info));
      } catch {
        // ignore quota errors
      }
    }
  }
}

export function getCachedFxRateInfo(): FxRateInfo {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(FX_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.rate === "number" && parsed.rate > 40 && parsed.rate < 200) {
          activeRate = parsed.rate;
          return {
            rate: parsed.rate,
            updatedAt: String(parsed.updatedAt || ""),
            source: "cached",
            provider: String(parsed.provider || "Saved"),
          };
        }
      }
    } catch {
      // ignore
    }
  }
  return {
    rate: USD_TO_INR_RATE,
    updatedAt: "2026-12-24",
    source: "fallback",
    provider: "Reference",
  };
}

/**
 * Fetches live USD -> INR rate from keyless CORS-enabled FX APIs.
 * Falls back cleanly to open.er-api.com -> api.frankfurter.app.
 */
export async function fetchLiveUsdToInrRate(): Promise<FxRateInfo> {
  const endpoints: Array<{ url: string; name: string }> = [
    { url: "https://open.er-api.com/v6/latest/USD", name: "open.er-api.com" },
    { url: "https://api.frankfurter.app/latest?from=USD&to=INR", name: "frankfurter.app" },
  ];

  let lastErr = "Unable to reach exchange rate APIs.";
  for (const ep of endpoints) {
    try {
      const res = await fetch(ep.url);
      if (!res.ok) {
        lastErr = `${ep.name} returned HTTP ${res.status}`;
        continue;
      }
      const data = await res.json();
      const rate = Number(data?.rates?.INR);
      if (Number.isFinite(rate) && rate > 40 && rate < 200) {
        const info: FxRateInfo = {
          rate: Number(rate.toFixed(2)),
          updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          source: "live",
          provider: ep.name,
        };
        setActiveUsdToInrRate(info);
        return info;
      }
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(lastErr);
}

export function convertUsdToInr(usd: number): number {
  return usd * activeRate;
}

export function formatMoney(
  amountUsd: number,
  currency: Currency,
  decimals = 2
): string {
  if (currency === "INR") {
    const inr = convertUsdToInr(amountUsd);
    return `₹${inr.toLocaleString("en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}`;
  }
  return `$${amountUsd.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatRateLabel(
  costPerUnitUsd: number,
  unitLabel: string,
  currency: Currency
): string {
  if (costPerUnitUsd <= 0) {
    return currency === "INR" ? "₹0 (Free)" : "$0.00 (Free)";
  }
  const decimals = costPerUnitUsd < 0.01 ? 4 : costPerUnitUsd < 0.1 ? 3 : 2;
  return `${formatMoney(costPerUnitUsd, currency, decimals)} / ${unitLabel}`;
}

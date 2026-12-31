import { BillingModel } from "../../types/studio";
import { ApiCategory, ApiProviderConfig, ApiTier, AuthHeaderType, ModelCatalogItem } from "../../types/studio";
import { defaultUnitForCategory, detectModelCategory, parseUnknownModelsPayload } from "../../utils/llm";
import { CATEGORY_USAGE_MAP } from "../../utils/modelCatalog";
import { CATEGORY_OPTIONS, ParsedImportProvider, slugify, tierToGroup } from "./customApiPresets";

export function parseManifestObject(parsed: unknown, fallbackKey: string, manifestUrl = ""): ParsedImportProvider[] {
    const stamp = Date.now().toString(36);
    const out: ParsedImportProvider[] = [];
    const obj = parsed as Record<string, unknown>;

    // Format A: Multi-service hub manifest `{ hubName, services: [...] }`
    if (obj && typeof obj === "object" && Array.isArray(obj.services)) {
      const hubName = String(obj.hubName || obj.name || "Imported API Hub");
      const defaultPlan = String(obj.pricingPlan || obj.pricingPlanName || "Free Tier ($0)");
      const defaultAuth = (String(obj.authHeaderType || "bearer") as AuthHeaderType) || "bearer";

      obj.services.forEach((svcRaw, idx) => {
        if (!svcRaw || typeof svcRaw !== "object") return;
        const svc = svcRaw as Record<string, unknown>;
        const catRaw = String(svc.category || "llm").toLowerCase();
        const cat: ApiCategory = CATEGORY_OPTIONS.some((c) => c.id === catRaw)
          ? (catRaw as ApiCategory)
          : detectModelCategory({
  id: String(svc.name || ""), type: catRaw });
        const svcTier: ApiTier =
          svc.tier === "free_local" || svc.tier === "third_party_infra" || svc.tier === "optional_paid"
            ? svc.tier
            : Number(svc.costPerUnitUsd ?? 0) === 0
            ? "free_local"
            : "third_party_infra";
        const modelsRaw = Array.isArray(svc.models) ? svc.models : [];
        const customModels: ModelCatalogItem[] = modelsRaw
          .map((m): ModelCatalogItem => {
            if (typeof m === "string") {
              return {
                id: m,
                label: m,
                costPerUnitUsd: Number(svc.costPerUnitUsd ?? 0),
                unitLabel: String(svc.unitLabel || defaultUnitForCategory(cat)),
                tier: "balanced",
              };
            }
            const mm = m as Record<string, unknown>;
            const rawTier = mm.tier;
            const resolvedTier: ModelCatalogItem["tier"] =
              rawTier === "budget" || rawTier === "balanced" || rawTier === "flagship"
                ? rawTier
                : "balanced";
            return {
              id: String(mm.id || mm.name || ""),
              label: String(mm.label || mm.name || mm.id || ""),
              costPerUnitUsd: Number(mm.costPerUnitUsd ?? mm.price ?? svc.costPerUnitUsd ?? 0),
              unitLabel: String(mm.unitLabel || svc.unitLabel || defaultUnitForCategory(cat)),
              tier: resolvedTier,
              details: typeof mm.details === "string" ? mm.details : undefined,
            };
          })
          .filter((m) => m.id);

        const svcName = String(svc.name || `${hubName} — ${cat.toUpperCase()}`);
        const first = customModels[0];
        out.push({
          selected: true,
          config: {
            id: `custom_${slugify(svcName)}_${idx}_${stamp}`,
            name: svcName,
            providerGroup: tierToGroup(svcTier),
            category: cat,
            tier: svcTier,
            billingModel:
              (svc.billingModel as BillingModel) ||
              (cat === "llm" ? "per_1k_tokens" : cat === "voice" || cat === "dubbing" ? "per_minute" : "per_request"),
            enabled: true,
            endpoint: String(svc.endpoint || obj.baseUrl || "http://localhost:3001/v1"),
            model: first ? first.id : String(svc.model || ""),
            loadedModels: customModels.map((m) => m.id),
            usedInTabs: CATEGORY_USAGE_MAP[cat] || [],
            apiKey: String(svc.apiKey || fallbackKey || ""),
            costPerUnitUsd: first ? first.costPerUnitUsd : Number(svc.costPerUnitUsd ?? 0),
            cloudEquivalentCostPerUnitUsd: 0,
            unitLabel: first ? first.unitLabel : String(svc.unitLabel || defaultUnitForCategory(cat)),
            notes: String(svc.notes || `Imported from ${hubName}`),
            isCustom: true,
            hubGroupName: hubName,
            pricingPlanName: String(svc.pricingPlanName || defaultPlan),
            authHeaderType: (svc.authHeaderType as AuthHeaderType) || defaultAuth,
            modelsEndpoint: String(svc.modelsEndpoint || "/models"),
            customModels,
          },
        });
      });
      return out;
    }

    // Format B: OpenAI / OpenRouter `/models` JSON dump → auto-split by category!
    const models = parseUnknownModelsPayload(parsed);
    if (models.length > 0) {
      const grouped = new Map<ApiCategory, ModelCatalogItem[]>();
      for (const m of models) {
        const cat = m.category || "llm";
        const arr = grouped.get(cat) || [];
        arr.push({
          id: m.id,
          label: m.label,
          costPerUnitUsd: m.costPerUnitUsd ?? 0,
          unitLabel: m.unitLabel || defaultUnitForCategory(cat),
          tier: m.tier || "balanced",
          details: m.details,
        });
        grouped.set(cat, arr);
      }
      grouped.forEach((items, cat) => {
        const first = items[0];
        const isFree = items.every((i) => i.costPerUnitUsd === 0);
        out.push({
          selected: true,
          config: {
            id: `custom_import_${cat}_${stamp}`,
            name: `Imported API (${cat.toUpperCase()})`,
            providerGroup: isFree ? "Self-Hosted / Local" : "3rd-Party Gateway / Infra",
            category: cat,
            tier: isFree ? "free_local" : "third_party_infra",
            billingModel: cat === "llm" ? "per_1k_tokens" : cat === "voice" ? "per_minute" : "per_request",
            enabled: true,
            endpoint: manifestUrl.trim() ? manifestUrl.trim().replace(/\/models.*$/, "") : "https://api.example.com/v1",
            model: first.id,
            loadedModels: items.map((i) => i.id),
            usedInTabs: CATEGORY_USAGE_MAP[cat] || [],
            apiKey: fallbackKey,
            costPerUnitUsd: first.costPerUnitUsd,
            cloudEquivalentCostPerUnitUsd: 0,
            unitLabel: first.unitLabel,
            notes: `Auto-imported ${items.length} ${cat} model(s) from JSON payload.`,
            isCustom: true,
            hubGroupName: "Imported JSON Hub",
            pricingPlanName: isFree ? "Free Tier ($0)" : "Custom Imported Pricing",
            authHeaderType: "bearer",
            modelsEndpoint: "/models",
            customModels: items,
          },
        });
      });
    }

    return out;
}

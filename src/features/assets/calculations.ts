import type { FixedAsset } from "@/lib/api-v1";

export function monthlyDepreciation(asset: Pick<FixedAsset, "acquisition_cost" | "residual_value" | "useful_life_months">) {
  return Math.max(0, Number(asset.acquisition_cost) - Number(asset.residual_value)) /
    Math.max(1, Number(asset.useful_life_months));
}

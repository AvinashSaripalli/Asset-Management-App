/**
 * Calculates depreciated Net Book Value using either Straight-Line Method (SLM)
 * or Written-Down Value (WDV) based on the asset's category policy.
 */
export function computeBookValue(asset) {
  const cost = Number(asset.purchasePrice || 0);
  if (!cost || !asset.purchaseDate || !asset.category) {
    return Number(asset.currentValue ?? cost);
  }
  const years = Math.max(0, (Date.now() - new Date(asset.purchaseDate).getTime()) / (365.25 * 86400000));
  const life = Math.max(1, Number(asset.category.usefulLifeYears || 3));
  const salvagePct = Number(asset.category.salvagePercent ?? 5) / 100;
  const salvage = cost * salvagePct;

  if (asset.category.depreciationMethod === 'WDV') {
    const rate = 1 - Math.pow(Math.max(0.01, salvagePct), 1 / life);
    return Math.round(Math.max(salvage, cost * Math.pow(1 - rate, years)));
  }

  const annualDep = (cost - salvage) / life;
  return Math.round(Math.max(salvage, cost - annualDep * years));
}

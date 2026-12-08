/**
 * Calculates depreciated Net Book Value using either Straight-Line Method (SLM)
 * or Written-Down Value (WDV) based on the asset's category policy.
 * Returns a number rounded to two decimal places.
 */
function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeBookValue(asset) {
  const cost = Number(asset.purchasePrice || 0);
  if (!cost || !asset.purchaseDate || !asset.category) {
    return round2(Number(asset.currentValue ?? cost));
  }
  const years = Math.max(0, (Date.now() - new Date(asset.purchaseDate).getTime()) / (365.25 * 86400000));
  const life = Math.max(1, Number(asset.category.usefulLifeYears || 3));
  const salvagePct = Number(asset.category.salvagePercent ?? 5) / 100;
  const salvage = cost * salvagePct;

  if (asset.category.depreciationMethod === 'WDV') {
    const rate = 1 - Math.pow(Math.max(0.01, salvagePct), 1 / life);
    return round2(Math.max(salvage, cost * Math.pow(1 - rate, years)));
  }

  const annualDep = (cost - salvage) / life;
  return round2(Math.max(salvage, cost - annualDep * years));
}

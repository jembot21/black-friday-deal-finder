import { inflatedCount } from './verdict.js';
export function summarize(deals) {
  return { totalSaved: deals.reduce((n, d) => n + Math.round(d.dollarsSaved * 100), 0) / 100, dealCount: deals.length,
    averageDiscount: deals.reduce((n, d) => n + d.discountPct, 0) / (deals.length || 1),
    retailerCount: new Set(deals.map(d => d.store)).size,
    inflatedCount: inflatedCount(deals) };
}

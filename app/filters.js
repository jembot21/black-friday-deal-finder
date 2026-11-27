export function filterDeals(deals, { query = '', category = 'All', store = 'All', minDiscount = 0, watchlistOnly = false, watchlistIds = new Set() } = {}) {
  const q = query.trim().toLowerCase();
  return deals.filter(d => (!q || `${d.product} ${d.store}`.toLowerCase().includes(q)) &&
    (category === 'All' || d.category === category) && (store === 'All' || d.store === store) &&
    d.discountPct >= Number(minDiscount) && (!watchlistOnly || watchlistIds.has(d.id)));
}

const labels = ['90d Ago (Aug 2026)', '60d Ago (Sep 2026)', '30d Ago (Oct 2026)', '7d Ago (Nov 2026)', 'Now (27 Nov 2026)'];
export function priceHistory(deal) {
  const start = Number(deal.usualPrice), end = Number(deal.salePrice);
  const factors = [1, 0.96, 0.91, 0.82, 0];
  return labels.map((label, i) => ({ label, price: i === 4 ? end : Math.round((end + (start - end) * factors[i]) * 100) / 100 }));
}
export function renderSparkline(deal, className = 'sparkline-svg', { width = 100, height = 32 } = {}) {
  const points = priceHistory(deal).map(p => p.price);
  const min = Math.min(...points), max = Math.max(...points), range = max - min || 1;
  const y = p => height - 4 - ((p - min) / range) * (height - 8);
  const coords = points.map((p, i) => `${3 + i * (width - 6) / 4},${y(p)}`).join(' ');
  return `<svg class="${className}" width="${width}" height="${height}" style="display:block;width:100%;max-width:${width}px;height:${height}px" viewBox="0 0 ${width} ${height}" role="img" aria-label="Price history from $${min.toFixed(2)} to $${deal.salePrice.toFixed(2)}"><polyline points="${coords}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${width - 3}" cy="${y(points[4])}" r="2.5" fill="currentColor"/></svg>`;
}

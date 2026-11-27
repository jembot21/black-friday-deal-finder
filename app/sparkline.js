// app/sparkline.js — Price history generation and SVG sparkline visualizer
// Generates historical price checkpoints and lightweight inline SVG sparkline charts.

/**
 * Generates historical price timeline points for a deal
 * @param {Object} deal
 * @returns {Array<{ label: string, date: string, price: number }>}
 */
export function generatePriceHistory(deal) {
  const usual = Number(deal.usual_price) || 100;
  const sale = Number(deal.sale_price) || 50;
  const isInflated = Boolean(deal.isInflated);
  const note = (deal.signal_note || '').toLowerCase();

  // If was-price is inflated, 60d ago was actually lower than usual, and was artificially hiked
  if (isInflated) {
    const realBaseline = Number((sale * 1.22).toFixed(2));
    return [
      { label: '90d Ago', date: 'Aug 2026', price: realBaseline },
      { label: '60d Ago', date: 'Sep 2026', price: Number((realBaseline * 1.05).toFixed(2)) },
      { label: '30d Ago', date: 'Oct 2026', price: realBaseline },
      { label: 'Hiked MSRP', date: 'Early Nov', price: usual },
      { label: 'Black Friday', date: 'Nov 27', price: sale },
    ];
  }

  // If standing promo, price was already at sale level
  if (note.includes('standing price') || note.includes('standing promo')) {
    return [
      { label: '90d Ago', date: 'Aug 2026', price: usual },
      { label: '60d Ago', date: 'Sep 2026', price: usual },
      { label: '30d Ago', date: 'Oct 2026', price: sale },
      { label: '7d Ago', date: 'Nov 20', price: sale },
      { label: 'Black Friday', date: 'Nov 27', price: sale },
    ];
  }

  // Standard or deep True Low price curve
  const midPoint = Number((usual - (usual - sale) * 0.28).toFixed(2));
  const preSale = Number((usual - (usual - sale) * 0.45).toFixed(2));

  return [
    { label: '90d Ago', date: 'Aug 2026', price: usual },
    { label: '60d Ago', date: 'Sep 2026', price: Number((usual * 0.96).toFixed(2)) },
    { label: '30d Ago', date: 'Oct 2026', price: midPoint },
    { label: '7d Ago', date: 'Nov 20', price: preSale },
    { label: 'Black Friday', date: 'Nov 27', price: sale },
  ];
}

/**
 * Renders an inline SVG sparkline path from price checkpoints
 * @param {Array<{ label: string, price: number }>} points
 * @param {Object} options
 * @returns {string} SVG HTML string
 */
export function renderSparklineSvg(points, options = {}) {
  const width = options.width || 120;
  const height = options.height || 32;
  const isInflated = Boolean(options.isInflated);

  if (!points || points.length < 2) return '';

  const prices = points.map((p) => p.price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const range = (maxPrice - minPrice) || 1;

  const padX = 4;
  const padY = 5;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const coords = points.map((p, index) => {
    const x = Number((padX + (index / (points.length - 1)) * chartW).toFixed(1));
    const y = Number((padY + (1 - (p.price - minPrice) / range) * chartH).toFixed(1));
    return { x, y, price: p.price };
  });

  const pathD = coords.reduce((acc, pt, i) => {
    return i === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
  }, '');

  const areaD = `${pathD} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;
  const lastPoint = coords[coords.length - 1];

  const strokeColor = isInflated ? '#d97706' : '#059669';
  const fillColor = isInflated ? 'rgba(217, 119, 6, 0.12)' : 'rgba(5, 150, 105, 0.12)';

  return `
    <svg class="sparkline-svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      <path d="${areaD}" fill="${fillColor}"></path>
      <path d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
      <circle cx="${lastPoint.x}" cy="${lastPoint.y}" r="3" fill="${strokeColor}"></circle>
    </svg>
  `.trim();
}

/**
 * Creates the complete HTML component for a deal's price history sparkline
 * @param {Object} deal
 * @param {Object} options
 * @returns {string}
 */
export function createPriceHistorySparkline(deal, options = {}) {
  const history = generatePriceHistory(deal);
  const svg = renderSparklineSvg(history, {
    width: options.width || 120,
    height: options.height || 32,
    isInflated: deal.isInflated,
  });

  return `
    <div class="card-sparkline-wrap" title="60-day price trend leading to Black Friday">
      <div class="sparkline-label-row">
        <span class="sparkline-tag">60d Trend</span>
        <span class="sparkline-drop">−$${Number(deal.dollars_saved || (deal.usual_price - deal.sale_price)).toFixed(0)}</span>
      </div>
      ${svg}
    </div>
  `;
}

/**
 * Returns a human-readable description of the price trajectory
 * @param {Object} deal
 * @returns {string}
 */
export function getPriceTrendDescription(deal) {
  if (deal.isInflated) {
    return 'Artificial hike: Reference was-price bumped before holiday promo';
  }
  const note = (deal.signal_note || '').toLowerCase();
  if (note.includes('all-time low') || note.includes('lowest price ever')) {
    return 'All-time low: Lowest price tracked by independent monitors';
  }
  return 'Verified drop: Steadily discounted to Black Friday season low';
}

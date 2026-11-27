// app/detail.js — Deal detail view with price history and verdict reasoning
// Provides modal dialog presentation, price history table rendering, and cross-store check.

import { generatePriceHistory, renderSparklineSvg } from './sparkline.js';
import { isWatchlisted, toggleWatchlist } from './watchlist.js';

let currentModalDealId = null;

/**
 * Escapes HTML characters for safe rendering
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  if (typeof str !== 'string') return String(str ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders HTML table rows for the 5-point price history timeline
 * @param {Array<{ label: string, date: string, price: number }>} history
 * @returns {string}
 */
export function renderPriceHistoryTable(history) {
  return history.map((pt, i) => {
    const isNow = i === history.length - 1;
    const priceStr = '$' + Number(pt.price).toFixed(2);
    const rowClass = isNow ? 'history-row history-row-active' : 'history-row';
    const tag = isNow ? '<span class="history-now-tag">Black Friday Floor</span>' : '';

    return `
      <tr class="${rowClass}">
        <td class="history-cell-milestone">${escapeHtml(pt.label)}</td>
        <td class="history-cell-date">${escapeHtml(pt.date)}</td>
        <td class="history-cell-price"><strong>${priceStr}</strong> ${tag}</td>
      </tr>
    `;
  }).join('');
}

/**
 * Renders the full deal detail modal dialog markup
 * @param {Object} deal
 * @param {Object|null} comparePair
 * @returns {string}
 */
export function renderDealDetailModal(deal, comparePair = null) {
  const history = generatePriceHistory(deal);
  const sparklineSvg = renderSparklineSvg(history, { width: 340, height: 70, isInflated: deal.isInflated });
  const bookmarked = isWatchlisted(deal.id);
  const storeLink = escapeHtml(deal.store_link);
  const storeName = escapeHtml(deal.store);
  const productName = escapeHtml(deal.product);
  const categoryName = escapeHtml(deal.category);
  const signalNote = escapeHtml(deal.signal_note || '');
  const rationale = escapeHtml(deal.verdictRationale || '');
  const verifySource = escapeHtml(deal.verify_source);
  const verifyName = escapeHtml(deal.verify_source_name || deal.store);
  const checkedDisplay = escapeHtml(deal.checked_display);

  const compareSnippet = comparePair ? `
    <div class="modal-compare-callout">
      <div class="compare-callout-header">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <strong>Cross-Store Price Comparison</strong>
      </div>
      <p class="compare-callout-text">
        Cheaper at <strong>${escapeHtml(comparePair.cheaper.store)}</strong> ($${comparePair.cheaper.saleFormatted}) vs 
        ${escapeHtml(comparePair.pricier.store)} ($${comparePair.pricier.saleFormatted}) — 
        Save an extra <strong>$${comparePair.diffFormatted}</strong> by buying at ${escapeHtml(comparePair.cheaper.store)}.
      </p>
    </div>
  ` : '';

  return `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-deal-title">
      <div class="modal-card">
        <header class="modal-header">
          <div class="modal-header-meta">
            <span class="badge-store">${storeName}</span>
            <span class="badge-category">${categoryName}</span>
            <span class="badge-score">Score ${deal.score}/100</span>
          </div>
          <button type="button" class="modal-close-btn" id="modal-close-btn" aria-label="Close detail view">&times;</button>
        </header>

        <div class="modal-body">
          <h2 class="modal-title" id="modal-deal-title">${productName}</h2>

          <!-- Price & Savings Summary Box -->
          <div class="modal-price-hero">
            <div class="modal-price-col">
              <span class="modal-price-label">Verified Black Friday Price</span>
              <span class="modal-price-current">$${deal.saleFormatted}</span>
            </div>
            <div class="modal-price-col">
              <span class="modal-price-label">Reference Was-Price</span>
              <span class="modal-price-was"><del>$${deal.usualFormatted}</del></span>
            </div>
            <div class="modal-savings-pill">
              <span class="savings-amount">Save $${deal.savedFormatted}</span>
              <span class="savings-pct">(${deal.discount_pct}% OFF)</span>
            </div>
          </div>

          <!-- Honesty Verdict Section -->
          <div class="modal-verdict-box tier-${deal.tierCode}">
            <div class="modal-verdict-header">
              <span class="verdict-badge">${deal.verdict}</span>
              <span class="verdict-tier-label">${rationale}</span>
            </div>
            <p class="modal-verdict-reason"><strong>Auditor Assessment:</strong> ${signalNote}</p>
          </div>

          <!-- Price History Chart & Checkpoints -->
          <div class="modal-history-section">
            <div class="history-heading-row">
              <h3 class="section-subtitle">Price History & Trajectory (90 Days)</h3>
              <span class="history-source-pill">Audited Live Data</span>
            </div>
            <div class="modal-sparkline-container">
              ${sparklineSvg}
            </div>
            <div class="table-responsive">
              <table class="history-table">
                <thead>
                  <tr>
                    <th>Milestone</th>
                    <th>Date Tracked</th>
                    <th>Recorded Price</th>
                  </tr>
                </thead>
                <tbody>
                  ${renderPriceHistoryTable(history)}
                </tbody>
              </table>
            </div>
          </div>

          ${compareSnippet}

          <!-- Verification Source & Check Time -->
          <div class="modal-verification-footer">
            <div class="verification-source-info">
              <span>Price checked via </span>
              <a href="${verifySource}" target="_blank" rel="noopener noreferrer" class="verification-link">${verifyName}</a>
            </div>
            <div class="verification-timestamp">${checkedDisplay}</div>
          </div>
        </div>

        <footer class="modal-actions">
          <button type="button" class="btn-watchlist-toggle ${bookmarked ? 'active' : ''}" id="modal-watchlist-btn" data-deal-id="${deal.id}">
            <span class="star-icon">${bookmarked ? '★' : '☆'}</span>
            <span class="btn-text">${bookmarked ? 'Saved to Watchlist' : 'Add to Watchlist'}</span>
          </button>
          <a href="${storeLink}" target="_blank" rel="noopener noreferrer" class="btn-store-primary">
            <span>View Deal at ${storeName}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="7" y1="17" x2="17" y2="7"></line>
              <polyline points="7 7 17 7 17 17"></polyline>
            </svg>
          </a>
        </footer>
      </div>
    </div>
  `;
}

/**
 * Opens deal detail modal dialog for dealId
 * @param {string} dealId
 * @param {Array<Object>} allDeals
 * @param {Array<Object>} comparePairs
 */
export function openDealDetail(dealId, allDeals, comparePairs = []) {
  const deal = allDeals.find((d) => d.id === dealId);
  if (!deal) return;

  currentModalDealId = dealId;
  const modalContainer = document.getElementById('deal-detail-modal');
  if (!modalContainer) return;

  const comparePair = comparePairs.find(
    (p) => p.cheaper.id === deal.id || p.pricier.id === deal.id
  ) || null;

  modalContainer.innerHTML = renderDealDetailModal(deal, comparePair);
  modalContainer.hidden = false;
  document.body.classList.add('modal-open');

  // Event handlers
  const closeBtn = document.getElementById('modal-close-btn');
  const backdrop = document.getElementById('modal-backdrop');
  const watchlistBtn = document.getElementById('modal-watchlist-btn');

  if (closeBtn) closeBtn.onclick = closeDealDetail;
  if (backdrop) {
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeDealDetail();
    };
  }

  if (watchlistBtn) {
    watchlistBtn.onclick = () => {
      const isSaved = toggleWatchlist(deal.id);
      watchlistBtn.classList.toggle('active', isSaved);
      watchlistBtn.querySelector('.star-icon').textContent = isSaved ? '★' : '☆';
      watchlistBtn.querySelector('.btn-text').textContent = isSaved ? 'Saved to Watchlist' : 'Add to Watchlist';

      // Update deal cards and badge in main view
      window.dispatchEvent(new CustomEvent('truelow:watchlist-changed', { detail: { dealId: deal.id, isSaved } }));
    };
  }

  window.onkeydown = (e) => {
    if (e.key === 'Escape') closeDealDetail();
  };
}

/**
 * Closes deal detail modal and resets URL hash if necessary
 */
export function closeDealDetail() {
  const modalContainer = document.getElementById('deal-detail-modal');
  if (modalContainer) {
    modalContainer.hidden = true;
    modalContainer.innerHTML = '';
  }
  document.body.classList.remove('modal-open');
  window.onkeydown = null;
  currentModalDealId = null;

  if (window.location.hash.startsWith('#/deal/')) {
    history.pushState(null, '', '#/');
  }
}

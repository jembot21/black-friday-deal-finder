import { getVerdict } from './verdict.js';
import { priceHistory, renderSparkline } from './sparkline.js';

export const money = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
export const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const tierClass = tier => tier === 'TRUE LOW' ? 'tier-true-low' : tier === 'INFLATED' ? 'tier-routine-sale' : 'tier-good-deal';

export function crossStoreLine(deal, deals) {
  const other = deals.find(d => d.product === deal.product && d.store !== deal.store);
  if (!other) return '';
  const diff = Math.abs(deal.salePrice - other.salePrice);
  const result = diff === 0 ? 'Both stores have the same price.' : `${escapeHTML(deal.salePrice < other.salePrice ? deal.store : other.store)} is ${money(diff)} cheaper.`;
  return `${escapeHTML(other.store)}: ${money(other.salePrice)}. ${result} Colorways and reference prices may differ; check each listing.`;
}

export function renderDetail(deal, deals) {
  const v = getVerdict(deal), e = escapeHTML, cross = crossStoreLine(deal, deals);
  return `<div class="modal-backdrop"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="detail-title" aria-describedby="detail-auditor" tabindex="-1">
    <header class="modal-header"><div><div class="modal-header-meta"><span class="badge-store">${e(deal.store)}</span> <span class="badge-category">${e(deal.category)}</span></div><h2 class="modal-title" id="detail-title">${e(deal.product)}</h2></div><button class="modal-close-btn" id="modal-close" aria-label="Close deal details">×</button></header>
    <div class="modal-body"><div class="modal-price-hero"><div class="modal-price-col"><span class="modal-price-label">Sale price</span><strong class="modal-price-current">${money(deal.salePrice)}</strong><span class="modal-price-was">Usual <s>${money(deal.usualPrice)}</s></span></div><span class="modal-savings-pill">Save ${money(deal.dollarsSaved)} · ${deal.discountPct}% off</span></div>
    <div class="modal-verdict-box ${tierClass(v.tier)}"><div class="modal-verdict-header"><span class="verdict-badge">${v.tier}</span></div><p class="modal-verdict-reason" id="detail-auditor">${e(v.note)}</p><p class="modal-verdict-reason">${e(deal.signalNote)}</p></div>
    ${cross ? `<div class="modal-compare-callout"><strong>Cross-store check</strong><p class="compare-callout-text">${cross}</p></div>` : ''}
    <div class="history-heading-row"><h3>Price history</h3><span class="history-source-pill">Illustrative · generated</span></div><p class="section-desc">A deterministic illustration from the supplied usual price to today's sale price; these intermediate points are not observed historical prices.</p>
    <div class="modal-sparkline-container">${renderSparkline(deal, 'sparkline-svg', { width: 560, height: 110 })}</div><div class="table-responsive"><table class="history-table"><thead><tr><th scope="col">Date</th><th scope="col">Price</th></tr></thead><tbody>${priceHistory(deal).map((p,i) => `<tr class="${i === 4 ? 'history-row-active' : ''}"><th scope="row">${p.label}${i === 4 ? ' <span class="history-now-tag">Now</span>' : ''}</th><td>${money(p.price)}</td></tr>`).join('')}</tbody></table></div>
    <div class="modal-verification-footer"><p>${e(deal.verifyLabel)} · <a class="verification-source-link" href="${e(deal.verifySource)}" target="_blank" rel="noopener noreferrer">${e(deal.verifySourceName)}</a></p><p>${e(deal.checkedDisplay)}</p><p>${deal.isDirectStoreCheck ? 'Direct store check' : 'Third-party source check'} · ${deal.isSearchLink ? 'Store button opens search results' : 'Store link supplied with this deal'}</p></div>
    <div class="modal-actions"><a class="btn btn-store-primary" href="${e(deal.storeLink)}" target="_blank" rel="noopener noreferrer">${deal.isSearchLink ? 'Find at' : 'Shop at'} ${e(deal.store)} ↗</a></div></div></section></div>`;
}

export function createDetailModal(root, onClose) {
  let previousFocus;
  function close() {
    root.innerHTML = '';
    document.body.classList.remove('modal-open');
    document.removeEventListener('keydown', keydown);
    if (previousFocus?.isConnected) previousFocus.focus();
  }
  function keydown(event) {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); }
    if (event.key !== 'Tab') return;
    const items = [...root.querySelectorAll('button, a[href]')];
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  return {
    open(deal, deals) {
      if (!root.firstChild) previousFocus = document.activeElement;
      root.innerHTML = renderDetail(deal, deals);
      document.body.classList.add('modal-open');
      root.querySelector('#modal-close').onclick = onClose;
      root.querySelector('.modal-backdrop').onclick = event => { if (event.target.classList.contains('modal-backdrop')) onClose(); };
      document.addEventListener('keydown', keydown);
      root.querySelector('#modal-close').focus();
    }, close
  };
}

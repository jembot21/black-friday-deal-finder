import { deals } from './deals.js';
import { getVerdict } from './verdict.js';
import { renderSparkline } from './sparkline.js';
import { summarize } from './savings.js';
import { sortDeals, sortModes } from './sort.js';
import { filterDeals } from './filters.js';
import { watchlist } from './watchlist.js';
import { createDetailModal, escapeHTML as e, money, tierClass } from './detail.js';

const $ = id => document.getElementById(id);
const defaults = { query: '', category: 'All', store: 'All', minDiscount: 0, watchlistOnly: false, sort: 'savings' };
const state = { ...defaults };
const categories = ['All', ...new Set(deals.map(d => d.category))];
const retailers = [...new Set(deals.map(d => d.store))];
const modal = createDetailModal($('modal-root'), () => { location.hash = '#/'; });
const stats = summarize(deals);
function comparisonGroups() {
  const groups = new Map();
  deals.forEach(d => groups.set(d.product, [...(groups.get(d.product) || []), d]));
  return [...groups.values()].filter(group => new Set(group.map(d => d.store)).size > 1);
}
$('stat-savings').textContent = money(stats.totalSaved);
$('stat-count').textContent = stats.dealCount;
$('stat-average').textContent = `${stats.averageDiscount.toFixed(1)}%`;
$('stat-retailers').textContent = stats.retailerCount;
$('stat-inflated').textContent = stats.inflatedCount;
$('stat-comparisons').textContent = comparisonGroups().length;
$('sort-select').innerHTML = sortModes.map(m => `<option value="${m.value}">${m.label}</option>`).join('');
$('store-select').innerHTML = ['All', ...retailers].map(s => `<option value="${e(s)}">${s === 'All' ? 'All stores' : e(s)}</option>`).join('');
$('category-pills').innerHTML = categories.map(c => `<button type="button" class="pill" data-category="${e(c)}">${e(c)}</button>`).join('');
$('discount-pills').innerHTML = [0,25,40,50].map(n => `<button type="button" class="pill" data-discount="${n}">${n ? `${n}%+` : 'All'}</button>`).join('');

function card(deal) {
  const v = getVerdict(deal), saved = watchlist.has(deal.id);
  return `<article class="deal-card" data-id="${deal.id}"><div class="card-header-row"><div class="card-badges"><span class="badge-store">${e(deal.store)}</span><span class="badge-category">${e(deal.category)}</span></div></div>
    <h2 class="deal-title">${e(deal.product)}</h2>
    <div class="verdict-box ${tierClass(v.tier)}"><div class="verdict-top"><span class="verdict-badge">${v.tier}</span><span class="verdict-tier-label">Auditor verdict</span></div><p class="verdict-reason">${e(v.note)}</p></div>
    <div class="price-block"><div class="price-main-row"><strong class="price-sale">${money(deal.salePrice)}</strong><s class="price-usual">${money(deal.usualPrice)}</s></div><div class="price-badges-row"><span class="badge-discount">${deal.discountPct}% off</span><span class="badge-saved">Save ${money(deal.dollarsSaved)}</span></div></div>
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;color:var(--accent-primary)"><div style="width:100px" title="Illustrative history, not observed prices">${renderSparkline(deal)}</div><span class="verification-time">Illustrative price trend</span></div>
    <div class="card-verification-block"><p class="verification-line">${e(deal.verifyLabel)} · <a class="verification-source-link" href="${e(deal.verifySource)}" target="_blank" rel="noopener noreferrer">${e(deal.verifySourceName)}</a></p><p class="verification-time">${e(deal.checkedDisplay)}</p>${deal.isSearchLink ? '<p class="verification-time">Store link opens search results</p>' : ''}</div>
    <div style="display:flex;gap:8px;margin-bottom:8px"><button class="btn btn-secondary" style="flex:1" data-watch="${deal.id}" aria-pressed="${saved}" aria-label="${saved ? 'Remove from' : 'Add to'} watchlist: ${e(deal.product)}">${saved ? '★ Saved' : '☆ Watchlist'}</button><a class="btn btn-secondary" href="#/deal/${deal.id}" data-detail="${deal.id}" aria-label="Details: ${e(deal.product)}">Details</a></div>
    <a class="card-action-btn" href="${e(deal.storeLink)}" target="_blank" rel="noopener noreferrer">${deal.isSearchLink ? 'Find at' : 'Shop at'} ${e(deal.store)} ↗</a></article>`;
}

function renderHome() {
  const ids = watchlist.all();
  const filtered = sortDeals(filterDeals(deals, { ...state, watchlistIds: ids }), state.sort);
  $('deals-grid').innerHTML = filtered.map(card).join('');
  $('empty-state').style.display = filtered.length ? 'none' : 'flex';
  $('results-count-text').textContent = `${filtered.length} of ${deals.length} deals${state.watchlistOnly ? ' · Watchlist' : ''}`;
  const summary = [state.query.trim() && `Search: “${state.query.trim()}”`, state.category !== 'All' && state.category, state.store !== 'All' && state.store, state.minDiscount > 0 && `${state.minDiscount}%+ off`, state.watchlistOnly && 'Watchlist only'].filter(Boolean);
  $('active-filter-summary').textContent = summary.length ? summary.join(' · ') : 'All categories · All stores · All discounts';
  $('search-input').value = state.query;
  $('search-clear').style.display = state.query ? 'flex' : 'none';
  $('sort-select').value = state.sort;
  $('store-select').value = state.store;
  document.querySelectorAll('[data-category]').forEach(button => {
    const active = button.dataset.category === state.category;
    button.classList.toggle('active', active); button.setAttribute('aria-pressed', active);
  });
  document.querySelectorAll('[data-discount]').forEach(button => {
    const active = Number(button.dataset.discount) === state.minDiscount;
    button.classList.toggle('active', active); button.setAttribute('aria-pressed', active);
  });
  const validSaved = deals.filter(d => ids.has(d.id));
  $('watchlist-count').textContent = validSaved.length;
  $('watchlist-toggle').textContent = `Watchlist only (${validSaved.length})`;
  $('watchlist-toggle').classList.toggle('active', state.watchlistOnly);
  $('watchlist-toggle').setAttribute('aria-pressed', state.watchlistOnly);
  $('watchlist-banner').style.display = state.watchlistOnly ? 'flex' : 'none';
  $('watchlist-summary').textContent = `${validSaved.length} saved deals · ${money(summarize(validSaved).totalSaved)} potential savings across saved offers`;
  updateNav();
}

function renderCompare() {
  const groups = comparisonGroups();
  $('compare-summary').textContent = `${groups.length} cross-store product comparisons. Compare actual prices; discounts can use different reference prices, and colorways may vary.`;
  $('compare-grid').innerHTML = groups.map(group => {
    const low = Math.min(...group.map(d => d.salePrice)), high = Math.max(...group.map(d => d.salePrice));
    const difference = Math.round((high - low) * 100) / 100;
    const cheapest = group.find(d => d.salePrice === low);
    return `<article class="compare-card"><h2 class="compare-product-title">${e(group[0].product)}</h2><div class="compare-verdict-banner">${difference ? `${e(cheapest.store)} is ${money(difference)} cheaper` : `Same price · ${money(0)} difference`}</div><div class="compare-stores-row">${group.map(d => `<div class="compare-store-box ${difference ? d.salePrice === low ? 'is-cheaper' : 'is-pricier' : ''}"><span class="compare-box-label">${difference ? d.salePrice === low ? 'Lower price' : 'Higher price' : 'Price match'}</span><span class="compare-store-name">${e(d.store)}</span><strong class="compare-store-price">${money(d.salePrice)}</strong><span class="verification-time">${d.discountPct}% off ${money(d.usualPrice)}</span><span class="verification-time">${getVerdict(d).tier}</span></div>`).join('')}</div><p class="compare-callout-text">${group[0].product.startsWith('Beats') ? 'Colorways differ at these prices. Compare the exact color before choosing.' : 'Compare current prices as well as each retailer’s reference price.'}</p><div class="compare-actions">${group.map(d => `<a class="compare-link-btn ${d.salePrice === low ? 'btn-cheaper' : 'btn-pricier'}" href="${e(d.storeLink)}" target="_blank" rel="noopener noreferrer">${e(d.store)} ↗</a>`).join('')}</div></article>`;
  }).join('');
}

function updateNav() {
  const compare = location.hash === '#/compare';
  for (const [id, active] of [['nav-deals', !compare && !state.watchlistOnly], ['nav-watchlist', !compare && state.watchlistOnly], ['nav-compare', compare]]) {
    $(id).classList.toggle('active', active);
    if (active) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current');
  }
}

function route() {
  const hash = location.hash || '#/';
  const compare = hash === '#/compare';
  $('controls-section').hidden = compare;
  $('deals-section').hidden = compare;
  $('compare-section').hidden = !compare;
  renderHome();
  if (compare) renderCompare();
  const match = /^#\/deal\/([^/]+)$/.exec(hash);
  const deal = match && deals.find(d => d.id === match[1]);
  if (deal) {
    $('modal-root').hidden = false;
    modal.open(deal, deals);
    $('controls-section').inert = true;
    $('deals-section').inert = true;
    document.querySelector('.site-header').inert = true;
    $('methodology').inert = true;
    document.querySelector('.site-footer').inert = true;
  } else {
    for (const element of [$('controls-section'), $('deals-section'), document.querySelector('.site-header'), $('methodology'), document.querySelector('.site-footer')]) element.inert = false;
    modal.close();
    $('modal-root').hidden = true;
  }
  updateNav();
  if (hash === '#methodology') $('methodology').scrollIntoView();
}

function reset() { Object.assign(state, defaults); renderHome(); }
function home(watchlistOnly) { state.watchlistOnly = watchlistOnly; if (location.hash !== '#/') location.hash = '#/'; else route(); }
$('search-input').addEventListener('input', event => { state.query = event.target.value; renderHome(); });
$('search-clear').onclick = () => { state.query = ''; renderHome(); $('search-input').focus(); };
$('sort-select').onchange = event => { state.sort = event.target.value; renderHome(); };
$('store-select').onchange = event => { state.store = event.target.value; renderHome(); };
$('category-pills').onclick = event => { const b = event.target.closest('[data-category]'); if (b) { state.category = b.dataset.category; renderHome(); } };
$('discount-pills').onclick = event => { const b = event.target.closest('[data-discount]'); if (b) { state.minDiscount = Number(b.dataset.discount); renderHome(); } };
$('watchlist-toggle').onclick = () => { state.watchlistOnly = !state.watchlistOnly; renderHome(); };
$('reset-filters').onclick = reset;
$('empty-reset').onclick = reset;
$('watchlist-show-all').onclick = () => home(false);
$('watchlist-clear-all').onclick = () => { watchlist.clear(); renderHome(); };
$('nav-watchlist').onclick = event => { event.preventDefault(); home(true); };
$('nav-deals').onclick = event => { event.preventDefault(); home(false); };
$('deals-grid').onclick = event => {
  const button = event.target.closest('[data-watch]');
  if (button) {
    watchlist.toggle(button.dataset.watch);
    const id = button.dataset.watch;
    renderHome();
    $('deals-grid').querySelector(`[data-watch="${id}"]`)?.focus();
  }
};
window.addEventListener('hashchange', route);
window.addEventListener('storage', () => renderHome());
route();

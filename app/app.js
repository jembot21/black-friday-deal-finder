// app/app.js — Core frontend logic, state management, and DOM rendering for TrueLow
import { deals as rawDeals } from './deals.js';
import { enhanceDeal } from './verdict.js';

// Enhance all 44 deals with verdicts and scores
const allDeals = rawDeals.map(enhanceDeal);

// DOM Elements
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const sortSelect = document.getElementById('sort-select');
const storeSelect = document.getElementById('store-select');
const categoryPillsContainer = document.getElementById('category-pills');
const discountPillsContainer = document.getElementById('discount-pills');
const resetFiltersBtn = document.getElementById('reset-filters-btn');
const resultsCountText = document.getElementById('results-count-text');
const activeFilterSummary = document.getElementById('active-filter-summary');
const dealsGrid = document.getElementById('deals-grid');
const noDealsMessage = document.getElementById('no-deals-message');
const emptyResetBtn = document.getElementById('empty-reset-btn');
const compareGrid = document.getElementById('compare-grid');

const navDealsLink = document.getElementById('nav-deals-link');
const navCompareLink = document.getElementById('nav-compare-link');
const navMethodologyLink = document.getElementById('nav-methodology-link');

// Application Filter State
const state = {
  q: '',
  category: 'all',
  store: 'all',
  minDiscount: 0,
  sort: 'best',
};

/**
 * Escapes HTML characters for safe template string rendering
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
 * Derives head-to-head comparison pairs from deals data
 * Identifies products sold at multiple stores with differing prices
 */
function getComparePairs(dealsList) {
  const groups = new Map();
  for (const deal of dealsList) {
    const key = deal.product.trim();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(deal);
  }

  const pairs = [];
  for (const [product, items] of groups.entries()) {
    if (items.length >= 2) {
      // Sort cheapest first
      const sorted = [...items].sort((a, b) => a.sale_price - b.sale_price);
      if (sorted[0].sale_price !== sorted[1].sale_price) {
        const cheaper = sorted[0];
        const pricier = sorted[1];
        const diff = Number((pricier.sale_price - cheaper.sale_price).toFixed(2));
        pairs.push({
          product,
          cheaper,
          pricier,
          diff,
          diffFormatted: diff.toFixed(2),
        });
      }
    }
  }

  // Consistent ordering by largest absolute saving
  pairs.sort((a, b) => b.diff - a.diff);
  return pairs;
}

/**
 * Renders the 4 comparison panels in the compare strip
 */
function renderCompareStrip() {
  if (!compareGrid) return;
  const pairs = getComparePairs(allDeals);

  compareGrid.innerHTML = pairs.map((pair) => {
    return `
      <article class="compare-card">
        <h3 class="compare-product-title">${escapeHtml(pair.product)}</h3>
        <div class="compare-verdict-banner">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span>Cheaper at ${escapeHtml(pair.cheaper.store)} — save $${pair.diffFormatted}</span>
        </div>
        <div class="compare-stores-row">
          <div class="compare-store-box is-cheaper">
            <span class="compare-box-label">Lowest Price</span>
            <span class="compare-store-name">${escapeHtml(pair.cheaper.store)}</span>
            <span class="compare-store-price">$${pair.cheaper.saleFormatted}</span>
          </div>
          <div class="compare-store-box is-pricier">
            <span class="compare-box-label">Higher Price</span>
            <span class="compare-store-name">${escapeHtml(pair.pricier.store)}</span>
            <span class="compare-store-price">$${pair.pricier.saleFormatted}</span>
          </div>
        </div>
        <div class="compare-actions">
          <a href="${escapeHtml(pair.cheaper.store_link)}" class="compare-link-btn btn-cheaper" target="_blank" rel="noopener noreferrer">
            View at ${escapeHtml(pair.cheaper.store)}
          </a>
          <a href="${escapeHtml(pair.pricier.store_link)}" class="compare-link-btn btn-pricier" target="_blank" rel="noopener noreferrer">
            View at ${escapeHtml(pair.pricier.store)}
          </a>
        </div>
      </article>
    `;
  }).join('');
}

/**
 * Resolves friendly verification source display text and link text
 */
function getVerificationInfo(deal) {
  let sourceName = deal.verify_source_name || '';
  if (sourceName === 'Price via WishDeck' || (deal.verify_source && deal.verify_source.includes('wishdeck.com'))) {
    sourceName = 'WishDeck';
  } else if (sourceName.startsWith('Price via ')) {
    sourceName = sourceName.replace(/^Price via\s+/, '');
  }

  let label = deal.verify_label || '';
  label = label.replace(/Price via Price via/g, 'Price via');
  if (sourceName === 'WishDeck') {
    label = 'Price checked via WishDeck';
  }

  const prefix = label.replace(sourceName, '');
  return {
    sourceName,
    prefix,
  };
}

/**
 * Renders a single deal card HTML
 */
function renderDealCard(deal) {
  const storeLink = escapeHtml(deal.store_link);
  const verifyUrl = escapeHtml(deal.verify_source);
  const storeName = escapeHtml(deal.store);
  const categoryName = escapeHtml(deal.category);
  const productName = escapeHtml(deal.product);
  const signalNote = escapeHtml(deal.signal_note);
  const checkedDisplay = escapeHtml(deal.checked_display);
  const verifyInfo = getVerificationInfo(deal);

  return `
    <article class="deal-card" data-deal-id="${escapeHtml(deal.id)}">
      <header class="card-header-row">
        <div class="card-badges">
          <span class="badge-store">${storeName}</span>
          <span class="badge-category">${categoryName}</span>
        </div>
        <span class="badge-score" title="TrueLow Deal Score: ${deal.score}/100">Score ${deal.score}</span>
      </header>

      <h3 class="deal-title">${productName}</h3>

      <div class="verdict-box tier-${deal.tierCode}">
        <div class="verdict-top">
          <span class="verdict-badge">${deal.verdict}</span>
          <span class="verdict-tier-label">${escapeHtml(deal.verdictRationale)}</span>
        </div>
        <p class="verdict-reason">${signalNote}</p>
      </div>

      <div class="price-block">
        <div class="price-main-row">
          <span class="price-sale">$${deal.saleFormatted}</span>
          <span class="price-usual">Was $${deal.usualFormatted}</span>
        </div>
        <div class="price-badges-row">
          <span class="badge-discount">−${deal.discount_pct}%</span>
          <span class="badge-saved">Save $${deal.savedFormatted}</span>
        </div>
      </div>

      <div class="card-verification-block">
        <div class="verification-line">
          <span>${verifyInfo.prefix}</span>
          <a href="${verifyUrl}" class="verification-source-link" target="_blank" rel="noopener noreferrer">${escapeHtml(verifyInfo.sourceName)}</a>
        </div>
        <span class="verification-time">${checkedDisplay}</span>
      </div>

      <footer class="card-footer">
        <a href="${storeLink}" class="card-action-btn" target="_blank" rel="noopener noreferrer" aria-label="View ${productName} at ${storeName}">
          <span>View at ${storeName}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="7" y1="17" x2="17" y2="7"></line>
            <polyline points="7 7 17 7 17 17"></polyline>
          </svg>
        </a>
      </footer>
    </article>
  `;
}

/**
 * Filters and sorts deals based on current state
 */
function getFilteredDeals() {
  const query = state.q.trim().toLowerCase();

  const filtered = allDeals.filter((deal) => {
    // Search text match against product name
    if (query && !deal.product.toLowerCase().includes(query)) {
      return false;
    }

    // Category filter
    if (state.category !== 'all' && deal.category.toLowerCase() !== state.category.toLowerCase()) {
      return false;
    }

    // Store filter
    if (state.store !== 'all' && deal.store.toLowerCase() !== state.store.toLowerCase()) {
      return false;
    }

    // Min discount filter
    if (state.minDiscount > 0 && deal.discount_pct < state.minDiscount) {
      return false;
    }

    return true;
  });

  // Sorting
  filtered.sort((a, b) => {
    switch (state.sort) {
      case 'pct':
        return b.discount_pct - a.discount_pct || b.score - a.score;
      case 'saved':
        return b.dollars_saved - a.dollars_saved || b.score - a.score;
      case 'price':
        return a.sale_price - b.sale_price || b.score - a.score;
      case 'best':
      default:
        return b.score - a.score || b.discount_pct - a.discount_pct;
    }
  });

  return filtered;
}

/**
 * Updates UI controls to match current state
 */
function syncControlsWithState() {
  if (searchInput && searchInput.value !== state.q) {
    searchInput.value = state.q;
  }
  if (searchClearBtn) {
    searchClearBtn.hidden = !state.q;
  }

  if (sortSelect && sortSelect.value !== state.sort) {
    sortSelect.value = state.sort;
  }

  if (storeSelect && storeSelect.value.toLowerCase() !== state.store.toLowerCase()) {
    storeSelect.value = state.store;
  }

  // Category pills
  if (categoryPillsContainer) {
    const pills = categoryPillsContainer.querySelectorAll('.pill');
    pills.forEach((pill) => {
      const cat = pill.getAttribute('data-cat') || 'all';
      const isActive = cat.toLowerCase() === state.category.toLowerCase();
      pill.classList.toggle('active', isActive);
      pill.setAttribute('aria-checked', isActive ? 'true' : 'false');
    });
  }

  // Discount pills
  if (discountPillsContainer) {
    const pills = discountPillsContainer.querySelectorAll('.pill');
    pills.forEach((pill) => {
      const minVal = Number(pill.getAttribute('data-min')) || 0;
      const isActive = minVal === state.minDiscount;
      pill.classList.toggle('active', isActive);
      pill.setAttribute('aria-checked', isActive ? 'true' : 'false');
    });
  }

  // Reset button visibility
  const hasActiveFilters = Boolean(
    state.q ||
    (state.category && state.category !== 'all') ||
    (state.store && state.store !== 'all') ||
    state.minDiscount > 0 ||
    state.sort !== 'best'
  );
  if (resetFiltersBtn) {
    resetFiltersBtn.hidden = !hasActiveFilters;
  }
}

/**
 * Main render function
 */
function renderDeals() {
  syncControlsWithState();

  const filtered = getFilteredDeals();
  const totalCount = allDeals.length;
  const filteredCount = filtered.length;

  // Results count text
  if (resultsCountText) {
    resultsCountText.textContent = `Showing ${filteredCount} of ${totalCount} deals`;
  }

  // Active filter summary text
  if (activeFilterSummary) {
    const parts = [];
    if (state.category !== 'all') parts.push(`Category: ${state.category}`);
    if (state.store !== 'all') parts.push(`Store: ${state.store}`);
    if (state.minDiscount > 0) parts.push(`Min: ${state.minDiscount}% off`);
    if (state.q) parts.push(`Search: "${state.q}"`);
    if (state.sort !== 'best') {
      const sortLabels = { pct: 'Biggest % off', saved: 'Biggest $ saving', price: 'Lowest price' };
      parts.push(`Sort: ${sortLabels[state.sort] || state.sort}`);
    }
    activeFilterSummary.textContent = parts.length > 0 ? `Active: ${parts.join(' · ')}` : 'All deals shown';
  }

  // Render cards or empty message
  if (filteredCount === 0) {
    dealsGrid.innerHTML = '';
    noDealsMessage.hidden = false;
  } else {
    noDealsMessage.hidden = true;
    dealsGrid.innerHTML = filtered.map(renderDealCard).join('');
  }
}

/**
 * Serializes state to URL hash
 */
function updateUrlHash() {
  const params = new URLSearchParams();
  if (state.category && state.category !== 'all') params.set('cat', state.category);
  if (state.store && state.store !== 'all') params.set('store', state.store);
  if (state.minDiscount > 0) params.set('min', String(state.minDiscount));
  if (state.sort && state.sort !== 'best') params.set('sort', state.sort);
  if (state.q) params.set('q', state.q);

  const queryStr = params.toString();
  const newHash = queryStr ? `#/deals?${queryStr}` : '#/deals';

  if (window.location.hash !== newHash) {
    window.location.hash = newHash;
  }
}

let currentRoute = '';

/**
 * Parses URL hash and applies to state
 */
function parseHash() {
  const rawHash = window.location.hash || '#/';
  const [routePart, queryPart] = rawHash.split('?');
  const route = routePart.replace(/^#\/?/, '').trim();

  // Always parse query parameters for deals state
  const params = new URLSearchParams(queryPart || '');

  state.category = params.get('cat') || 'all';
  state.store = params.get('store') || 'all';
  state.minDiscount = Number(params.get('min')) || 0;
  state.sort = params.get('sort') || 'best';
  state.q = params.get('q') || '';

  renderDeals();

  // Route specific handling
  if (route === 'compare') {
    const section = document.getElementById('compare-section');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    updateNavHighlight('compare');
    currentRoute = 'compare';
    return;
  }

  if (route === 'methodology') {
    const section = document.getElementById('methodology-section');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    updateNavHighlight('methodology');
    currentRoute = 'methodology';
    return;
  }

  updateNavHighlight('deals');

  // If navigating back to deals/top from compare or methodology, scroll to top
  if (currentRoute === 'compare' || currentRoute === 'methodology') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  currentRoute = 'deals';
}

/**
 * Updates top navigation link highlight
 */
function updateNavHighlight(activeTab) {
  if (navDealsLink) navDealsLink.classList.toggle('active', activeTab === 'deals');
  if (navCompareLink) navCompareLink.classList.toggle('active', activeTab === 'compare');
  if (navMethodologyLink) navMethodologyLink.classList.toggle('active', activeTab === 'methodology');
}

/**
 * Event Handlers Setup
 */
function setupEventListeners() {
  // Search input
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.q = e.target.value;
      renderDeals();
      updateUrlHash();
    });
  }

  // Clear search button
  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      state.q = '';
      if (searchInput) searchInput.value = '';
      renderDeals();
      updateUrlHash();
    });
  }

  // Category pills
  if (categoryPillsContainer) {
    categoryPillsContainer.addEventListener('click', (e) => {
      const pill = e.target.closest('.pill');
      if (!pill) return;
      const cat = pill.getAttribute('data-cat') || 'all';
      state.category = cat;
      renderDeals();
      updateUrlHash();
    });
  }

  // Store select
  if (storeSelect) {
    storeSelect.addEventListener('change', (e) => {
      state.store = e.target.value;
      renderDeals();
      updateUrlHash();
    });
  }

  // Discount pills
  if (discountPillsContainer) {
    discountPillsContainer.addEventListener('click', (e) => {
      const pill = e.target.closest('.pill');
      if (!pill) return;
      const minVal = Number(pill.getAttribute('data-min')) || 0;
      state.minDiscount = minVal;
      renderDeals();
      updateUrlHash();
    });
  }

  // Sort select
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderDeals();
      updateUrlHash();
    });
  }

  // Reset buttons
  const resetHandler = () => {
    state.q = '';
    state.category = 'all';
    state.store = 'all';
    state.minDiscount = 0;
    state.sort = 'best';
    renderDeals();
    updateUrlHash();
  };

  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', resetHandler);
  }
  if (emptyResetBtn) {
    emptyResetBtn.addEventListener('click', resetHandler);
  }

  // Header navigation direct clicks
  if (navDealsLink) {
    navDealsLink.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      updateNavHighlight('deals');
      currentRoute = 'deals';
    });
  }

  const brandLink = document.querySelector('.brand-link');
  if (brandLink) {
    brandLink.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      updateNavHighlight('deals');
      currentRoute = 'deals';
    });
  }

  if (navCompareLink) {
    navCompareLink.addEventListener('click', () => {
      const section = document.getElementById('compare-section');
      if (section) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      updateNavHighlight('compare');
      currentRoute = 'compare';
    });
  }

  if (navMethodologyLink) {
    navMethodologyLink.addEventListener('click', () => {
      const section = document.getElementById('methodology-section');
      if (section) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      updateNavHighlight('methodology');
      currentRoute = 'methodology';
    });
  }

  // Hash change listener
  window.addEventListener('hashchange', parseHash);
}

// Initial initialization
renderCompareStrip();
parseHash();
setupEventListeners();

// app/verdict.js — Pure verdict and deal scoring engine for TrueLow
// Evaluates discount depth combined with signal note evidence to produce
// honest, transparent verdicts and sortable deal scores (0–100).

/**
 * Evaluates a deal record and assigns one of three verdicts:
 * - TRUE LOW: Deep genuine discounts (>= 45%) with no caveats, or verified all-time/historical lows.
 * - GOOD DEAL: Solid discounts (28–44%), or deep discounts tempered by caveats (undercut, soft list, repeat low).
 * - ROUTINE SALE: Shallow cuts (< 28%), standing promos, or deals with inflated list prices / diminished true savings.
 *
 * @param {Object} deal
 * @returns {{ verdict: 'TRUE LOW' | 'GOOD DEAL' | 'ROUTINE SALE', tierCode: string, rationale: string }}
 */
export function judgeDeal(deal) {
  const pct = Number(deal.discount_pct) || 0;
  const note = (deal.signal_note || '').toLowerCase();

  // Baseline tier determined by discount percentage depth:
  let baseline = 'GOOD DEAL';
  let tierCode = 'good-deal';
  if (pct >= 45) {
    baseline = 'TRUE LOW';
    tierCode = 'true-low';
  } else if (pct < 28) {
    baseline = 'ROUTINE SALE';
    tierCode = 'routine-sale';
  }

  // 1. Severe demotion signals:
  // Catches indicating the price is not a true Black Friday drop (standing promos, inflated MSRP)
  const isStandingPrice = note.includes('standing price') || note.includes('standing promo');
  const isInflatedList = note.includes('true saving vs its own former price') ||
                         note.includes('true saving is much smaller') ||
                         note.includes('list is soft') ||
                         note.includes('list-price trap');

  if (isStandingPrice || isInflatedList) {
    return {
      verdict: 'ROUTINE SALE',
      tierCode: 'routine-sale',
      rationale: isStandingPrice
        ? 'Demoted: Standing promo price active prior to Black Friday'
        : 'Demoted: Reference list price reflects newer/inflated baseline',
    };
  }

  // 2. Moderate demotion signals:
  // Discount is mathematically deep (45%+), but note flags an undercut by another store,
  // a soft list price, or a repeated Prime-event/holiday floor rather than a new record low.
  const isCompetitorUndercut = note.includes('undercuts it') || note.includes('not the cheapest') || note.includes('target beats it');
  const isSoftListOrRepeat = note.includes('list price is soft') ||
                             note.includes('repeat low') ||
                             note.includes('same price as october') ||
                             note.includes('holiday floor');

  if (baseline === 'TRUE LOW' && (isCompetitorUndercut || isSoftListOrRepeat)) {
    return {
      verdict: 'GOOD DEAL',
      tierCode: 'good-deal',
      rationale: isCompetitorUndercut
        ? 'Tempered: Undercut by competing store or restricted colorway'
        : 'Tempered: Repeated promo floor or soft reference list price',
    };
  }

  // 3. Promotion signals:
  // Verified historical or all-time lows tracked by reputable monitors,
  // provided the note does not say it fell "shy of" the low.
  const isShyOfLow = note.includes('shy of');
  const isVerifiedLow = !isShyOfLow && (
    note.includes('lowest price ever') ||
    note.includes('all-time low') ||
    note.includes('best deal it has seen')
  );

  if (isVerifiedLow) {
    return {
      verdict: 'TRUE LOW',
      tierCode: 'true-low',
      rationale: 'Promoted: Verified all-time or historical lowest price on record',
    };
  }

  // Baseline verdicts based purely on honest discount depth:
  if (baseline === 'TRUE LOW') {
    return {
      verdict: 'TRUE LOW',
      tierCode: 'true-low',
      rationale: 'Deep discount (45%+) with clean price history',
    };
  }

  if (baseline === 'GOOD DEAL') {
    return {
      verdict: 'GOOD DEAL',
      tierCode: 'good-deal',
      rationale: 'Solid seasonal discount (28%–44%)',
    };
  }

  return {
    verdict: 'ROUTINE SALE',
    tierCode: 'routine-sale',
    rationale: 'Standard discount under 28%',
  };
}

/**
 * Calculates a composite deal score from 0 to 100 for ranking and sorting.
 *
 * Formula:
 * - Verdict Tier (0–60 pts):
 *   TRUE LOW = 60 pts, GOOD DEAL = 40 pts, ROUTINE SALE = 15 pts.
 * - Discount Depth (0–25 pts):
 *   Scaled linearly from 0% up to the max observed discount (68%).
 * - Absolute Dollars Saved (0–15 pts):
 *   Logarithmic scaling (Math.log10(saved) / 3.2 * 15), rewarding large dollar cuts
 *   while keeping high-percentage budget essentials competitive.
 *
 * @param {Object} deal
 * @param {string} verdict - 'TRUE LOW' | 'GOOD DEAL' | 'ROUTINE SALE'
 * @returns {number} Integer between 0 and 100
 */
export function calculateDealScore(deal, verdict) {
  const pct = Number(deal.discount_pct) || 0;
  const usual = Number(deal.usual_price) || 0;
  const sale = Number(deal.sale_price) || 0;
  const saved = Math.max(0, usual - sale);

  let tierPoints = 15;
  if (verdict === 'TRUE LOW') {
    tierPoints = 60;
  } else if (verdict === 'GOOD DEAL') {
    tierPoints = 40;
  }

  // Max dataset discount is 68%
  const pctPoints = Math.min(25, (pct / 68) * 25);

  // Logarithmic dollars saved (log10(1700) ~ 3.23)
  const logSaved = Math.log10(Math.max(1, saved));
  const savedPoints = Math.min(15, (logSaved / 3.2) * 15);

  const rawScore = Math.round(tierPoints + pctPoints + savedPoints);
  return Math.max(0, Math.min(100, rawScore));
}

/**
 * Enhances a raw deal record with verdict, tierCode, deal score, and formatted display values.
 *
 * @param {Object} deal
 * @returns {Object}
 */
export function enhanceDeal(deal) {
  const judgment = judgeDeal(deal);
  const score = calculateDealScore(deal, judgment.verdict);
  const saleFormatted = Number(deal.sale_price).toFixed(2);
  const usualFormatted = Number(deal.usual_price).toFixed(2);
  const savedFormatted = Number(deal.dollars_saved || (deal.usual_price - deal.sale_price)).toFixed(2);

  return {
    ...deal,
    verdict: judgment.verdict,
    tierCode: judgment.tierCode,
    verdictRationale: judgment.rationale,
    score,
    saleFormatted,
    usualFormatted,
    savedFormatted,
  };
}

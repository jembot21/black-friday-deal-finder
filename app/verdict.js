// app/verdict.js — Verdict and deal scoring engine for TrueLow
// Evaluates price depth, historical signals, and detects inflated reference was-prices.

export const VERDICT_TIERS = {
  TRUE_LOW: 'TRUE LOW',
  GOOD_DEAL: 'GOOD DEAL',
  ROUTINE_SALE: 'ROUTINE SALE',
  INFLATED_PRICE: 'INFLATED WAS-PRICE',
};

/**
 * Flags deals where the reference was-price is inflated or misleading
 * @param {Object} deal
 * @returns {boolean}
 */
export function detectInflatedWasPrice(deal) {
  const note = (deal.signal_note || '').toLowerCase();
  return (
    note.includes('true saving vs its own former price') ||
    note.includes('true saving is much smaller') ||
    note.includes('list is soft') ||
    note.includes('list-price trap') ||
    note.includes('inflated')
  );
}

/**
 * Evaluates a deal record and produces an honest verdict with evidence rationale
 * @param {Object} deal
 * @returns {{ verdict: string, tierCode: string, rationale: string, isInflated: boolean }}
 */
export function judgeDeal(deal) {
  const pct = Number(deal.discount_pct) || 0;
  const note = (deal.signal_note || '').toLowerCase();
  const isInflated = detectInflatedWasPrice(deal);

  if (isInflated) {
    return {
      verdict: VERDICT_TIERS.INFLATED_PRICE,
      tierCode: 'inflated-price',
      rationale: 'Inflated was-price: Reference MSRP exaggerated',
      isInflated: true,
    };
  }

  const isStandingPrice = note.includes('standing price') || note.includes('standing promo');
  if (isStandingPrice) {
    return {
      verdict: VERDICT_TIERS.ROUTINE_SALE,
      tierCode: 'routine-sale',
      rationale: 'Standing promo: Price active prior to Black Friday',
      isInflated: false,
    };
  }

  let baseline = VERDICT_TIERS.GOOD_DEAL;
  let tierCode = 'good-deal';
  if (pct >= 45) {
    baseline = VERDICT_TIERS.TRUE_LOW;
    tierCode = 'true-low';
  } else if (pct < 28) {
    baseline = VERDICT_TIERS.ROUTINE_SALE;
    tierCode = 'routine-sale';
  }

  const isCompetitorUndercut = note.includes('undercuts it') || note.includes('not the cheapest') || note.includes('target beats it');
  const isSoftListOrRepeat = note.includes('list price is soft') ||
                             note.includes('repeat low') ||
                             note.includes('same price as october') ||
                             note.includes('holiday floor');

  if (baseline === VERDICT_TIERS.TRUE_LOW && (isCompetitorUndercut || isSoftListOrRepeat)) {
    return {
      verdict: VERDICT_TIERS.GOOD_DEAL,
      tierCode: 'good-deal',
      rationale: isCompetitorUndercut
        ? 'Tempered: Undercut by rival retailer'
        : 'Tempered: Repeated seasonal promo floor',
      isInflated: false,
    };
  }

  const isShyOfLow = note.includes('shy of');
  const isVerifiedLow = !isShyOfLow && (
    note.includes('lowest price ever') ||
    note.includes('all-time low') ||
    note.includes('best deal it has seen')
  );

  if (isVerifiedLow) {
    return {
      verdict: VERDICT_TIERS.TRUE_LOW,
      tierCode: 'true-low',
      rationale: 'Verified: All-time historical lowest price',
      isInflated: false,
    };
  }

  if (baseline === VERDICT_TIERS.TRUE_LOW) {
    return {
      verdict: VERDICT_TIERS.TRUE_LOW,
      tierCode: 'true-low',
      rationale: 'Deep discount (45%+) with clean price history',
      isInflated: false,
    };
  }

  if (baseline === VERDICT_TIERS.GOOD_DEAL) {
    return {
      verdict: VERDICT_TIERS.GOOD_DEAL,
      tierCode: 'good-deal',
      rationale: 'Solid seasonal discount (28%–44%)',
      isInflated: false,
    };
  }

  return {
    verdict: VERDICT_TIERS.ROUTINE_SALE,
    tierCode: 'routine-sale',
    rationale: 'Shallow discount under 28%',
    isInflated: false,
  };
}

/**
 * Calculates a composite deal score (0–100) based on verdict tier, discount depth, and dollar savings
 * @param {Object} deal
 * @param {string} verdict
 * @returns {number}
 */
export function calculateDealScore(deal, verdict) {
  const pct = Number(deal.discount_pct) || 0;
  const usual = Number(deal.usual_price) || 0;
  const sale = Number(deal.sale_price) || 0;
  const saved = Math.max(0, usual - sale);

  let tierPoints = 15;
  if (verdict === VERDICT_TIERS.TRUE_LOW) {
    tierPoints = 60;
  } else if (verdict === VERDICT_TIERS.GOOD_DEAL) {
    tierPoints = 40;
  } else if (verdict === VERDICT_TIERS.INFLATED_PRICE) {
    tierPoints = 10;
  }

  const pctPoints = Math.min(25, (pct / 68) * 25);
  const logSaved = Math.log10(Math.max(1, saved));
  const savedPoints = Math.min(15, (logSaved / 3.2) * 15);

  const rawScore = Math.round(tierPoints + pctPoints + savedPoints);
  return Math.max(0, Math.min(100, rawScore));
}

/**
 * Enhances raw deal record with computed fields
 * @param {Object} deal
 * @returns {Object}
 */
export function enhanceDeal(deal) {
  const judgment = judgeDeal(deal);
  const score = calculateDealScore(deal, judgment.verdict);
  const saleFormatted = Number(deal.sale_price).toFixed(2);
  const usualFormatted = Number(deal.usual_price).toFixed(2);
  const savedVal = deal.dollars_saved || (deal.usual_price - deal.sale_price);
  const savedFormatted = Number(savedVal).toFixed(2);

  return {
    ...deal,
    verdict: judgment.verdict,
    tierCode: judgment.tierCode,
    verdictRationale: judgment.rationale,
    isInflated: judgment.isInflated,
    score,
    saleFormatted,
    usualFormatted,
    savedFormatted,
  };
}

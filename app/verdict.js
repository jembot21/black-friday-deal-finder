export function getVerdict(deal) {
  const note = deal.signalNote.toLowerCase();
  const padded = /raised|soft|rarely charged|own former price|standing price|repeat low|usual holiday floor|reference prices differ|different reference|not a black-friday-exclusive|reliably fall further/.test(note);
  if (padded || (deal.discountPct >= 45 && deal.dollarsSaved < 50)) {
    return { tier: 'INFLATED', note: padded ? 'The advertised reference price needs context; judge this offer by its current price.' : 'A large percentage hides a modest dollar saving; compare the item on its sale price.' };
  }
  if (deal.isDirectStoreCheck && deal.discountPct >= 40 && deal.dollarsSaved >= 75) {
    return { tier: 'TRUE LOW', note: 'A substantial saving was confirmed directly on the retailer listing.' };
  }
  return { tier: 'FAIR PRICE', note: deal.isDirectStoreCheck ? 'The store price is confirmed; the saving is reasonable, not exceptional.' : 'A credible deal-source check supports the listed price; verify the final listing before buying.' };
}
export const inflatedCount = (deals) => deals.filter(d => getVerdict(d).tier === 'INFLATED').length;

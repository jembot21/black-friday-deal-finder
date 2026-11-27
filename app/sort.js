export const sortModes = [
  { value: 'savings', label: 'Biggest savings', compare: (a,b) => b.dollarsSaved - a.dollarsSaved },
  { value: 'discount', label: 'Biggest discount', compare: (a,b) => b.discountPct - a.discountPct },
  { value: 'price-asc', label: 'Price: low to high', compare: (a,b) => a.salePrice - b.salePrice },
  { value: 'price-desc', label: 'Price: high to low', compare: (a,b) => b.salePrice - a.salePrice }
];
export function sortDeals(deals, mode = 'savings') { return [...deals].sort((sortModes.find(x => x.value === mode) || sortModes[0]).compare); }

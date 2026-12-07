export const money = cents => '$' + (cents / 100).toFixed(2);
export const pctOff = (price, compareAt) => compareAt && compareAt > price
  ? Math.round((1 - price / compareAt) * 100)
  : null;
export const shortDate = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

'use strict';
// Last FBIL reference before the 27 December holdout. Always total the
// unrounded provider charges first, then convert once for presentation.
const benchmarkCost = (() => {
  const inrPerDollar = 92.8311;
  const toPaise = dollars => dollars * inrPerDollar * 100;
  const formatter = digits => new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
  const standard = formatter(2), fine = formatter(4);
  function display(dollars) {
    if (dollars == null || !Number.isFinite(dollars)) return '—';
    const value = toPaise(dollars);
    if (value > 0 && value < .0001) return '<0.0001 paise';
    const formatted = (value !== 0 && Math.abs(value) < .1 ? fine : standard).format(value);
    return formatted + (value === 1 ? ' paisa' : ' paise');
  }
  const source = 'https://data.indiadispatch.com/capital-markets/daily-benchmarks/fbil-usd-inr-reference-rate';
  const reference = 'FBIL reference rate, 24 Dec 2026';
  const rate = display(1) + ' per US dollar';
  const caption = '<a href="' + source + '" rel="noreferrer">' + reference + '</a> · ' + rate;
  // Monetary amounts in the index are previews. Never rewrite transcripts.
  const amounts = /(?:US\$|\$|₹|\b(?:USD|INR|Rs)\b\.?)\s*(\d[\d,]*(?:\.\d+)?)|\b(\d[\d,]*(?:\.\d+)?)\s*(?:rupees?|dollars?|INR|USD)\b/gi;
  function preview(text) {
    return text.replace(amounts,(amount,prefixValue,suffixValue)=>{
      const n=Number((prefixValue||suffixValue).replaceAll(',',''));
      if(!Number.isFinite(n))return amount;
      return /USD|\$|dollar/i.test(amount)?display(n):standard.format(n*100)+' paise';
    });
  }
  return Object.freeze({toPaise, display, caption, preview});
})();
document.addEventListener('DOMContentLoaded', () => {
  const note = document.querySelector('[data-cost-source]');
  if (note) note.innerHTML = benchmarkCost.caption;
});

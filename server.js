const express = require('express');
const cors = require('cors');
const yahooFinance = require('yahoo-finance2').default;
 
const app = express();
app.use(cors());
app.use(express.json());
 
const SYMBOLS = [
  'RELIANCE','TCS','INFY','HDFCBANK','ICICIBANK',
  'BAJFINANCE','WIPRO','HCLTECH','KOTAKBANK','LT',
  'AXISBANK','SUNPHARMA','TATAMOTORS','MARUTI','TITAN',
  'ADANIENT','NTPC','POWERGRID','ITC','SBIN','ONGC',
  'DRREDDY','CIPLA','TATAPOWER','ZOMATO','NESTLEIND',
  'HINDUNILVR','DIXON','DMART','TATASTEEL','JSWSTEEL',
  'HINDALCO','COALINDIA','TECHM','BAJAJ-AUTO','BRITANNIA',
  'DABUR','MARICO','ASIANPAINT','BERGEPAINT','PIDILITIND',
  'TATACONSUM','GODREJCP','INDUSINDBK','PNB','CANBK',
  'BANDHANBNK','GRASIM','ULTRACEMCO','MPHASIS',
];
 
let cache = { data: null, lastFetched: null };
const CACHE_DURATION = 60000;
 
function formatVol(v) {
  if (!v) return '—';
  if (v >= 10000000) return (v / 10000000).toFixed(1) + 'Cr';
  if (v >= 100000) return (v / 100000).toFixed(1) + 'L';
  return v.toString();
}
 
function formatMcap(v) {
  if (!v) return '—';
  if (v >= 1000000000000) return '₹' + (v / 1000000000000).toFixed(1) + 'T';
  if (v >= 10000000) return '₹' + (v / 10000000).toFixed(0) + 'Cr';
  return '₹' + v;
}
 
async function fetchQuotes(symbols) {
  const yahooSymbols = symbols.map(s => `${s}.NS`);
  const results = [];
  for (const sym of yahooSymbols) {
    try {
      const q = await yahooFinance.quote(sym);
      results.push({
        sym: sym.replace('.NS', ''),
        price: parseFloat((q.regularMarketPrice || 0).toFixed(2)),
        chg: parseFloat((q.regularMarketChangePercent || 0).toFixed(2)),
        high: parseFloat((q.regularMarketDayHigh || 0).toFixed(2)),
        low: parseFloat((q.regularMarketDayLow || 0).toFixed(2)),
        vol: formatVol(q.regularMarketVolume),
        mcap: formatMcap(q.marketCap),
      });
    } catch (e) {
      console.log(`Skipping ${sym}:`, e.message);
    }
  }
  return results;
}
 
app.get('/quotes', async (req, res) => {
  try {
    const now = Date.now();
    if (cache.data && cache.lastFetched && (now - cache.lastFetched) < CACHE_DURATION) {
      return res.json({ status: 'ok', source: 'cache', data: cache.data });
    }
    const data = await fetchQuotes(SYMBOLS);
    cache.data = data;
    cache.lastFetched = now;
    res.json({ status: 'ok', source: 'live', data });
  } catch (err) {
    console.error('Error:', err.message);
    if (cache.data) return res.json({ status: 'ok', source: 'stale-cache', data: cache.data });
    res.status(500).json({ status: 'error', message: 'Could not fetch data' });
  }
});
 
app.get('/quote/:symbol', async (req, res) => {
  try {
    const sym = req.params.symbol.toUpperCase();
    const data = await fetchQuotes([sym]);
    if (!data.length) return res.status(404).json({ status: 'error', message: 'Symbol not found' });
    res.json({ status: 'ok', data: data[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});
 
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend running!' });
});
 
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
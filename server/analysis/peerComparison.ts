import type { IndianCompanyListing, PeerComparisonRow } from '../types.ts';
import { getRawFundamentalsAndStatements, getStockQuote } from '../services/marketDataService.ts';
import { getListingBySymbol } from '../services/nseCatalogue.ts';
import { CACHE_TTL, marketCache } from '../utils/cache.ts';

export async function getPeerComparison(
  targetListing: IndianCompanyListing
): Promise<PeerComparisonRow[]> {
  const cacheKey = `peers:${targetListing.nseSymbol}`;
  const cached = marketCache.get<PeerComparisonRow[]>(cacheKey);
  if (cached) return cached.value;

  const peerListings: IndianCompanyListing[] = [targetListing];
  for (const sym of targetListing.peers.slice(0, 4)) {
    if (sym === targetListing.nseSymbol) continue;
    const found = getListingBySymbol(sym);
    if (found && !peerListings.some((p) => p.nseSymbol === found.nseSymbol)) {
      peerListings.push(found);
    }
  }

  const rows: PeerComparisonRow[] = await Promise.all(
    peerListings.map(async (item): Promise<PeerComparisonRow> => {
      try {
        const peerExchange: 'NSE' | 'BSE' = item.exchangeSupported.includes('NSE') ? 'NSE' : 'BSE';
        const [quote, fundData] = await Promise.all([
          getStockQuote(item, peerExchange),
          getRawFundamentalsAndStatements(item),
        ]);
        const f = fundData.fundamentals;
        return {
          symbol: item.nseSymbol,
          companyName: item.shortName,
          sector: item.sector,
          currentPrice: quote.currentPrice ?? f.currentPrice,
          marketCap: f.marketCap,
          peRatio: f.trailingPE,
          dividendYieldPct: f.dividendYieldPct,
          roePct: f.roePct,
          rocePct: f.rocePct,
          revenueGrowthPct: f.revenueGrowthPct,
          netProfitGrowthPct: f.netProfitGrowthPct,
          debtToEquity: f.debtToEquity,
          operatingMarginPct: f.operatingMarginPct,
          peerRank: null,
          compositeMetricScore: computePeerComposite(item, f),
          isTarget: item.nseSymbol === targetListing.nseSymbol,
        };
      } catch {
        return {
          symbol: item.nseSymbol,
          companyName: item.shortName,
          sector: item.sector,
          currentPrice: null,
          marketCap: null,
          peRatio: null,
          dividendYieldPct: null,
          roePct: null,
          rocePct: null,
          revenueGrowthPct: null,
          netProfitGrowthPct: null,
          debtToEquity: null,
          operatingMarginPct: null,
          peerRank: null,
          compositeMetricScore: null,
          isTarget: item.nseSymbol === targetListing.nseSymbol,
        };
      }
    })
  );

  // Rank peers based on comparable composite metric score (higher is stronger)
  const ranked = [...rows]
    .filter((r) => r.compositeMetricScore !== null)
    .sort((a, b) => (b.compositeMetricScore ?? 0) - (a.compositeMetricScore ?? 0));

  ranked.forEach((r, idx) => {
    r.peerRank = idx + 1;
  });

  marketCache.set(cacheKey, rows, CACHE_TTL.PEERS);
  return rows;
}

function computePeerComposite(
  listing: IndianCompanyListing,
  f: {
    roePct: number | null;
    rocePct: number | null;
    operatingMarginPct: number | null;
    revenueGrowthPct: number | null;
    trailingPE: number | null;
    debtToEquity: number | null;
  }
): number | null {
  const parts: number[] = [];
  if (f.roePct !== null) parts.push(Math.min(100, Math.max(0, f.roePct * 3)));
  if (f.rocePct !== null) parts.push(Math.min(100, Math.max(0, f.rocePct * 2.5)));
  if (f.operatingMarginPct !== null) parts.push(Math.min(100, Math.max(0, f.operatingMarginPct * 2.5)));
  if (f.revenueGrowthPct !== null) parts.push(Math.min(100, Math.max(0, 50 + f.revenueGrowthPct * 2)));
  if (f.trailingPE !== null && f.trailingPE > 0) {
    const targetPe = listing.sector === 'FMCG' ? 40 : listing.sector === 'Banking & Finance' ? 18 : 26;
    parts.push(Math.min(100, Math.max(15, 100 - Math.abs(f.trailingPE - targetPe) * 1.5)));
  }
  if (f.debtToEquity !== null && listing.sector !== 'Banking & Finance') {
    parts.push(Math.max(10, 100 - f.debtToEquity * 40));
  }
  if (parts.length < 2) return null;
  return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);
}

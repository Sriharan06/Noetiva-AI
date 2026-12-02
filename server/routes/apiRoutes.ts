import { Router } from 'express';
import { analyzeFundamentals } from '../analysis/fundamental.ts';
import { getPeerComparison } from '../analysis/peerComparison.ts';
import { buildRecommendation } from '../analysis/recommendation.ts';
import { calculateDeterministicScores } from '../analysis/scoring.ts';
import { analyzeTechnicals } from '../analysis/technical.ts';
import {
  generateGeminiExplanation,
  getCachedGeminiExplanation,
} from '../services/geminiService.ts';
import {
  getBatchStockQuotes,
  getIndianMarketIndices,
  getRawFundamentalsAndStatements,
  getStockHistory,
  getStockNews,
  getStockQuote,
} from '../services/marketDataService.ts';
import {
  ensureIndianDirectoryLoaded,
  getCatalogueCount,
  getDirectoryListings,
  getListingBySymbol,
  NSE_BSE_CATALOGUE,
  searchIndianListingsAsync,
  validateIndianListing,
  validateIndianListingAsync,
} from '../services/nseCatalogue.ts';
import type { CompleteStockAnalysis, OHLCVBar, StockQuote } from '../types.ts';

export const apiRouter = Router();

function withSoftTimeout<T>(promise: Promise<T>, fallback: T, ms: number): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function toIstDateString(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function syncBarsWithLiveQuote(bars: OHLCVBar[], quote: StockQuote): OHLCVBar[] {
  const livePrice = quote.currentPrice;
  if (livePrice === null || !Number.isFinite(livePrice) || bars.length === 0) {
    return bars;
  }

  const cloned = bars.map((b) => ({ ...b }));
  const lastBar = cloned[cloned.length - 1];
  const tradingDate = new Date(quote.freshness.tradingTimestampIso);
  const quoteTsSec = Number.isFinite(tradingDate.getTime())
    ? Math.floor(tradingDate.getTime() / 1000)
    : Math.floor(Date.now() / 1000);
  const quoteIstDate = toIstDateString(new Date(quoteTsSec * 1000));
  const lastBarIstDate = toIstDateString(new Date(lastBar.timestamp * 1000));

  const liveHigh =
    quote.dayHigh !== null && Number.isFinite(quote.dayHigh)
      ? Math.max(quote.dayHigh, livePrice)
      : livePrice;
  const liveLow =
    quote.dayLow !== null && Number.isFinite(quote.dayLow)
      ? Math.min(quote.dayLow, livePrice)
      : livePrice;
  const liveVol =
    quote.volume !== null && Number.isFinite(quote.volume) && quote.volume > 0
      ? quote.volume
      : lastBar.volume;

  if (quoteIstDate > lastBarIstDate) {
    cloned.push({
      date: quoteIstDate,
      timestamp: quoteTsSec,
      open: Number((quote.previousClose ?? livePrice).toFixed(2)),
      high: Number(liveHigh.toFixed(2)),
      low: Number(liveLow.toFixed(2)),
      close: Number(livePrice.toFixed(2)),
      volume: liveVol,
    });
  } else {
    lastBar.close = Number(livePrice.toFixed(2));
    lastBar.high = Number(Math.max(lastBar.high, liveHigh).toFixed(2));
    lastBar.low = Number(Math.min(lastBar.low, liveLow).toFixed(2));
    lastBar.volume = Math.max(lastBar.volume, liveVol);
  }

  return cloned;
}

async function buildCompleteAnalysis(
  symbol: string,
  options?: {
    fundamentalWeight?: number;
    technicalWeight?: number;
    buyMin?: number;
    holdMin?: number;
    forceRefresh?: boolean;
  }
): Promise<{ listingValid: boolean; error?: string; analysis?: CompleteStockAnalysis }> {
  const validation = await validateIndianListingAsync(symbol);
  if (!validation.valid || !validation.listing) {
    return { listingValid: false, error: validation.error };
  }

  const listing = validation.listing;
  const primaryExchange: 'NSE' | 'BSE' = listing.exchangeSupported.includes('NSE')
    ? 'NSE'
    : 'BSE';

  const [histResult, quote, fundData, peers, news] = await Promise.all([
    getStockHistory(listing, '1y', primaryExchange),
    getStockQuote(listing, primaryExchange, Boolean(options?.forceRefresh)),
    getRawFundamentalsAndStatements(listing),
    withSoftTimeout(getPeerComparison(listing), [], 3500),
    withSoftTimeout(getStockNews(listing), [], 2500),
  ]);

  if (quote.currentPrice === null && fundData.fundamentals.currentPrice !== null) {
    quote.currentPrice = fundData.fundamentals.currentPrice;
  }
  if (quote.marketCap === null && fundData.fundamentals.marketCap !== null) {
    quote.marketCap = fundData.fundamentals.marketCap;
  }

  const liveBars = syncBarsWithLiveQuote(histResult.bars, quote);
  const fundamentals = analyzeFundamentals(listing, quote, fundData.fundamentals);
  const technicals = analyzeTechnicals(liveBars);
  const scores = calculateDeterministicScores(
    fundamentals,
    technicals,
    {
      fundamentalWeight: options?.fundamentalWeight,
      technicalWeight: options?.technicalWeight,
    },
    {
      buyMin: options?.buyMin,
      holdMin: options?.holdMin,
    },
    {
      quote,
      news,
    }
  );

  const recommendation = buildRecommendation({
    listing,
    quote,
    rawFundamentals: fundData.fundamentals,
    fundamentals,
    technicals,
    scores,
    bars: liveBars,
  });

  const cachedAi = getCachedGeminiExplanation(
    listing.nseSymbol,
    scores.weights.fundamentalWeight,
    scores.weights.technicalWeight
  );

  const analysisPayload: CompleteStockAnalysis = {
    listing,
    quote,
    rawFundamentals: fundData.fundamentals,
    statements: fundData.statements,
    fundamentals,
    technicals,
    recommendation,
    peers,
    news,
    initialHistory: {
      bars: liveBars,
      rangeNote: histResult.rangeNote,
      provider: histResult.provider,
    },
    ...(cachedAi ? { aiExplanation: cachedAi } : {}),
  };

  return {
    listingValid: true,
    analysis: analysisPayload,
  };
}

apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Noetiva AI API',
    exchanges: ['NSE', 'BSE'],
    catalogueCount: getCatalogueCount(),
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/stocks/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const { results, rejectedReason } = await searchIndianListingsAsync(q);
  res.json({
    query: q,
    results,
    rejectedReason: rejectedReason || null,
  });
});

apiRouter.get('/market/directory', async (req, res) => {
  try {
    await ensureIndianDirectoryLoaded();
    const scope = req.query.scope === 'all' ? 'all' : 'nifty500';
    const sector = typeof req.query.sector === 'string' ? req.query.sector : '';
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 25;

    const payload = getDirectoryListings({ scope, sector, q, page, limit });
    res.json(payload);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Unable to load NSE/BSE company directory' });
  }
});

apiRouter.get('/market/quotes', async (req, res) => {
  try {
    await ensureIndianDirectoryLoaded();
    const rawSymbols = typeof req.query.symbols === 'string' ? req.query.symbols : '';
    const symbols = rawSymbols
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 50);

    const listings = symbols
      .map((sym) => ({ sym, listing: getListingBySymbol(sym) }))
      .filter((entry): entry is { sym: string; listing: NonNullable<typeof entry.listing> } =>
        Boolean(entry.listing)
      );

    const forceRefresh = req.query.refresh === '1';
    const quoteMap = await getBatchStockQuotes(
      listings.map((l) => l.listing),
      forceRefresh,
      6
    );

    const payload: Record<string, unknown> = {};
    for (const sym of symbols) {
      const listing = getListingBySymbol(sym);
      const quote = listing ? quoteMap.get(listing.nseSymbol) : undefined;
      payload[sym] = quote
        ? {
            currentPrice: quote.currentPrice,
            priceChange: quote.priceChange,
            percentChange: quote.percentChange,
            previousClose: quote.previousClose,
            exchange: quote.exchange,
            tradingDateIst: quote.freshness.tradingDateIst,
            freshnessLabel: quote.freshness.freshnessLabel,
            provider: quote.freshness.provider,
          }
        : null;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      quotes: payload,
      fetchedAtIso: new Date().toISOString(),
    });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Unable to fetch batch market quotes' });
  }
});

apiRouter.get('/market/overview', async (_req, res) => {
  try {
    const [indices, topStocks] = await Promise.all([
      getIndianMarketIndices(),
      Promise.all(
        ['WIPRO', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'RELIANCE', 'TMPV', 'ITC', 'LT', 'SUNPHARMA'].map(
          async (sym) => {
            const v = validateIndianListing(sym);
            if (!v.listing) return null;
            try {
              const quote = await getStockQuote(v.listing, 'NSE');
              return { listing: v.listing, quote };
            } catch {
              return { listing: v.listing, quote: null };
            }
          }
        )
      ),
    ]);

    res.json({
      indices,
      constituents: topStocks.filter(Boolean),
      catalogue: NSE_BSE_CATALOGUE,
    });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Unable to load Indian market overview' });
  }
});

apiRouter.get('/stocks/:symbol/quote', async (req, res) => {
  const validation = await validateIndianListingAsync(req.params.symbol);
  if (!validation.valid || !validation.listing) {
    return res.status(404).json({ error: validation.error });
  }
  const exchange = req.query.exchange === 'BSE' ? 'BSE' : 'NSE';
  try {
    const quote = await getStockQuote(validation.listing, exchange, req.query.refresh === '1');
    res.setHeader('Cache-Control', 'no-store');
    res.json({ listing: validation.listing, quote });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Failed to retrieve quote' });
  }
});

apiRouter.get('/stocks/:symbol/history', async (req, res) => {
  const validation = await validateIndianListingAsync(req.params.symbol);
  if (!validation.valid || !validation.listing) {
    return res.status(404).json({ error: validation.error });
  }
  const range = typeof req.query.range === 'string' ? req.query.range : '1y';
  const exchange = req.query.exchange === 'BSE' ? 'BSE' : 'NSE';
  try {
    const history = await getStockHistory(validation.listing, range, exchange);
    res.json(history);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Failed to retrieve historical price series' });
  }
});

apiRouter.get('/stocks/:symbol/fundamentals', async (req, res) => {
  const validation = await validateIndianListingAsync(req.params.symbol);
  if (!validation.valid || !validation.listing) {
    return res.status(404).json({ error: validation.error });
  }
  try {
    const [quote, fundData] = await Promise.all([
      getStockQuote(validation.listing, 'NSE'),
      getRawFundamentalsAndStatements(validation.listing),
    ]);
    const result = analyzeFundamentals(validation.listing, quote, fundData.fundamentals);
    res.json(result);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Failed to evaluate fundamentals' });
  }
});

apiRouter.get('/stocks/:symbol/statements', async (req, res) => {
  const validation = await validateIndianListingAsync(req.params.symbol);
  if (!validation.valid || !validation.listing) {
    return res.status(404).json({ error: validation.error });
  }
  try {
    const fundData = await getRawFundamentalsAndStatements(validation.listing);
    res.json(fundData.statements);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Failed to retrieve financial statements' });
  }
});

apiRouter.get('/stocks/:symbol/technical', async (req, res) => {
  const validation = await validateIndianListingAsync(req.params.symbol);
  if (!validation.valid || !validation.listing) {
    return res.status(404).json({ error: validation.error });
  }
  try {
    const history = await getStockHistory(validation.listing, '1y', 'NSE');
    const technicals = analyzeTechnicals(history.bars);
    res.json(technicals);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Failed to compute technical indicators' });
  }
});

apiRouter.get('/stocks/:symbol/peers', async (req, res) => {
  const validation = await validateIndianListingAsync(req.params.symbol);
  if (!validation.valid || !validation.listing) {
    return res.status(404).json({ error: validation.error });
  }
  try {
    const peers = await getPeerComparison(validation.listing);
    res.json({ peers });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Failed to fetch peer comparison' });
  }
});

apiRouter.get('/stocks/:symbol/news', async (req, res) => {
  const validation = await validateIndianListingAsync(req.params.symbol);
  if (!validation.valid || !validation.listing) {
    return res.status(404).json({ error: validation.error });
  }
  try {
    const news = await getStockNews(validation.listing);
    res.json({ news });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Failed to fetch company news' });
  }
});

apiRouter.get('/stocks/:symbol/analysis', async (req, res) => {
  const fw = req.query.fundamentalWeight ? Number(req.query.fundamentalWeight) : undefined;
  const tw = req.query.technicalWeight ? Number(req.query.technicalWeight) : undefined;
  const buyMin = req.query.buyMin ? Number(req.query.buyMin) : undefined;
  const holdMin = req.query.holdMin ? Number(req.query.holdMin) : undefined;
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

  try {
    const outcome = await buildCompleteAnalysis(req.params.symbol, {
      fundamentalWeight: Number.isFinite(fw) ? fw : undefined,
      technicalWeight: Number.isFinite(tw) ? tw : undefined,
      buyMin: Number.isFinite(buyMin) ? buyMin : undefined,
      holdMin: Number.isFinite(holdMin) ? holdMin : undefined,
      forceRefresh,
    });
    if (!outcome.listingValid || !outcome.analysis) {
      return res.status(404).json({ error: outcome.error });
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(outcome.analysis);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Failed to execute stock analysis' });
  }
});

// Server-authoritative AI explanation: ignores any client-submitted scores/verdicts
apiRouter.post('/ai/explain', async (req, res) => {
  const symbol = typeof req.body?.symbol === 'string' ? req.body.symbol : '';
  const fw = typeof req.body?.fundamentalWeight === 'number' ? req.body.fundamentalWeight : undefined;
  const tw = typeof req.body?.technicalWeight === 'number' ? req.body.technicalWeight : undefined;
  const forceRefresh = Boolean(req.body?.forceRefresh);

  if (!symbol) {
    return res.status(400).json({ error: 'Stock symbol is required.' });
  }

  try {
    const outcome = await buildCompleteAnalysis(symbol, {
      fundamentalWeight: fw,
      technicalWeight: tw,
    });
    if (!outcome.listingValid || !outcome.analysis) {
      return res.status(404).json({ error: outcome.error });
    }
    const explanation = await generateGeminiExplanation(outcome.analysis, { forceRefresh });
    res.json(explanation);
  } catch (err: any) {
    res.status(500).json({
      available: false,
      model: 'gemini-4-hydrogen',
      generatedAtIso: new Date().toISOString(),
      error: err?.message || 'Unable to generate AI explanation.',
    });
  }
});

import {
  BatchQuoteSummary,
  CompleteStockAnalysis,
  GeminiExplanationPayload,
  IndianCompanyListing,
  MarketDirectoryResponse,
  OHLCVBar,
} from '../types/stock.ts';

async function requestJson<T>(url: string, init?: RequestInit, retries = 1): Promise<T> {
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      if (retries > 0 && !init?.signal?.aborted && (res.status >= 500 || res.status === 0)) {
        await new Promise((r) => setTimeout(r, 350));
        return requestJson<T>(url, init, retries - 1);
      }
      throw new Error(`Unexpected response from server (${res.status})`);
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error((data as { error?: string })?.error || `Request failed (${res.status})`);
    }
    return data as T;
  } catch (err) {
    if (init?.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw err;
    }
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, 350));
      return requestJson<T>(url, init, retries - 1);
    }
    throw err;
  }
}

export const api = {
  searchStocks(
    query: string,
    signal?: AbortSignal
  ): Promise<{
    query: string;
    results: IndianCompanyListing[];
    rejectedReason: string | null;
  }> {
    return requestJson(`/api/stocks/search?q=${encodeURIComponent(query)}`, { signal });
  },

  getCompleteAnalysis(
    symbol: string,
    weights?: { fundamentalWeight?: number; technicalWeight?: number; refresh?: boolean },
    signal?: AbortSignal
  ): Promise<CompleteStockAnalysis> {
    const params = new URLSearchParams();
    if (weights?.fundamentalWeight !== undefined) {
      params.set('fundamentalWeight', String(weights.fundamentalWeight));
    }
    if (weights?.technicalWeight !== undefined) {
      params.set('technicalWeight', String(weights.technicalWeight));
    }
    if (weights?.refresh) {
      params.set('refresh', '1');
    }
    const qs = params.toString();
    return requestJson(`/api/stocks/${encodeURIComponent(symbol)}/analysis${qs ? `?${qs}` : ''}`, {
      signal,
    });
  },

  getStockHistory(
    symbol: string,
    range: string,
    exchange: 'NSE' | 'BSE' = 'NSE',
    signal?: AbortSignal
  ): Promise<{
    bars: OHLCVBar[];
    requestedRange: string;
    rangeNote: string | null;
    provider: string;
    cacheHit: boolean;
  }> {
    return requestJson(
      `/api/stocks/${encodeURIComponent(symbol)}/history?range=${encodeURIComponent(
        range
      )}&exchange=${exchange}`,
      { signal }
    );
  },

  getMarketDirectory(
    params: {
      scope?: 'nifty500' | 'all';
      sector?: string;
      q?: string;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal
  ): Promise<MarketDirectoryResponse> {
    const qs = new URLSearchParams();
    if (params.scope) qs.set('scope', params.scope);
    if (params.sector && params.sector !== 'All') qs.set('sector', params.sector);
    if (params.q) qs.set('q', params.q);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return requestJson(`/api/market/directory?${qs.toString()}`, { signal });
  },

  getBatchQuotes(
    symbols: string[],
    refresh = false,
    signal?: AbortSignal
  ): Promise<{ quotes: Record<string, BatchQuoteSummary | null>; fetchedAtIso: string }> {
    const qs = new URLSearchParams();
    qs.set('symbols', symbols.join(','));
    if (refresh) qs.set('refresh', '1');
    return requestJson(`/api/market/quotes?${qs.toString()}`, { signal });
  },

  getAIExplanation(
    symbol: string,
    weights?: { fundamentalWeight?: number; technicalWeight?: number; forceRefresh?: boolean },
    signal?: AbortSignal
  ): Promise<GeminiExplanationPayload> {
    return requestJson('/api/ai/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        symbol,
        fundamentalWeight: weights?.fundamentalWeight,
        technicalWeight: weights?.technicalWeight,
        forceRefresh: weights?.forceRefresh,
      }),
    });
  },
};

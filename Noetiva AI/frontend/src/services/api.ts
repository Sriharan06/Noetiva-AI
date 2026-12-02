export interface CompanyListing {
  symbol: string;
  name: string;
  exchange: string;
  bse_code: string;
  sector: string;
  industry: string;
  alpha_vantage_symbol: string;
  website: string;
}

export interface QuoteData {
  symbol: string;
  alpha_vantage_symbol: string;
  price: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  previous_close: number | null;
  change: number | null;
  change_percent: number | null;
  volume: number | null;
  latest_trading_day: string | null;
  currency: string;
  data_source: string;
  freshness_status: string;
  fetched_at: string;
}

export interface OHLCVBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface FundamentalMetric {
  key: string;
  name: string;
  value: number | null;
  display_value: string;
  unit: string;
  formula: string;
  benchmark: string;
  period: string;
  positive_rule: string;
  status: "positive" | "negative" | "neutral" | "unavailable";
  interpretation: string;
  source: string;
}

export interface TechnicalIndicator {
  name: string;
  value: number | null;
  display_value: string;
  signal: "bullish" | "bearish" | "neutral" | "unavailable";
  interpretation: string;
}

export interface NewsArticle {
  title: string;
  publisher: string;
  url: string;
  published_at: string;
  summary: string;
  sentiment: string;
}

export interface ReportHistoryItem {
  id: number;
  symbol: string;
  company_name: string;
  sector: string;
  verdict: "BUY" | "HOLD" | "AVOID" | "INSUFFICIENT DATA";
  overall_score: number;
  price_at_verdict: number | null;
  rationale: string;
  created_at: string;
}

export interface StockAnalysisPayload {
  company: CompanyListing;
  quote: QuoteData;
  fundamentals: {
    metrics: FundamentalMetric[];
    available_count: number;
    total_count: number;
    overview_cards: Record<string, number | null>;
    annual_statements: Array<Record<string, string>>;
  };
  technicals: {
    available_bars: number;
    latest_close?: number;
    week_52_high?: number;
    week_52_low?: number;
    indicators: TechnicalIndicator[];
    chart_overlays: Record<string, number | null>;
  };
  scoring: {
    overall_score: number;
    fundamental_score: number;
    technical_score: number;
    fundamental_weight: number;
    technical_weight: number;
    data_coverage: number;
    fundamental_coverage: number;
    technical_coverage: number;
  };
  recommendation: {
    verdict: "BUY" | "HOLD" | "AVOID" | "INSUFFICIENT DATA";
    decision_headline: string;
    decision_reasons: string[];
    confidence: string;
    summary: string;
    pros: string[];
    cons: string[];
    risks: Array<{ category: string; severity: string; detail: string }>;
  };
  peers: CompanyListing[];
  news: NewsArticle[];
  history: OHLCVBar[];
}

export interface GeminiInsightResponse {
  model: string;
  grounded: boolean;
  analysis: {
    executive_summary: string;
    business_profile: string;
    fundamental_assessment: string;
    technical_assessment: string;
    risk_summary: string;
    key_strengths: string[];
    key_risks: string[];
    investor_suitability: string;
    verdict_rationale: string;
  };
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errJson = await response.json();
      detail = errJson.detail || errJson.error || detail;
    } catch {
      // ignore non-json errors
    }
    throw new Error(detail);
  }

  return response.json() as Promise<T>;
}

export async function searchStocks(
  query: string,
  signal?: AbortSignal
): Promise<CompanyListing[]> {
  const data = await apiFetch<{ results: CompanyListing[] }>(
    `/api/stocks/search?q=${encodeURIComponent(query)}`,
    { signal }
  );
  return data.results;
}

export async function fetchStockAnalysis(
  symbol: string,
  fundamentalWeight = 0.6,
  technicalWeight = 0.4,
  refresh = false,
  signal?: AbortSignal
): Promise<StockAnalysisPayload> {
  return apiFetch<StockAnalysisPayload>(
    `/api/stocks/${encodeURIComponent(symbol)}/analysis?fundamental_weight=${fundamentalWeight}&technical_weight=${technicalWeight}&refresh=${refresh ? "true" : "false"}`,
    { signal }
  );
}

export async function fetchStockHistory(
  symbol: string,
  range: "1M" | "6M" | "1Y" | "3Y" | "5Y" | "10Y" | "MAX"
): Promise<{
  symbol: string;
  range: string;
  partial_history: boolean;
  available_bars: number;
  source: string;
  bars: OHLCVBar[];
}> {
  return apiFetch(
    `/api/stocks/${encodeURIComponent(symbol)}/history?range=${range}`
  );
}

export async function fetchAIExplanation(
  symbol: string,
  fundamentalWeight = 0.6,
  technicalWeight = 0.4,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<GeminiInsightResponse> {
  return apiFetch<GeminiInsightResponse>("/api/ai/explain", {
    method: "POST",
    signal,
    body: JSON.stringify({
      symbol,
      fundamental_weight: fundamentalWeight,
      technical_weight: technicalWeight,
      force_refresh: forceRefresh,
    }),
  });
}

export async function fetchRecentReports(limit = 30): Promise<ReportHistoryItem[]> {
  const data = await apiFetch<{ reports: ReportHistoryItem[] }>(
    `/api/stocks/reports/history?limit=${limit}`
  );
  return data.reports;
}

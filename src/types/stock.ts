export type RecommendationVerdict = 'BUY' | 'HOLD' | 'AVOID' | 'INSUFFICIENT DATA';
export type SignalStatus = 'Positive' | 'Negative' | 'Neutral' | 'N/A';
export type TechnicalSignal = 'Bullish' | 'Bearish' | 'Neutral' | 'Insufficient Data';

export type NavSection =
  | 'home'
  | 'dashboard'
  | 'analysis'
  | 'reports'
  | 'about';

export interface IndianCompanyListing {
  nseSymbol: string;
  bseCode: string;
  isin: string;
  companyName: string;
  shortName: string;
  sector: string;
  industry: string;
  website: string;
  faceValue: number;
  peers: string[];
  exchangeSupported: ('NSE' | 'BSE')[];
  isNifty500?: boolean;
}

export interface MarketDirectoryResponse {
  items: IndianCompanyListing[];
  totalFiltered: number;
  totalCatalogueCount: number;
  nifty500Count: number;
  page: number;
  limit: number;
  totalPages: number;
  sectors: Array<{ sector: string; count: number }>;
}

export interface BatchQuoteSummary {
  currentPrice: number | null;
  priceChange: number | null;
  percentChange: number | null;
  previousClose: number | null;
  exchange: string;
  tradingDateIst: string;
  freshnessLabel: string;
  provider: string;
}

export interface OHLCVBar {
  date: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  adjClose?: number;
}

export interface MarketFreshness {
  provider: string;
  fallbackUsed: boolean;
  freshnessLabel: string;
  tradingTimestampIso: string;
  tradingDateIst: string;
  fetchedAtIso: string;
  cacheHit: boolean;
  cacheTtlSeconds: number;
  disclaimer: string;
}

export interface StockQuote {
  symbol: string;
  bseCode: string;
  companyName: string;
  exchange: 'NSE' | 'BSE';
  currency: 'INR';
  currentPrice: number | null;
  previousClose: number | null;
  priceChange: number | null;
  percentChange: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  volume: number | null;
  marketCap: number | null;
  freshness: MarketFreshness;
}

export interface FinancialStatementPeriod {
  periodEnd: string;
  totalRevenue: number | null;
  grossProfit: number | null;
  operatingIncome: number | null;
  ebit: number | null;
  netIncome: number | null;
  totalAssets: number | null;
  totalLiabilities: number | null;
  totalEquity: number | null;
  totalDebt: number | null;
  cashAndEquivalents: number | null;
  operatingCashFlow: number | null;
  capitalExpenditures: number | null;
  freeCashFlow: number | null;
}

export interface FundamentalMetricItem {
  id: string;
  name: string;
  value: number | null;
  formattedValue: string;
  unit: string;
  formula: string;
  benchmarkLabel: string;
  status: SignalStatus;
  interpretation: string;
  period: string;
  source: string;
  scoreContribution: number | null;
}

export interface FundamentalAnalysisResult {
  metrics: FundamentalMetricItem[];
  overviewCards: {
    marketCap: string;
    currentPrice: string;
    highLow52W: string;
    stockPE: string;
    bookValue: string;
    dividendYield: string;
    roce: string;
    roe: string;
    faceValue: string;
    debtToEquity: string;
  };
  availableCount: number;
  totalCount: number;
  sectorBenchmarkProfile: string;
}

export interface TechnicalIndicatorItem {
  id: string;
  name: string;
  value: number | null;
  formattedValue: string;
  secondaryValue?: string;
  period: string;
  signal: TechnicalSignal;
  interpretation: string;
  requiredBars: number;
  availableBars: number;
  sufficientData: boolean;
}

export interface TechnicalAnalysisResult {
  indicators: TechnicalIndicatorItem[];
  availableCount: number;
  totalCount: number;
  tradingDaysAvailable: number;
  chartSeries: Array<{
    date: string;
    close: number;
    sma20: number | null;
    sma50: number | null;
    sma200: number | null;
    rsi14: number | null;
    macd: number | null;
    macdSignal: number | null;
    macdHist: number | null;
    bbUpper: number | null;
    bbLower: number | null;
  }>;
}

export interface ScoreFormulaSummary {
  fundamentalFormula: string;
  technicalFormula: string;
  sentimentFormula: string;
  overallFormula: string;
  confidenceFormula: string;
  effectiveFundamentalPct: number;
  effectiveTechnicalPct: number;
  effectiveSentimentPct: number;
  guardrailAdjustment: number;
}

export interface ScoreBreakdown {
  fundamentalScore: number;
  technicalScore: number;
  marketSentimentScore?: number;
  marketSentimentLabel?: 'Bullish' | 'Neutral' | 'Bearish';
  overallScore: number;
  dataCoverageScore: number;
  recommendationConfidence: number;
  weights: {
    fundamentalWeight: number;
    technicalWeight: number;
  };
  thresholds: {
    buyMin: number;
    holdMin: number;
    minDataCoverage: number;
  };
  fundamentalFactorsCount: number;
  technicalFactorsCount: number;
  formulaSummary?: ScoreFormulaSummary;
}

export interface InsightItem {
  title: string;
  detail: string;
  metricRef: string;
}

export interface RiskItem {
  category: string;
  severity: 'High' | 'Moderate' | 'Low';
  description: string;
}

export interface QuantitativeForecast {
  horizonLabel: string;
  trendDirection: 'Bullish Upside' | 'Sideways / Consolidation' | 'Bearish Downside Risk';
  projectedRangeLow: number | null;
  projectedRangeHigh: number | null;
  projectedTargetPrice: number | null;
  impliedUpsidePct: number | null;
  supportLevel: number | null;
  resistanceLevel: number | null;
  valuationSignal: 'Undervalued' | 'Fairly Valued' | 'Overvalued' | 'N/A';
  summary: string;
}

export interface ForwardOutlook {
  direction: 'Bullish' | 'Neutral / Sideways' | 'Bearish';
  horizonLabel: string;
  expectedReturnMinPct: number;
  expectedReturnMaxPct: number;
  projectedLow: number | null;
  projectedHigh: number | null;
  keySupport: number | null;
  keyResistance: number | null;
  valuationSignal: 'Undervalued' | 'Fairly Valued' | 'Overvalued' | 'N/A';
  trendSummary: string;
  disclaimer: string;
}

export interface RecommendationResult {
  verdict: RecommendationVerdict;
  decisionHeadline: string;
  decisionReasons: string[];
  overriddenByDataCoverage: boolean;
  overrideReason: string | null;
  scores: ScoreBreakdown;
  outlook?: ForwardOutlook;
  forecast?: QuantitativeForecast;
  reasons: string[];
  positiveFactors: InsightItem[];
  negativeFactors: InsightItem[];
  whatCouldChange: string[];
  risks: RiskItem[];
  analyzedAtIso: string;
}

export interface PeerComparisonRow {
  symbol: string;
  companyName: string;
  sector: string;
  currentPrice: number | null;
  marketCap: number | null;
  peRatio: number | null;
  dividendYieldPct: number | null;
  roePct: number | null;
  rocePct: number | null;
  revenueGrowthPct: number | null;
  netProfitGrowthPct: number | null;
  debtToEquity: number | null;
  operatingMarginPct: number | null;
  peerRank: number | null;
  compositeMetricScore: number | null;
  isTarget: boolean;
}

export interface GeminiExplanationPayload {
  available: boolean;
  model: string;
  generatedAtIso: string;
  error?: string;
  sections?: {
    verdictSummary?: string;
    verdictReasons?: string[];
    financialCondition: string;
    fundamentalStrengths: string;
    fundamentalWeaknesses: string;
    technicalSignals: string;
    positiveIndicators: string;
    negativeIndicators: string;
    importantRisks: string;
    peerComparison: string;
    dataLimitations: string;
    investorConsiderations: string;
  };
}

export interface CompleteStockAnalysis {
  listing: IndianCompanyListing;
  quote: StockQuote;
  statements: {
    annual: FinancialStatementPeriod[];
    provider: string;
  };
  fundamentals: FundamentalAnalysisResult;
  technicals: TechnicalAnalysisResult;
  recommendation: RecommendationResult;
  peers: PeerComparisonRow[];
  news: Array<{
    title: string;
    publisher: string;
    link: string;
    publishedAtIso: string;
  }>;
  initialHistory?: {
    bars: OHLCVBar[];
    rangeNote: string | null;
    provider: string;
  };
  aiExplanation?: GeminiExplanationPayload;
}

export interface WatchlistRecord {
  id: string;
  uid: string;
  symbol: string;
  companyName: string;
  exchange: 'NSE' | 'BSE';
  sector?: string;
  addedPrice?: number;
  lastScore?: number;
  lastRecommendation?: RecommendationVerdict;
  createdAtIso: string;
}

export interface AlertRecord {
  id: string;
  uid: string;
  symbol: string;
  companyName: string;
  alertType:
    | 'PRICE_ABOVE'
    | 'PRICE_BELOW'
    | 'PCT_CHANGE'
    | 'RSI_THRESHOLD'
    | 'RECOMMENDATION_CHANGE';
  threshold: number;
  targetRecommendation?: string;
  active: boolean;
  notes?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface HistoricalAnalysisRecord {
  id: string;
  uid?: string;
  symbol: string;
  companyName: string;
  price?: number;
  overallScore: number;
  fundamentalScore: number;
  technicalScore: number;
  dataCoverageScore: number;
  confidenceScore?: number;
  recommendation: RecommendationVerdict;
  dataSource?: string;
  analyzedAtIso: string;
}

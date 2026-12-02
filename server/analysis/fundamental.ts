import type {
  FundamentalAnalysisResult,
  FundamentalMetricItem,
  IndianCompanyListing,
  RawFundamentals,
  SectorCategory,
  SignalStatus,
  StockQuote,
} from '../types.ts';

interface SectorBenchmarks {
  peIdealMax: number;
  peStretchMax: number;
  pbIdealMax: number;
  roeGoodMin: number;
  roceGoodMin: number;
  deGoodMax: number;
  deHighRisk: number;
  opMarginGoodMin: number;
  netMarginGoodMin: number;
  revGrowthGoodMin: number;
  currentRatioApplicable: boolean;
}

const SECTOR_BENCHMARKS: Record<SectorCategory, SectorBenchmarks> = {
  'IT Services': {
    peIdealMax: 28,
    peStretchMax: 36,
    pbIdealMax: 7.5,
    roeGoodMin: 18,
    roceGoodMin: 22,
    deGoodMax: 0.35,
    deHighRisk: 0.8,
    opMarginGoodMin: 18,
    netMarginGoodMin: 13,
    revGrowthGoodMin: 8,
    currentRatioApplicable: true,
  },
  'Banking & Finance': {
    peIdealMax: 18,
    peStretchMax: 26,
    pbIdealMax: 3.2,
    roeGoodMin: 14,
    roceGoodMin: 10,
    deGoodMax: 8.5, // Leverage is structural in banking
    deHighRisk: 14,
    opMarginGoodMin: 25,
    netMarginGoodMin: 16,
    revGrowthGoodMin: 12,
    currentRatioApplicable: false,
  },
  FMCG: {
    peIdealMax: 42,
    peStretchMax: 58,
    pbIdealMax: 14,
    roeGoodMin: 24,
    roceGoodMin: 28,
    deGoodMax: 0.4,
    deHighRisk: 1.0,
    opMarginGoodMin: 18,
    netMarginGoodMin: 12,
    revGrowthGoodMin: 8,
    currentRatioApplicable: true,
  },
  Automotive: {
    peIdealMax: 24,
    peStretchMax: 34,
    pbIdealMax: 5.5,
    roeGoodMin: 14,
    roceGoodMin: 16,
    deGoodMax: 0.8,
    deHighRisk: 1.8,
    opMarginGoodMin: 11,
    netMarginGoodMin: 6,
    revGrowthGoodMin: 10,
    currentRatioApplicable: true,
  },
  'Energy & Utilities': {
    peIdealMax: 18,
    peStretchMax: 26,
    pbIdealMax: 2.8,
    roeGoodMin: 12,
    roceGoodMin: 12,
    deGoodMax: 1.0,
    deHighRisk: 2.0,
    opMarginGoodMin: 16,
    netMarginGoodMin: 9,
    revGrowthGoodMin: 7,
    currentRatioApplicable: true,
  },
  'Industrials & Infrastructure': {
    peIdealMax: 28,
    peStretchMax: 38,
    pbIdealMax: 5.0,
    roeGoodMin: 14,
    roceGoodMin: 15,
    deGoodMax: 0.9,
    deHighRisk: 1.8,
    opMarginGoodMin: 13,
    netMarginGoodMin: 7,
    revGrowthGoodMin: 10,
    currentRatioApplicable: true,
  },
  Pharmaceuticals: {
    peIdealMax: 30,
    peStretchMax: 40,
    pbIdealMax: 5.5,
    roeGoodMin: 15,
    roceGoodMin: 17,
    deGoodMax: 0.5,
    deHighRisk: 1.2,
    opMarginGoodMin: 20,
    netMarginGoodMin: 13,
    revGrowthGoodMin: 9,
    currentRatioApplicable: true,
  },
  Telecom: {
    peIdealMax: 35,
    peStretchMax: 55,
    pbIdealMax: 6.5,
    roeGoodMin: 12,
    roceGoodMin: 12,
    deGoodMax: 1.6,
    deHighRisk: 3.0,
    opMarginGoodMin: 35,
    netMarginGoodMin: 8,
    revGrowthGoodMin: 10,
    currentRatioApplicable: true,
  },
  'Metals & Mining': {
    peIdealMax: 16,
    peStretchMax: 24,
    pbIdealMax: 2.4,
    roeGoodMin: 12,
    roceGoodMin: 13,
    deGoodMax: 0.9,
    deHighRisk: 1.8,
    opMarginGoodMin: 15,
    netMarginGoodMin: 7,
    revGrowthGoodMin: 7,
    currentRatioApplicable: true,
  },
};

export function formatInrCrores(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return 'N/A';
  const crores = val / 1e7; // 1 Crore = 10,000,000 INR
  if (Math.abs(crores) >= 1000) {
    return `₹${Math.round(crores).toLocaleString('en-IN')} Cr`;
  }
  return `₹${crores.toFixed(1)} Cr`;
}

function fmtNum(val: number | null, suffix = '', prefix = '', decimals = 2): string {
  if (val === null || !Number.isFinite(val)) return 'N/A';
  return `${prefix}${val.toFixed(decimals)}${suffix}`;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function lerpClamp(val: number, x0: number, y0: number, x1: number, y1: number): number {
  if (x1 === x0) return y0;
  const t = Math.max(0, Math.min(1, (val - x0) / (x1 - x0)));
  return round1(y0 + t * (y1 - y0));
}

export function analyzeFundamentals(
  listing: IndianCompanyListing,
  quote: StockQuote,
  raw: RawFundamentals
): FundamentalAnalysisResult {
  const b = SECTOR_BENCHMARKS[listing.sector];
  const price = quote.currentPrice ?? raw.currentPrice;
  const basePrice = raw.currentPrice;
  const priceScale =
    price !== null && basePrice !== null && basePrice > 0 && price > 0 ? price / basePrice : 1;
  const period = raw.dataPeriod;
  const source = raw.provider;

  const metrics: FundamentalMetricItem[] = [];

  // Live Market Cap scaled to live share price
  const liveMarketCap =
    raw.marketCap !== null
      ? raw.marketCap * priceScale
      : quote.marketCap !== null
      ? quote.marketCap
      : null;

  // 1. P/E Ratio (dynamically recalculated from live share price / trailing EPS)
  const pe =
    price !== null && price > 0 && raw.eps !== null && raw.eps > 0
      ? Number((price / raw.eps).toFixed(2))
      : raw.trailingPE !== null && raw.trailingPE > 0
      ? Number((raw.trailingPE * priceScale).toFixed(2))
      : raw.trailingPE;
  let peStatus: SignalStatus = 'N/A';
  let peScore: number | null = null;
  let peInterp = 'Insufficient earnings data to evaluate P/E multiple.';
  if (pe !== null && pe > 0) {
    if (pe <= b.peIdealMax) {
      peStatus = 'Positive';
      peScore = lerpClamp(pe, b.peIdealMax * 0.45, 95, b.peIdealMax, 72);
      peInterp = `Reasonably valued within ${listing.sector} benchmark (<= ${b.peIdealMax}x).`;
    } else if (pe <= b.peStretchMax) {
      peStatus = 'Neutral';
      peScore = lerpClamp(pe, b.peIdealMax, 71, b.peStretchMax, 48);
      peInterp = `Moderately valued relative to ${listing.sector} peers (${b.peIdealMax}x–${b.peStretchMax}x).`;
    } else {
      peStatus = 'Negative';
      peScore = lerpClamp(pe, b.peStretchMax, 47, b.peStretchMax * 2.1, 16);
      peInterp = `Elevated earnings multiple above ${b.peStretchMax}x ${listing.sector} threshold.`;
    }
  } else if (pe !== null && pe <= 0) {
    peStatus = 'Negative';
    peScore = 15;
    peInterp = 'Negative or zero trailing earnings resulting in unmeaningful P/E.';
  }
  metrics.push({
    id: 'pe',
    name: 'Price-to-Earnings Ratio (P/E)',
    value: pe,
    formattedValue: fmtNum(pe, 'x'),
    unit: 'x',
    formula: 'Live Share Price / Trailing 12M EPS',
    benchmarkLabel: `${listing.sector}: <= ${b.peIdealMax}x attractive, > ${b.peStretchMax}x expensive`,
    status: peStatus,
    interpretation: peInterp,
    period,
    source,
    scoreContribution: peScore,
  });

  // 2. P/B Ratio (dynamically recalculated from live share price / book value per share)
  const pb =
    price !== null && price > 0 && raw.bookValuePerShare !== null && raw.bookValuePerShare > 0
      ? Number((price / raw.bookValuePerShare).toFixed(2))
      : raw.priceToBook !== null && raw.priceToBook > 0
      ? Number((raw.priceToBook * priceScale).toFixed(2))
      : raw.priceToBook;
  let pbStatus: SignalStatus = 'N/A';
  let pbScore: number | null = null;
  let pbInterp = 'Book value multiple unavailable.';
  if (pb !== null) {
    if (pb <= b.pbIdealMax) {
      pbStatus = 'Positive';
      pbScore = lerpClamp(pb, b.pbIdealMax * 0.25, 92, b.pbIdealMax, 70);
      pbInterp = `Trading within acceptable ${listing.sector} book multiple (<= ${b.pbIdealMax}x).`;
    } else if (pb <= b.pbIdealMax * 1.45) {
      pbStatus = 'Neutral';
      pbScore = lerpClamp(pb, b.pbIdealMax, 69, b.pbIdealMax * 1.45, 48);
      pbInterp = `Moderate premium to book value for ${listing.sector}.`;
    } else {
      pbStatus = 'Negative';
      pbScore = lerpClamp(pb, b.pbIdealMax * 1.45, 47, b.pbIdealMax * 3.0, 18);
      pbInterp = `Rich price-to-book premium exceeding ${(b.pbIdealMax * 1.45).toFixed(1)}x.`;
    }
  }
  metrics.push({
    id: 'pb',
    name: 'Price-to-Book Ratio (P/B)',
    value: pb,
    formattedValue: fmtNum(pb, 'x'),
    unit: 'x',
    formula: 'Live Market Price / Book Value per Share',
    benchmarkLabel: `${listing.sector}: <= ${b.pbIdealMax}x`,
    status: pbStatus,
    interpretation: pbInterp,
    period,
    source,
    scoreContribution: pbScore,
  });

  // 3. Return on Equity (ROE)
  const roe = raw.roePct;
  let roeStatus: SignalStatus = 'N/A';
  let roeScore: number | null = null;
  let roeInterp = 'Return on equity unavailable.';
  if (roe !== null) {
    if (roe >= b.roeGoodMin) {
      roeStatus = 'Positive';
      roeScore = lerpClamp(roe, b.roeGoodMin, 72, b.roeGoodMin + 22, 96);
      roeInterp = `Strong capital efficiency above ${b.roeGoodMin}% ${listing.sector} hurdle.`;
    } else if (roe >= b.roeGoodMin * 0.65) {
      roeStatus = 'Neutral';
      roeScore = lerpClamp(roe, b.roeGoodMin * 0.65, 48, b.roeGoodMin, 70);
      roeInterp = `Acceptable shareholder returns, trailing top-quartile ${listing.sector} peers.`;
    } else {
      roeStatus = 'Negative';
      roeScore = lerpClamp(roe, 0, 18, b.roeGoodMin * 0.65, 46);
      roeInterp = `Sub-par ROE below ${(b.roeGoodMin * 0.65).toFixed(1)}% cost-of-equity threshold.`;
    }
  }
  metrics.push({
    id: 'roe',
    name: 'Return on Equity (ROE)',
    value: roe,
    formattedValue: fmtNum(roe, '%'),
    unit: '%',
    formula: '(Net Profit / Average Shareholders Equity) × 100',
    benchmarkLabel: `${listing.sector}: >= ${b.roeGoodMin}%`,
    status: roeStatus,
    interpretation: roeInterp,
    period,
    source,
    scoreContribution: roeScore,
  });

  // 4. ROCE
  const roce = raw.rocePct;
  let roceStatus: SignalStatus = 'N/A';
  let roceScore: number | null = null;
  let roceInterp = 'Capital employed components unavailable for ROCE.';
  if (roce !== null) {
    if (roce >= b.roceGoodMin) {
      roceStatus = 'Positive';
      roceScore = lerpClamp(roce, b.roceGoodMin, 73, b.roceGoodMin + 24, 95);
      roceInterp = `High pre-tax return on total capital employed (>= ${b.roceGoodMin}%).`;
    } else if (roce >= b.roceGoodMin * 0.65) {
      roceStatus = 'Neutral';
      roceScore = lerpClamp(roce, b.roceGoodMin * 0.65, 48, b.roceGoodMin, 71);
      roceInterp = `Moderate capital productivity for ${listing.sector}.`;
    } else {
      roceStatus = 'Negative';
      roceScore = lerpClamp(roce, 0, 18, b.roceGoodMin * 0.65, 46);
      roceInterp = `Weak capital returns relative to ${listing.sector} benchmark.`;
    }
  }
  metrics.push({
    id: 'roce',
    name: 'Return on Capital Employed (ROCE)',
    value: roce,
    formattedValue: fmtNum(roce, '%'),
    unit: '%',
    formula: '(EBIT / (Total Assets − Current Liabilities)) × 100',
    benchmarkLabel: `${listing.sector}: >= ${b.roceGoodMin}%`,
    status: roceStatus,
    interpretation: roceInterp,
    period,
    source,
    scoreContribution: roceScore,
  });

  // 5. Debt-to-Equity
  const de = raw.debtToEquity;
  let deStatus: SignalStatus = 'N/A';
  let deScore: number | null = null;
  let deInterp = 'Debt-to-equity ratio unavailable.';
  if (de !== null) {
    if (listing.sector === 'Banking & Finance') {
      deStatus = 'Neutral';
      deScore = 60;
      deInterp = 'Banks carry structural deposit leverage; evaluate alongside capital adequacy.';
    } else if (de <= b.deGoodMax) {
      deStatus = 'Positive';
      deScore = lerpClamp(de, 0, 92, b.deGoodMax, 74);
      deInterp = `Conservative balance sheet leverage (<= ${b.deGoodMax}x).`;
    } else if (de <= b.deHighRisk) {
      deStatus = 'Neutral';
      deScore = lerpClamp(de, b.deGoodMax, 72, b.deHighRisk, 46);
      deInterp = `Manageable leverage within ${listing.sector} norms.`;
    } else {
      deStatus = 'Negative';
      deScore = lerpClamp(de, b.deHighRisk, 44, b.deHighRisk * 2.2, 16);
      deInterp = `Elevated financial leverage above ${b.deHighRisk}x threshold.`;
    }
  }
  metrics.push({
    id: 'de',
    name: 'Debt-to-Equity Ratio',
    value: de,
    formattedValue: fmtNum(de, 'x'),
    unit: 'x',
    formula: 'Total Debt / Shareholders Equity',
    benchmarkLabel:
      listing.sector === 'Banking & Finance'
        ? 'Structural deposit model (evaluated separately)'
        : `${listing.sector}: <= ${b.deGoodMax}x conservative`,
    status: deStatus,
    interpretation: deInterp,
    period,
    source,
    scoreContribution: deScore,
  });

  // 6. Current Ratio
  const cr = raw.currentRatio;
  let crStatus: SignalStatus = 'N/A';
  let crScore: number | null = null;
  let crInterp = 'Current assets/liabilities data unavailable.';
  if (cr !== null) {
    if (!b.currentRatioApplicable) {
      crStatus = 'Neutral';
      crScore = 60;
      crInterp = 'Traditional current ratio is less applicable to banking institutions.';
    } else if (cr >= 1.5) {
      crStatus = 'Positive';
      crScore = lerpClamp(cr, 1.5, 75, 3.0, 90);
      crInterp = 'Comfortable short-term liquidity buffer (>= 1.5x).';
    } else if (cr >= 1.0) {
      crStatus = 'Neutral';
      crScore = lerpClamp(cr, 1.0, 50, 1.5, 73);
      crInterp = 'Adequate working capital coverage (1.0x–1.5x).';
    } else {
      crStatus = 'Negative';
      crScore = lerpClamp(cr, 0.3, 18, 1.0, 48);
      crInterp = 'Tight near-term liquidity below 1.0x coverage.';
    }
  }
  metrics.push({
    id: 'currentRatio',
    name: 'Current Ratio',
    value: cr,
    formattedValue: fmtNum(cr, 'x'),
    unit: 'x',
    formula: 'Current Assets / Current Liabilities',
    benchmarkLabel: b.currentRatioApplicable ? '>= 1.50x healthy liquidity' : 'N/A for Banking',
    status: crStatus,
    interpretation: crInterp,
    period,
    source,
    scoreContribution: crScore,
  });

  // 7. Quick Ratio
  const qr = raw.quickRatio;
  let qrStatus: SignalStatus = 'N/A';
  let qrScore: number | null = null;
  let qrInterp = 'Quick ratio unavailable.';
  if (qr !== null) {
    if (!b.currentRatioApplicable) {
      qrStatus = 'Neutral';
      qrScore = 60;
      qrInterp = 'Quick ratio is not a standard solvency gauge for banks.';
    } else if (qr >= 1.2) {
      qrStatus = 'Positive';
      qrScore = lerpClamp(qr, 1.2, 74, 2.5, 88);
      qrInterp = 'Strong liquid assets coverage excluding inventory (>= 1.2x).';
    } else if (qr >= 0.85) {
      qrStatus = 'Neutral';
      qrScore = lerpClamp(qr, 0.85, 50, 1.2, 72);
      qrInterp = 'Balanced quick liquidity position.';
    } else {
      qrStatus = 'Negative';
      qrScore = lerpClamp(qr, 0.2, 20, 0.85, 48);
      qrInterp = 'Low liquid-asset coverage below 0.85x.';
    }
  }
  metrics.push({
    id: 'quickRatio',
    name: 'Quick Ratio',
    value: qr,
    formattedValue: fmtNum(qr, 'x'),
    unit: 'x',
    formula: '(Current Assets − Inventory) / Current Liabilities',
    benchmarkLabel: b.currentRatioApplicable ? '>= 1.20x strong' : 'N/A for Banking',
    status: qrStatus,
    interpretation: qrInterp,
    period,
    source,
    scoreContribution: qrScore,
  });

  // 8. EPS
  const eps = raw.eps;
  let epsStatus: SignalStatus = 'N/A';
  let epsScore: number | null = null;
  let epsInterp = 'Earnings per share unavailable.';
  if (eps !== null) {
    if (eps > 0) {
      epsStatus = 'Positive';
      epsScore = 72;
      epsInterp = `Positive trailing earnings generation of ₹${eps.toFixed(2)} per share.`;
    } else {
      epsStatus = 'Negative';
      epsScore = 18;
      epsInterp = 'Negative trailing earnings per share indicates net losses.';
    }
  }
  metrics.push({
    id: 'eps',
    name: 'Earnings Per Share (EPS)',
    value: eps,
    formattedValue: fmtNum(eps, '', '₹'),
    unit: 'INR',
    formula: 'Net Profit / Diluted Weighted Shares',
    benchmarkLabel: '> ₹0 positive profitability',
    status: epsStatus,
    interpretation: epsInterp,
    period,
    source,
    scoreContribution: epsScore,
  });

  // 9. Revenue Growth
  const rg = raw.revenueGrowthPct;
  let rgStatus: SignalStatus = 'N/A';
  let rgScore: number | null = null;
  let rgInterp = 'Top-line growth figure unavailable.';
  if (rg !== null) {
    if (rg >= b.revGrowthGoodMin) {
      rgStatus = 'Positive';
      rgScore = lerpClamp(rg, b.revGrowthGoodMin, 73, b.revGrowthGoodMin + 20, 94);
      rgInterp = `Healthy top-line expansion outpacing ${b.revGrowthGoodMin}% sector benchmark.`;
    } else if (rg >= 2) {
      rgStatus = 'Neutral';
      rgScore = lerpClamp(rg, 2, 48, b.revGrowthGoodMin, 71);
      rgInterp = `Modest revenue growth (${rg.toFixed(1)}%), trailing high-growth peers.`;
    } else {
      rgStatus = 'Negative';
      rgScore = lerpClamp(rg, -18, 16, 2, 46);
      rgInterp = `Stagnant or contracting revenue (${rg.toFixed(1)}%).`;
    }
  }
  metrics.push({
    id: 'revenueGrowth',
    name: 'Revenue Growth (YoY)',
    value: rg,
    formattedValue: fmtNum(rg, '%'),
    unit: '%',
    formula: '((Current Revenue − Prior Revenue) / Prior Revenue) × 100',
    benchmarkLabel: `${listing.sector}: >= ${b.revGrowthGoodMin}% YoY`,
    status: rgStatus,
    interpretation: rgInterp,
    period,
    source,
    scoreContribution: rgScore,
  });

  // 10. Net Profit Growth
  const npg = raw.netProfitGrowthPct;
  let npgStatus: SignalStatus = 'N/A';
  let npgScore: number | null = null;
  let npgInterp = 'Bottom-line profit growth unavailable.';
  if (npg !== null) {
    if (npg >= 10) {
      npgStatus = 'Positive';
      npgScore = lerpClamp(npg, 10, 73, 35, 95);
      npgInterp = `Solid earnings expansion of ${npg.toFixed(1)}% YoY.`;
    } else if (npg >= 0) {
      npgStatus = 'Neutral';
      npgScore = lerpClamp(npg, 0, 50, 10, 71);
      npgInterp = `Flat to modest profit growth (${npg.toFixed(1)}%).`;
    } else {
      npgStatus = 'Negative';
      npgScore = lerpClamp(npg, -35, 14, 0, 46);
      npgInterp = `Profit contraction of ${npg.toFixed(1)}% YoY requires monitoring.`;
    }
  }
  metrics.push({
    id: 'netProfitGrowth',
    name: 'Net Profit Growth (YoY)',
    value: npg,
    formattedValue: fmtNum(npg, '%'),
    unit: '%',
    formula: '((Current PAT − Prior PAT) / |Prior PAT|) × 100',
    benchmarkLabel: '>= 10% YoY expansion',
    status: npgStatus,
    interpretation: npgInterp,
    period,
    source,
    scoreContribution: npgScore,
  });

  // 11. Operating Profit Margin
  const opm = raw.operatingMarginPct;
  let opmStatus: SignalStatus = 'N/A';
  let opmScore: number | null = null;
  let opmInterp = 'Operating margin unavailable.';
  if (opm !== null) {
    if (opm >= b.opMarginGoodMin) {
      opmStatus = 'Positive';
      opmScore = lerpClamp(opm, b.opMarginGoodMin, 74, b.opMarginGoodMin + 16, 94);
      opmInterp = `Strong core operating profitability (>= ${b.opMarginGoodMin}%).`;
    } else if (opm >= b.opMarginGoodMin * 0.65) {
      opmStatus = 'Neutral';
      opmScore = lerpClamp(opm, b.opMarginGoodMin * 0.65, 48, b.opMarginGoodMin, 72);
      opmInterp = `Mid-range operating margin for ${listing.sector}.`;
    } else {
      opmStatus = 'Negative';
      opmScore = lerpClamp(opm, 0, 18, b.opMarginGoodMin * 0.65, 46);
      opmInterp = `Compressed operating margins below ${listing.sector} norms.`;
    }
  }
  metrics.push({
    id: 'operatingMargin',
    name: 'Operating Profit Margin (OPM)',
    value: opm,
    formattedValue: fmtNum(opm, '%'),
    unit: '%',
    formula: '(Operating Income / Total Revenue) × 100',
    benchmarkLabel: `${listing.sector}: >= ${b.opMarginGoodMin}%`,
    status: opmStatus,
    interpretation: opmInterp,
    period,
    source,
    scoreContribution: opmScore,
  });

  // 12. Net Profit Margin
  const npm = raw.netProfitMarginPct;
  let npmStatus: SignalStatus = 'N/A';
  let npmScore: number | null = null;
  let npmInterp = 'Net profit margin unavailable.';
  if (npm !== null) {
    if (npm >= b.netMarginGoodMin) {
      npmStatus = 'Positive';
      npmScore = lerpClamp(npm, b.netMarginGoodMin, 74, b.netMarginGoodMin + 14, 94);
      npmInterp = `Healthy net profitability conversion (>= ${b.netMarginGoodMin}%).`;
    } else if (npm >= b.netMarginGoodMin * 0.6) {
      npmStatus = 'Neutral';
      npmScore = lerpClamp(npm, b.netMarginGoodMin * 0.6, 48, b.netMarginGoodMin, 72);
      npmInterp = `Moderate net profit conversion relative to ${listing.sector}.`;
    } else {
      npmStatus = 'Negative';
      npmScore = lerpClamp(npm, 0, 18, b.netMarginGoodMin * 0.6, 46);
      npmInterp = `Thin net margins indicating cost or interest pressure.`;
    }
  }
  metrics.push({
    id: 'netProfitMargin',
    name: 'Net Profit Margin (NPM)',
    value: npm,
    formattedValue: fmtNum(npm, '%'),
    unit: '%',
    formula: '(Net Profit / Total Revenue) × 100',
    benchmarkLabel: `${listing.sector}: >= ${b.netMarginGoodMin}%`,
    status: npmStatus,
    interpretation: npmInterp,
    period,
    source,
    scoreContribution: npmScore,
  });

  // 13. Dividend Yield (dynamically inverse-scaled with live share price)
  const dy =
    raw.dividendYieldPct !== null && priceScale > 0
      ? Number((raw.dividendYieldPct / priceScale).toFixed(2))
      : raw.dividendYieldPct;
  let dyStatus: SignalStatus = 'N/A';
  let dyScore: number | null = null;
  let dyInterp = 'Dividend yield data unavailable.';
  if (dy !== null) {
    if (dy >= 1.5) {
      dyStatus = 'Positive';
      dyScore = lerpClamp(dy, 1.5, 72, 5.0, 92);
      dyInterp = `Attractive cash dividend return (${dy.toFixed(2)}%) supporting total yield.`;
    } else if (dy >= 0.4) {
      dyStatus = 'Neutral';
      dyScore = lerpClamp(dy, 0.4, 52, 1.5, 70);
      dyInterp = `Modest dividend payout (${dy.toFixed(2)}%) balancing reinvestment.`;
    } else {
      dyStatus = 'Neutral';
      dyScore = lerpClamp(dy, 0, 42, 0.4, 51);
      dyInterp = `Low or zero current dividend yield (${dy.toFixed(2)}%).`;
    }
  }
  metrics.push({
    id: 'dividendYield',
    name: 'Dividend Yield',
    value: dy,
    formattedValue: fmtNum(dy, '%'),
    unit: '%',
    formula: '(Annual Dividend per Share / Live Share Price) × 100',
    benchmarkLabel: '>= 1.50% income yield',
    status: dyStatus,
    interpretation: dyInterp,
    period,
    source,
    scoreContribution: dyScore,
  });

  // 14. Interest Coverage Ratio
  const ic = raw.interestCoverage;
  let icStatus: SignalStatus = 'N/A';
  let icScore: number | null = null;
  let icInterp = 'Interest expense or EBIT unavailable for coverage calculation.';
  if (ic !== null) {
    if (ic >= 5) {
      icStatus = 'Positive';
      icScore = lerpClamp(ic, 5, 76, 20, 94);
      icInterp = `Strong debt-service cushion (${ic.toFixed(1)}x EBIT coverage).`;
    } else if (ic >= 2.5) {
      icStatus = 'Neutral';
      icScore = lerpClamp(ic, 2.5, 50, 5, 74);
      icInterp = `Adequate interest coverage (${ic.toFixed(1)}x).`;
    } else {
      icStatus = 'Negative';
      icScore = lerpClamp(ic, 0, 16, 2.5, 48);
      icInterp = `Low interest coverage (< 2.5x) elevates debt servicing risk.`;
    }
  }
  metrics.push({
    id: 'interestCoverage',
    name: 'Interest Coverage Ratio',
    value: ic,
    formattedValue: fmtNum(ic, 'x'),
    unit: 'x',
    formula: 'EBIT / Interest Expense',
    benchmarkLabel: '>= 5.0x comfortable',
    status: icStatus,
    interpretation: icInterp,
    period,
    source,
    scoreContribution: icScore,
  });

  // 15. Free Cash Flow
  const fcf = raw.freeCashFlow;
  let fcfStatus: SignalStatus = 'N/A';
  let fcfScore: number | null = null;
  let fcfInterp = 'Cash flow statement data unavailable.';
  if (fcf !== null) {
    if (fcf > 0) {
      fcfStatus = 'Positive';
      fcfScore = 82;
      fcfInterp = `Positive free cash flow generation of ${formatInrCrores(fcf)} after capex.`;
    } else {
      fcfStatus = 'Negative';
      fcfScore = 26;
      fcfInterp = `Negative free cash flow (${formatInrCrores(fcf)}) driven by capex or working capital.`;
    }
  }
  metrics.push({
    id: 'freeCashFlow',
    name: 'Free Cash Flow (FCF)',
    value: fcf,
    formattedValue: formatInrCrores(fcf),
    unit: 'INR Cr',
    formula: 'Operating Cash Flow − Capital Expenditures',
    benchmarkLabel: '> ₹0 Cr positive cash generation',
    status: fcfStatus,
    interpretation: fcfInterp,
    period,
    source,
    scoreContribution: fcfScore,
  });

  // 16. EV/EBITDA (dynamically scaled with live share price)
  const evEbitda =
    raw.evToEbitda !== null && raw.evToEbitda > 0
      ? Number((raw.evToEbitda * priceScale).toFixed(2))
      : raw.evToEbitda;
  let evStatus: SignalStatus = 'N/A';
  let evScore: number | null = null;
  let evInterp = 'Enterprise value multiple unavailable.';
  if (evEbitda !== null) {
    if (evEbitda > 0 && evEbitda <= 16) {
      evStatus = 'Positive';
      evScore = lerpClamp(evEbitda, 6, 92, 16, 70);
      evInterp = `Reasonable enterprise valuation (${evEbitda.toFixed(1)}x EV/EBITDA).`;
    } else if (evEbitda > 16 && evEbitda <= 25) {
      evStatus = 'Neutral';
      evScore = lerpClamp(evEbitda, 16, 69, 25, 46);
      evInterp = `Fair-to-full EV/EBITDA valuation (${evEbitda.toFixed(1)}x).`;
    } else {
      evStatus = 'Negative';
      evScore = lerpClamp(evEbitda, 25, 45, 55, 18);
      evInterp = `Elevated EV/EBITDA multiple (${evEbitda.toFixed(1)}x).`;
    }
  }
  metrics.push({
    id: 'evToEbitda',
    name: 'EV / EBITDA',
    value: evEbitda,
    formattedValue: fmtNum(evEbitda, 'x'),
    unit: 'x',
    formula: 'Live Enterprise Value / Trailing EBITDA',
    benchmarkLabel: '<= 16.0x reasonable',
    status: evStatus,
    interpretation: evInterp,
    period,
    source,
    scoreContribution: evScore,
  });

  const availableCount = metrics.filter((m) => m.value !== null).length;

  const high52 = quote.fiftyTwoWeekHigh ?? raw.fiftyTwoWeekHigh;
  const low52 = quote.fiftyTwoWeekLow ?? raw.fiftyTwoWeekLow;

  return {
    metrics,
    overviewCards: {
      marketCap: formatInrCrores(liveMarketCap),
      currentPrice: price !== null ? `₹${price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'N/A',
      highLow52W:
        high52 !== null && low52 !== null
          ? `₹${high52.toFixed(0)} / ₹${low52.toFixed(0)}`
          : 'N/A',
      stockPE: fmtNum(pe, '', '', 1),
      bookValue: raw.bookValuePerShare !== null ? `₹${raw.bookValuePerShare.toFixed(1)}` : 'N/A',
      dividendYield: fmtNum(dy, '%', '', 2),
      roce: fmtNum(raw.rocePct, '%', '', 1),
      roe: fmtNum(raw.roePct, '%', '', 1),
      faceValue: `₹${listing.faceValue.toFixed(1)}`,
      debtToEquity: fmtNum(raw.debtToEquity, '', '', 2),
    },
    availableCount,
    totalCount: metrics.length,
    sectorBenchmarkProfile: listing.sector,
  };
}

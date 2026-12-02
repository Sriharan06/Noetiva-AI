import type {
  ForwardOutlook,
  FundamentalAnalysisResult,
  IndianCompanyListing,
  InsightItem,
  OHLCVBar,
  RawFundamentals,
  RecommendationResult,
  RecommendationVerdict,
  RiskItem,
  ScoreBreakdown,
  StockQuote,
  TechnicalAnalysisResult,
} from '../types.ts';

function computePriceReturns(bars?: OHLCVBar[]) {
  if (!bars || bars.length < 20) {
    return { ret1yPct: null as number | null, ret3mPct: null as number | null };
  }
  const latest = bars[bars.length - 1].close;
  const first = bars[0].close;
  const ret1yPct =
    bars.length >= 180 && first > 0 ? Number((((latest - first) / first) * 100).toFixed(1)) : null;

  const idx3m = Math.max(0, bars.length - 63);
  const close3m = bars[idx3m].close;
  const ret3mPct =
    bars.length >= 50 && close3m > 0
      ? Number((((latest - close3m) / close3m) * 100).toFixed(1))
      : null;

  return { ret1yPct, ret3mPct };
}

function buildForwardOutlook(params: {
  verdict: RecommendationVerdict;
  listing: IndianCompanyListing;
  quote: StockQuote;
  rawFundamentals: RawFundamentals;
  fundamentals: FundamentalAnalysisResult;
  technicals: TechnicalAnalysisResult;
  scores: ScoreBreakdown;
  ret1yPct: number | null;
  ret3mPct: number | null;
}): ForwardOutlook {
  const {
    verdict,
    listing,
    quote,
    rawFundamentals,
    fundamentals,
    technicals,
    scores,
    ret1yPct,
    ret3mPct,
  } = params;

  const price = quote.currentPrice;
  const latestSeries =
    technicals.chartSeries.length > 0
      ? technicals.chartSeries[technicals.chartSeries.length - 1]
      : null;

  const sma50 = technicals.indicators.find((i) => i.id === 'sma50')?.value ?? null;
  const sma200 = technicals.indicators.find((i) => i.id === 'sma200')?.value ?? null;
  const atr14 = technicals.indicators.find((i) => i.id === 'atr14')?.value ?? null;
  const bbLower = latestSeries?.bbLower ?? null;
  const bbUpper = latestSeries?.bbUpper ?? null;

  // Valuation signal derived from existing sector-benchmarked P/E and P/B metrics
  const peMetric = fundamentals.metrics.find((m) => m.id === 'pe');
  const pbMetric = fundamentals.metrics.find((m) => m.id === 'pb');
  let valuationSignal: ForwardOutlook['valuationSignal'] = 'N/A';
  if (peMetric?.value !== null && peMetric) {
    if (peMetric.status === 'Positive') valuationSignal = 'Undervalued';
    else if (peMetric.status === 'Negative') valuationSignal = 'Overvalued';
    else valuationSignal = 'Fairly Valued';
  } else if (pbMetric?.value !== null && pbMetric) {
    if (pbMetric.status === 'Positive') valuationSignal = 'Undervalued';
    else if (pbMetric.status === 'Negative') valuationSignal = 'Overvalued';
    else valuationSignal = 'Fairly Valued';
  }

  // Key technical Support & Resistance strictly from observed levels
  let keySupport: number | null = null;
  let keyResistance: number | null = null;
  const dailyVolPct = price && atr14 && price > 0 ? atr14 / price : 0.018;

  if (price !== null && price > 0) {
    const supportCandidates = [
      sma50,
      sma200,
      bbLower,
      quote.fiftyTwoWeekLow ?? rawFundamentals.fiftyTwoWeekLow,
    ].filter((v): v is number => v !== null && v > 0 && v < price * 0.995);

    keySupport =
      supportCandidates.length > 0
        ? Number(Math.max(...supportCandidates).toFixed(2))
        : Number((price * (1 - Math.min(0.1, dailyVolPct * 4.2))).toFixed(2));

    const resistanceCandidates = [
      sma50,
      sma200,
      bbUpper,
      quote.fiftyTwoWeekHigh ?? rawFundamentals.fiftyTwoWeekHigh,
    ].filter((v): v is number => v !== null && v > price * 1.005);

    keyResistance =
      resistanceCandidates.length > 0
        ? Number(Math.min(...resistanceCandidates).toFixed(2))
        : Number((price * (1 + Math.min(0.12, dailyVolPct * 4.5))).toFixed(2));
  }

  // 3–6 month volatility envelope from verified ATR(14)
  const volEnvelopePct = Math.max(6, Math.min(18, dailyVolPct * Math.sqrt(63) * 100 * 0.72));

  let direction: ForwardOutlook['direction'] = 'Neutral / Sideways';
  let expectedReturnMinPct = 0;
  let expectedReturnMaxPct = 0;

  if (verdict === 'BUY') {
    direction = 'Bullish';
    const strengthBonus = Math.max(0, (scores.overallScore - 68) * 0.22);
    expectedReturnMinPct = Number(Math.max(3, volEnvelopePct * 0.35 + strengthBonus * 0.4).toFixed(1));
    expectedReturnMaxPct = Number(
      Math.min(24, volEnvelopePct * 1.1 + strengthBonus).toFixed(1)
    );
  } else if (verdict === 'AVOID') {
    direction = 'Bearish';
    const weaknessPenalty = Math.max(0, (52 - scores.overallScore) * 0.22);
    expectedReturnMinPct = Number(
      (-Math.min(22, volEnvelopePct * 1.05 + weaknessPenalty)).toFixed(1)
    );
    expectedReturnMaxPct = Number((-Math.max(2, volEnvelopePct * 0.25)).toFixed(1));
  } else {
    direction = 'Neutral / Sideways';
    const drift = ((scores.overallScore - 58) / 20) * 3;
    expectedReturnMinPct = Number((-volEnvelopePct * 0.55 + drift).toFixed(1));
    expectedReturnMaxPct = Number((volEnvelopePct * 0.65 + drift).toFixed(1));
  }

  const projectedLow =
    price !== null ? Number((price * (1 + expectedReturnMinPct / 100)).toFixed(2)) : null;
  const projectedHigh =
    price !== null ? Number((price * (1 + expectedReturnMaxPct / 100)).toFixed(2)) : null;

  const fmtInr = (v: number | null) =>
    v !== null ? `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : 'N/A';

  let trendSummary: string;
  if (verdict === 'INSUFFICIENT DATA') {
    trendSummary = `Not enough verified market history or financial statements to project a reliable 3–6 month trend for ${listing.companyName}.`;
  } else if (verdict === 'BUY') {
    trendSummary = `Quantitative model projects a bullish 3–6 month bias (${expectedReturnMinPct > 0 ? '+' : ''}${expectedReturnMinPct}% to +${expectedReturnMaxPct}%, projected range ${fmtInr(projectedLow)}–${fmtInr(projectedHigh)}), backed by constructive technical momentum${rawFundamentals.netProfitGrowthPct !== null ? ` and ${rawFundamentals.netProfitGrowthPct >= 0 ? '+' : ''}${rawFundamentals.netProfitGrowthPct.toFixed(1)}% YoY profit growth` : ''}. Key downside support sits near ${fmtInr(keySupport)}.`;
  } else if (verdict === 'AVOID') {
    trendSummary = `Quantitative model flags bearish downside risk (${expectedReturnMinPct}% to ${expectedReturnMaxPct}%, risk zone ${fmtInr(projectedLow)}–${fmtInr(projectedHigh)}) due to weak earnings trajectory${ret1yPct !== null ? ` and ${ret1yPct > 0 ? '+' : ''}${ret1yPct}% 1-year price trend` : ''}. Wait for price stabilization above resistance near ${fmtInr(keyResistance)} before considering entry.`;
  } else {
    trendSummary = `Quantitative model projects range-bound consolidation (${expectedReturnMinPct > 0 ? '+' : ''}${expectedReturnMinPct}% to ${expectedReturnMaxPct > 0 ? '+' : ''}${expectedReturnMaxPct}%, expected band ${fmtInr(projectedLow)}–${fmtInr(projectedHigh)}) between support at ${fmtInr(keySupport)} and resistance at ${fmtInr(keyResistance)}${ret3mPct !== null ? ` following a ${ret3mPct >= 0 ? '+' : ''}${ret3mPct}% 3-month move` : ''}.`;
  }

  return {
    direction,
    horizonLabel: '3–6 Month Quantitative Outlook',
    expectedReturnMinPct,
    expectedReturnMaxPct,
    projectedLow,
    projectedHigh,
    keySupport,
    keyResistance,
    valuationSignal,
    trendSummary,
    disclaimer:
      'Quantitative estimate derived from historical ATR volatility, moving averages, and earnings metrics — not a guaranteed price target.',
  };
}

export function buildRecommendation(params: {
  listing: IndianCompanyListing;
  quote: StockQuote;
  rawFundamentals: RawFundamentals;
  fundamentals: FundamentalAnalysisResult;
  technicals: TechnicalAnalysisResult;
  scores: ScoreBreakdown;
  bars?: OHLCVBar[];
}): RecommendationResult {
  const { listing, quote, rawFundamentals, fundamentals, technicals, scores, bars } = params;
  const { thresholds } = scores;

  const { ret1yPct, ret3mPct } = computePriceReturns(bars);
  const sma200 = technicals.indicators.find((i) => i.id === 'sma200')?.value ?? null;
  const priceVsSma200Pct =
    quote.currentPrice !== null && sma200 !== null && sma200 > 0
      ? Number((((quote.currentPrice - sma200) / sma200) * 100).toFixed(1))
      : null;

  // 1. Check mandatory INSUFFICIENT DATA override
  let overriddenByDataCoverage = false;
  let overrideReason: string | null = null;

  if (quote.currentPrice === null) {
    overriddenByDataCoverage = true;
    overrideReason = 'Latest market quote is unavailable from the exchange data provider.';
  } else if (scores.dataCoverageScore < thresholds.minDataCoverage) {
    overriddenByDataCoverage = true;
    overrideReason = `Data coverage is ${scores.dataCoverageScore}/100, below the minimum ${thresholds.minDataCoverage}/100 threshold required for a reliable rating.`;
  } else if (scores.fundamentalFactorsCount < 6) {
    overriddenByDataCoverage = true;
    overrideReason = `Only ${scores.fundamentalFactorsCount} fundamental ratios are available; minimum 6 required to avoid misleading conclusions.`;
  } else if (technicals.tradingDaysAvailable < 30) {
    overriddenByDataCoverage = true;
    overrideReason = `Only ${technicals.tradingDaysAvailable} historical trading days available; minimum 30 required.`;
  }

  // 2. Apply institutional guardrails so falling knives & shrinking-profit stocks are never wrongly rated BUY
  const guardrailNotes: string[] = [];
  const patGrowth = rawFundamentals.netProfitGrowthPct;
  const revGrowth = rawFundamentals.revenueGrowthPct;
  const pe = rawFundamentals.trailingPE;

  const severeDowntrend =
    (scores.technicalScore < 42 &&
      ((ret3mPct !== null && ret3mPct <= -5) ||
        (priceVsSma200Pct !== null && priceVsSma200Pct <= -8))) ||
    (ret1yPct !== null &&
      ret1yPct <= -20 &&
      scores.technicalScore < 48 &&
      scores.fundamentalScore < 75);

  const earningsContractionRisk =
    patGrowth !== null &&
    patGrowth <= -12 &&
    ((pe !== null && pe >= 28) ||
      scores.technicalScore < 55 ||
      (ret1yPct !== null && ret1yPct <= -8));

  const buyDisqualifiers: string[] = [];
  if (scores.fundamentalScore < 58) {
    buyDisqualifiers.push(
      `Fundamental Score (${scores.fundamentalScore}/100) is below the 58/100 minimum needed for a BUY.`
    );
  }
  const minTechForBuy = scores.fundamentalScore >= 75 ? 55 : 58;
  if (scores.technicalScore < minTechForBuy) {
    buyDisqualifiers.push(
      `Technical trend is not yet supportive (${scores.technicalScore}/100 < ${minTechForBuy}/100) — avoid buying before momentum confirms.`
    );
  }
  if (patGrowth !== null && patGrowth < -5 && !(revGrowth !== null && revGrowth >= 15 && scores.technicalScore >= 75)) {
    buyDisqualifiers.push(
      `Net profit contracted ${patGrowth.toFixed(1)}% YoY, disqualifying an immediate BUY rating.`
    );
  }
  if (priceVsSma200Pct !== null && priceVsSma200Pct <= -10) {
    buyDisqualifiers.push(
      `Share price trades ${Math.abs(priceVsSma200Pct).toFixed(1)}% below its 200-day moving average (long-term downtrend).`
    );
  }
  if (ret1yPct !== null && ret1yPct <= -15 && (revGrowth === null || revGrowth < 8)) {
    buyDisqualifiers.push(
      `Stock is down ${Math.abs(ret1yPct).toFixed(1)}% over the past year with muted revenue growth (${revGrowth !== null ? `${revGrowth.toFixed(1)}%` : 'N/A'}).`
    );
  }

  const round1 = (v: number) => Math.round(v * 10) / 10;

  let verdict: RecommendationVerdict;
  let adjustedOverallScore = scores.overallScore;
  if (overriddenByDataCoverage) {
    verdict = 'INSUFFICIENT DATA';
  } else if (
    scores.overallScore < thresholds.holdMin ||
    scores.fundamentalScore < 45 ||
    severeDowntrend ||
    earningsContractionRisk
  ) {
    verdict = 'AVOID';
    if (adjustedOverallScore >= thresholds.holdMin) {
      // Smooth proportional risk compression so live pillar % changes ALWAYS move the rating % smoothly
      let factor = 0.78;
      if (severeDowntrend && earningsContractionRisk) factor = 0.68;
      else if (patGrowth !== null && patGrowth <= -30) factor = 0.72;
      else if (ret1yPct !== null && ret1yPct <= -25) factor = 0.74;
      const compressed = round1(scores.overallScore * factor);
      adjustedOverallScore = Math.max(15, Math.min(thresholds.holdMin - 0.5, compressed));
    }
    if (severeDowntrend) {
      guardrailNotes.push(
        `Bearish trend guardrail triggered: Technical Score is ${scores.technicalScore.toFixed(1)}/100${ret1yPct !== null ? ` with ${ret1yPct}% 1-year return` : ''}${ret3mPct !== null ? ` and ${ret3mPct}% 3-month momentum` : ''}.`
      );
    }
    if (earningsContractionRisk && patGrowth !== null) {
      guardrailNotes.push(
        `Earnings contraction guardrail triggered: Net profit declined ${patGrowth.toFixed(1)}% YoY${pe !== null ? ` while trading at ${pe.toFixed(1)}x P/E` : ''}.`
      );
    }
  } else if (scores.overallScore >= thresholds.buyMin && buyDisqualifiers.length === 0) {
    verdict = 'BUY';
  } else {
    verdict = 'HOLD';
    if (adjustedOverallScore >= thresholds.buyMin && buyDisqualifiers.length > 0) {
      // Smoothly map [buyMin..98] into [holdMin + 2 .. buyMin - 0.5] so live moves remain visible
      const holdRange = thresholds.buyMin - 0.5 - (thresholds.holdMin + 2);
      const excessRatio = Math.min(1, (scores.overallScore - thresholds.buyMin) / (98 - thresholds.buyMin));
      const penaltyRatio = Math.min(0.45, buyDisqualifiers.length * 0.12);
      adjustedOverallScore = round1(
        thresholds.holdMin + 2 + holdRange * (0.55 + 0.45 * excessRatio) * (1 - penaltyRatio)
      );
      guardrailNotes.push(...buyDisqualifiers.slice(0, 2));
    }
  }

  // Sync Confidence Score directly with the live 3-pillar weighted score (or data coverage if insufficient data)
  // so the Final Verdict dial moves smoothly in real time with Fundamental, Technical, and Market Sentiment bars.
  const fScore = scores.fundamentalScore;
  const tScore = scores.technicalScore;
  const sScore = scores.marketSentimentScore;
  const covScore = scores.dataCoverageScore;

  const calibratedConfidence =
    verdict === 'INSUFFICIENT DATA'
      ? Math.min(45, covScore)
      : adjustedOverallScore;

  const guardrailDelta = round1(adjustedOverallScore - scores.overallScore);
  const baseSummary = scores.formulaSummary;
  const effF = baseSummary?.effectiveFundamentalPct ?? Math.round(scores.weights.fundamentalWeight * 85);
  const effT = baseSummary?.effectiveTechnicalPct ?? 85 - effF;
  const effS = baseSummary?.effectiveSentimentPct ?? 15;

  const updatedOverallFormula =
    guardrailDelta < 0
      ? `(${fScore.toFixed(1)}% × ${effF}%) + (${tScore.toFixed(1)}% × ${effT}%) + (${sScore.toFixed(1)}% × ${effS}%) = ${scores.overallScore.toFixed(1)}% → ${guardrailDelta.toFixed(1)}% risk guardrail = ${adjustedOverallScore.toFixed(1)}%`
      : `(${fScore.toFixed(1)}% × ${effF}%) + (${tScore.toFixed(1)}% × ${effT}%) + (${sScore.toFixed(1)}% × ${effS}%) = ${adjustedOverallScore.toFixed(1)}%`;

  const updatedConfidenceFormula =
    verdict === 'INSUFFICIENT DATA'
      ? `Capped to Data Coverage (${covScore}%) because minimum verified data threshold was not met`
      : `Live weighted 3-pillar score (${adjustedOverallScore.toFixed(1)}%): ${effF}% Fundamental (${fScore.toFixed(1)}%) + ${effT}% Technical (${tScore.toFixed(1)}%) + ${effS}% Market Sentiment (${sScore.toFixed(1)}%)${guardrailDelta < 0 ? ` with ${guardrailDelta.toFixed(1)}% risk guardrail` : ''}`;

  const effectiveScores: ScoreBreakdown = {
    ...scores,
    overallScore: adjustedOverallScore,
    recommendationConfidence: calibratedConfidence,
    formulaSummary: baseSummary
      ? {
          ...baseSummary,
          overallFormula: updatedOverallFormula,
          confidenceFormula: updatedConfidenceFormula,
          guardrailAdjustment: guardrailDelta,
        }
      : undefined,
  };

  // 3. Build deterministic quantitative forward outlook
  const outlook = buildForwardOutlook({
    verdict,
    listing,
    quote,
    rawFundamentals,
    fundamentals,
    technicals,
    scores: effectiveScores,
    ret1yPct,
    ret3mPct,
  });

  // 4. Generate dynamic Pros & Cons strictly from calculated metrics
  const positiveFactors: InsightItem[] = [];
  const negativeFactors: InsightItem[] = [];

  for (const m of fundamentals.metrics) {
    if (m.value === null) continue;
    if (m.status === 'Positive') {
      positiveFactors.push({
        title: `${m.name}: ${m.formattedValue}`,
        detail: m.interpretation,
        metricRef: m.id,
      });
    } else if (m.status === 'Negative') {
      negativeFactors.push({
        title: `${m.name}: ${m.formattedValue}`,
        detail: m.interpretation,
        metricRef: m.id,
      });
    }
  }

  const bullishTech = technicals.indicators.filter((t) => t.signal === 'Bullish');
  const bearishTech = technicals.indicators.filter((t) => t.signal === 'Bearish');

  if (bullishTech.length >= 3) {
    positiveFactors.push({
      title: `Constructive Technical Trend (${bullishTech.length} Bullish Signals)`,
      detail: `${bullishTech
        .slice(0, 3)
        .map((t) => t.name.split(' (')[0])
        .join(', ')} show bullish alignment.`,
      metricRef: 'technical_bullish',
    });
  }
  if (bearishTech.length >= 3) {
    negativeFactors.push({
      title: `Weak Price Momentum (${bearishTech.length} Bearish Signals)`,
      detail: `${bearishTech
        .slice(0, 3)
        .map((t) => t.name.split(' (')[0])
        .join(', ')} indicate downward technical pressure.`,
      metricRef: 'technical_bearish',
    });
  }
  if (ret1yPct !== null && ret1yPct <= -12) {
    negativeFactors.unshift({
      title: `1-Year Price Drawdown: ${ret1yPct}%`,
      detail: `Share price has declined ${Math.abs(ret1yPct)}% over the past 12 months, reflecting sustained market weakness.`,
      metricRef: 'ret1y',
    });
  } else if (ret1yPct !== null && ret1yPct >= 15) {
    positiveFactors.unshift({
      title: `Strong 1-Year Outperformance: +${ret1yPct}%`,
      detail: `Share price gained +${ret1yPct}% over the past 12 months with sustained buying interest.`,
      metricRef: 'ret1y',
    });
  }

  if (negativeFactors.length === 0 && (verdict === 'HOLD' || verdict === 'AVOID')) {
    fundamentals.metrics
      .filter((m) => m.value !== null && m.status === 'Neutral')
      .slice(0, 3)
      .forEach((m) => {
        negativeFactors.push({
          title: `${m.name}: ${m.formattedValue} (Sub-optimal / Neutral)`,
          detail: m.interpretation,
          metricRef: m.id,
        });
      });
  }

  // 5. Explicit "Can I buy this stock? Why BUY / HOLD / AVOID?" decision reasoning
  let decisionHeadline: string;
  const decisionReasons: string[] = [];

  if (verdict === 'INSUFFICIENT DATA') {
    decisionHeadline = `Cannot issue a reliable buy/sell call — INSUFFICIENT DATA (${scores.dataCoverageScore}/100 coverage)`;
    if (overrideReason) decisionReasons.push(overrideReason);
    decisionReasons.push(
      'Without enough verified financial statement metrics and historical trading sessions, issuing a BUY, HOLD, or AVOID rating would be misleading.'
    );
  } else if (verdict === 'BUY') {
    decisionHeadline = `Favorable Risk-Reward — BUY (${effectiveScores.overallScore}/100)`;
    decisionReasons.push(
      `Strong aligned profile: Fundamental Score ${effectiveScores.fundamentalScore}/100 and Technical Score ${effectiveScores.technicalScore}/100 with no earnings or trend red flags.`
    );
    positiveFactors.slice(0, 3).forEach((p) => {
      decisionReasons.push(`Strength: ${p.title} — ${p.detail}`);
    });
    if (negativeFactors.length > 0) {
      decisionReasons.push(`Watchpoint: ${negativeFactors[0].title} — ${negativeFactors[0].detail}`);
    }
  } else if (verdict === 'HOLD') {
    decisionHeadline = `Wait Before Adding Fresh Capital — HOLD (${effectiveScores.overallScore}/100)`;
    if (guardrailNotes.length > 0) {
      guardrailNotes.forEach((note) => decisionReasons.push(`Why Hold Instead of Buying Now: ${note}`));
    } else {
      decisionReasons.push(
        `Overall score of ${effectiveScores.overallScore}/100 sits below the BUY threshold (${thresholds.buyMin}/100) — fundamentals (${effectiveScores.fundamentalScore}/100) and technicals (${effectiveScores.technicalScore}/100) show mixed signals.`
      );
    }
    negativeFactors.slice(0, 2).forEach((n) => {
      decisionReasons.push(`Key Concern: ${n.title} — ${n.detail}`);
    });
    if (positiveFactors.length > 0) {
      decisionReasons.push(
        `Why Not Sell Immediately: ${positiveFactors[0].title} — ${positiveFactors[0].detail}`
      );
    }
  } else {
    decisionHeadline = `Do Not Buy Right Now — AVOID (${effectiveScores.overallScore}/100)`;
    if (guardrailNotes.length > 0) {
      guardrailNotes.forEach((note) => decisionReasons.push(`Why Avoid Buying: ${note}`));
    } else {
      decisionReasons.push(
        `Overall score of ${effectiveScores.overallScore}/100 falls below the minimum HOLD threshold (${thresholds.holdMin}/100), signaling weak fundamentals (${effectiveScores.fundamentalScore}/100) and/or bearish technical momentum (${effectiveScores.technicalScore}/100).`
      );
    }
    negativeFactors.slice(0, 3).forEach((n) => {
      decisionReasons.push(`Red Flag: ${n.title} — ${n.detail}`);
    });
  }

  // Build concise summary reasons
  const reasons: string[] = [];
  if (overriddenByDataCoverage && overrideReason) {
    reasons.push(overrideReason);
  }
  guardrailNotes.slice(0, 1).forEach((n) => reasons.push(n));
  positiveFactors.slice(0, 3).forEach((p) => reasons.push(p.title));
  negativeFactors.slice(0, 2).forEach((n) => reasons.push(n.title));
  if (reasons.length === 0) {
    reasons.push(
      `Balanced financial profile with Fundamental Score ${scores.fundamentalScore}/100 and Technical Score ${scores.technicalScore}/100.`
    );
  }

  // What could change the recommendation
  const whatCouldChange: string[] = [];
  if (verdict === 'INSUFFICIENT DATA') {
    whatCouldChange.push(
      'Availability of complete annual financial statements and at least 200 days of historical OHLCV price data.'
    );
  } else if (verdict === 'HOLD') {
    whatCouldChange.push(
      `An upgrade to BUY requires Overall Score >= ${thresholds.buyMin}/100 with Fundamental >= 58, supportive Technical trend, and positive earnings trajectory.`
    );
    whatCouldChange.push(
      `A downgrade to AVOID will trigger if earnings contract sharply or price breaks down below key support (${outlook.keySupport !== null ? `₹${outlook.keySupport.toLocaleString('en-IN')}` : 'SMA 50/200'}).`
    );
  } else if (verdict === 'BUY') {
    whatCouldChange.push(
      `A breakdown below key support (${outlook.keySupport !== null ? `₹${outlook.keySupport.toLocaleString('en-IN')}` : 'SMA 50/200'}) or an earnings slowdown could downgrade this rating to HOLD.`
    );
  } else {
    whatCouldChange.push(
      `Recovery in net profit growth, valuation cooling, and price reclaiming key resistance (${outlook.keyResistance !== null ? `₹${outlook.keyResistance.toLocaleString('en-IN')}` : 'SMA 50/200'}) to lift Technical Score above 55.`
    );
  }

  // Structured Risk Analysis
  const risks: RiskItem[] = [];

  if (patGrowth !== null && patGrowth < -5) {
    risks.push({
      category: 'Earnings Contraction',
      severity: patGrowth < -15 ? 'High' : 'Moderate',
      description: `Net profit declined ${patGrowth.toFixed(1)}% YoY, directly pressuring valuation multiples and forward return potential.`,
    });
  }

  if (
    rawFundamentals.debtToEquity !== null &&
    rawFundamentals.debtToEquity > 1.0 &&
    listing.sector !== 'Banking & Finance'
  ) {
    risks.push({
      category: 'Balance Sheet Leverage',
      severity: rawFundamentals.debtToEquity > 1.8 ? 'High' : 'Moderate',
      description: `Debt-to-Equity stands at ${rawFundamentals.debtToEquity.toFixed(
        2
      )}x, increasing sensitivity to elevated interest rates.`,
    });
  }

  if (rawFundamentals.trailingPE !== null && rawFundamentals.trailingPE > 32) {
    risks.push({
      category: 'Valuation Compression',
      severity: rawFundamentals.trailingPE > 45 ? 'High' : 'Moderate',
      description: `Trailing P/E of ${rawFundamentals.trailingPE.toFixed(
        1
      )}x leaves limited margin of safety if earnings growth decelerates.`,
    });
  }

  if (rawFundamentals.revenueGrowthPct !== null && rawFundamentals.revenueGrowthPct < 3) {
    risks.push({
      category: 'Top-Line Slowdown',
      severity: rawFundamentals.revenueGrowthPct < 0 ? 'High' : 'Moderate',
      description: `YoY revenue growth of ${rawFundamentals.revenueGrowthPct.toFixed(
        1
      )}% indicates muted demand momentum in ${listing.sector}.`,
    });
  }

  if (rawFundamentals.freeCashFlow !== null && rawFundamentals.freeCashFlow < 0) {
    risks.push({
      category: 'Negative Free Cash Flow',
      severity: 'High',
      description:
        'Capital outlays or working capital requirements currently exceed operating cash inflows.',
    });
  }

  const atr = technicals.indicators.find((i) => i.id === 'atr14');
  if (atr?.value && quote.currentPrice && (atr.value / quote.currentPrice) * 100 > 2.5) {
    risks.push({
      category: 'Price Volatility',
      severity: 'Moderate',
      description: `14-day Average True Range represents ${(
        (atr.value / quote.currentPrice) *
        100
      ).toFixed(2)}% of share price, signaling elevated daily swings.`,
    });
  }

  if (scores.dataCoverageScore < 80) {
    risks.push({
      category: 'Data Completeness Limitation',
      severity: scores.dataCoverageScore < 55 ? 'High' : 'Low',
      description: `Only ${scores.dataCoverageScore}% of fundamental and technical metrics were available from the market data feed.`,
    });
  }

  risks.push({
    category: 'Market & Macro Cyclicality',
    severity: 'Low',
    description: `As an NSE/BSE listed ${listing.sector} equity, returns remain subject to Indian macroeconomic policy, INR currency swings, and institutional FII/DII flows.`,
  });

  return {
    verdict,
    decisionHeadline,
    decisionReasons,
    overriddenByDataCoverage,
    overrideReason,
    scores: effectiveScores,
    outlook,
    reasons,
    positiveFactors: positiveFactors.slice(0, 8),
    negativeFactors: negativeFactors.slice(0, 8),
    whatCouldChange,
    risks,
    analyzedAtIso: new Date().toISOString(),
  };
}

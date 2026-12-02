import type {
  OHLCVBar,
  TechnicalAnalysisResult,
  TechnicalIndicatorItem,
  TechnicalSignal,
} from '../types.ts';

function calcSMA(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = Number((sum / period).toFixed(2));
  }
  return out;
}

function calcEMA(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let prev = sum / period;
  out[period - 1] = Number(prev.toFixed(2));
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = Number(prev.toFixed(2));
  }
  return out;
}

function calcRSI(closes: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;

  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  out[period] =
    avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] =
      avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
  }
  return out;
}

export function analyzeTechnicals(bars: OHLCVBar[]): TechnicalAnalysisResult {
  const n = bars.length;
  const closes = bars.map((b) => b.close);
  const highs = bars.map((b) => b.high);
  const lows = bars.map((b) => b.low);
  const volumes = bars.map((b) => b.volume);
  const latestClose = n > 0 ? closes[n - 1] : null;

  const sma20Arr = calcSMA(closes, 20);
  const sma50Arr = calcSMA(closes, 50);
  const sma200Arr = calcSMA(closes, 200);
  const ema12Arr = calcEMA(closes, 12);
  const ema26Arr = calcEMA(closes, 26);
  const rsi14Arr = calcRSI(closes, 14);

  // MACD (12, 26, 9)
  const macdLineArr: Array<number | null> = new Array(n).fill(null);
  const validMacdVals: number[] = [];
  const validMacdIndices: number[] = [];
  for (let i = 0; i < n; i++) {
    if (ema12Arr[i] !== null && ema26Arr[i] !== null) {
      const m = Number(((ema12Arr[i] as number) - (ema26Arr[i] as number)).toFixed(2));
      macdLineArr[i] = m;
      validMacdVals.push(m);
      validMacdIndices.push(i);
    }
  }
  const macdSignalRaw = calcEMA(validMacdVals, 9);
  const macdSignalArr: Array<number | null> = new Array(n).fill(null);
  const macdHistArr: Array<number | null> = new Array(n).fill(null);
  validMacdIndices.forEach((idx, pos) => {
    const sig = macdSignalRaw[pos];
    if (sig !== null && macdLineArr[idx] !== null) {
      macdSignalArr[idx] = sig;
      macdHistArr[idx] = Number(((macdLineArr[idx] as number) - sig).toFixed(2));
    }
  });

  // Bollinger Bands (20, 2)
  const bbUpperArr: Array<number | null> = new Array(n).fill(null);
  const bbLowerArr: Array<number | null> = new Array(n).fill(null);
  if (n >= 20) {
    for (let i = 19; i < n; i++) {
      const slice = closes.slice(i - 19, i + 1);
      const mean = sma20Arr[i] as number;
      const variance = slice.reduce((acc, v) => acc + (v - mean) ** 2, 0) / 20;
      const std = Math.sqrt(variance);
      bbUpperArr[i] = Number((mean + 2 * std).toFixed(2));
      bbLowerArr[i] = Number((mean - 2 * std).toFixed(2));
    }
  }

  // ATR 14
  let atr14: number | null = null;
  if (n >= 15) {
    const trs: number[] = [];
    for (let i = 1; i < n; i++) {
      const tr = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
      trs.push(tr);
    }
    let atr = trs.slice(0, 14).reduce((a, b) => a + b, 0) / 14;
    for (let i = 14; i < trs.length; i++) {
      atr = (atr * 13 + trs[i]) / 14;
    }
    atr14 = Number(atr.toFixed(2));
  }

  // ADX 14
  let adx14: number | null = null;
  let plusDIVal: number | null = null;
  let minusDIVal: number | null = null;
  if (n >= 29) {
    const trArr: number[] = [];
    const plusDmArr: number[] = [];
    const minusDmArr: number[] = [];
    for (let i = 1; i < n; i++) {
      const upMove = highs[i] - highs[i - 1];
      const downMove = lows[i - 1] - lows[i];
      plusDmArr.push(upMove > downMove && upMove > 0 ? upMove : 0);
      minusDmArr.push(downMove > upMove && downMove > 0 ? downMove : 0);
      trArr.push(
        Math.max(
          highs[i] - lows[i],
          Math.abs(highs[i] - closes[i - 1]),
          Math.abs(lows[i] - closes[i - 1])
        )
      );
    }
    let smTr = trArr.slice(0, 14).reduce((a, b) => a + b, 0);
    let smPlus = plusDmArr.slice(0, 14).reduce((a, b) => a + b, 0);
    let smMinus = minusDmArr.slice(0, 14).reduce((a, b) => a + b, 0);
    const dxArr: number[] = [];
    for (let i = 14; i < trArr.length; i++) {
      smTr = smTr - smTr / 14 + trArr[i];
      smPlus = smPlus - smPlus / 14 + plusDmArr[i];
      smMinus = smMinus - smMinus / 14 + minusDmArr[i];
      const pdi = smTr > 0 ? (100 * smPlus) / smTr : 0;
      const mdi = smTr > 0 ? (100 * smMinus) / smTr : 0;
      const dx = pdi + mdi > 0 ? (100 * Math.abs(pdi - mdi)) / (pdi + mdi) : 0;
      dxArr.push(dx);
      if (i === trArr.length - 1) {
        plusDIVal = Number(pdi.toFixed(1));
        minusDIVal = Number(mdi.toFixed(1));
      }
    }
    if (dxArr.length >= 14) {
      let adx = dxArr.slice(0, 14).reduce((a, b) => a + b, 0) / 14;
      for (let i = 14; i < dxArr.length; i++) {
        adx = (adx * 13 + dxArr[i]) / 14;
      }
      adx14 = Number(adx.toFixed(2));
    }
  }

  // Stochastic Oscillator (14, 3)
  let stochK: number | null = null;
  let stochD: number | null = null;
  if (n >= 16) {
    const kSeries: number[] = [];
    for (let i = 13; i < n; i++) {
      const hh = Math.max(...highs.slice(i - 13, i + 1));
      const ll = Math.min(...lows.slice(i - 13, i + 1));
      const k = hh !== ll ? ((closes[i] - ll) / (hh - ll)) * 100 : 50;
      kSeries.push(k);
    }
    stochK = Number(kSeries[kSeries.length - 1].toFixed(2));
    const dSlice = kSeries.slice(-3);
    stochD = Number((dSlice.reduce((a, b) => a + b, 0) / dSlice.length).toFixed(2));
  }

  // OBV
  let obvLatest: number | null = null;
  let obvPrev20: number | null = null;
  if (n >= 21) {
    let obv = 0;
    const obvSeries: number[] = [0];
    for (let i = 1; i < n; i++) {
      if (closes[i] > closes[i - 1]) obv += volumes[i];
      else if (closes[i] < closes[i - 1]) obv -= volumes[i];
      obvSeries.push(obv);
    }
    obvLatest = obvSeries[obvSeries.length - 1];
    obvPrev20 = obvSeries[obvSeries.length - 21];
  }

  // ROC 12
  let roc12: number | null = null;
  if (n >= 13 && closes[n - 13] !== 0) {
    roc12 = Number((((closes[n - 1] - closes[n - 13]) / closes[n - 13]) * 100).toFixed(2));
  }

  // CCI 20
  let cci20: number | null = null;
  if (n >= 20) {
    const tpSlice: number[] = [];
    for (let i = n - 20; i < n; i++) {
      tpSlice.push((highs[i] + lows[i] + closes[i]) / 3);
    }
    const meanTp = tpSlice.reduce((a, b) => a + b, 0) / 20;
    const meanDev = tpSlice.reduce((a, b) => a + Math.abs(b - meanTp), 0) / 20;
    if (meanDev > 0) {
      cci20 = Number(((tpSlice[tpSlice.length - 1] - meanTp) / (0.015 * meanDev)).toFixed(2));
    }
  }

  // MFI 14
  let mfi14: number | null = null;
  if (n >= 15) {
    let posFlow = 0;
    let negFlow = 0;
    for (let i = n - 14; i < n; i++) {
      const tp = (highs[i] + lows[i] + closes[i]) / 3;
      const prevTp = (highs[i - 1] + lows[i - 1] + closes[i - 1]) / 3;
      const mf = tp * volumes[i];
      if (tp > prevTp) posFlow += mf;
      else if (tp < prevTp) negFlow += mf;
    }
    if (negFlow === 0 && posFlow > 0) mfi14 = 100;
    else if (negFlow > 0) {
      const mfr = posFlow / negFlow;
      mfi14 = Number((100 - 100 / (1 + mfr)).toFixed(2));
    }
  }

  const last = n - 1;
  const indicators: TechnicalIndicatorItem[] = [];

  const pushMA = (
    id: string,
    name: string,
    val: number | null,
    periodLabel: string,
    requiredBars: number
  ) => {
    const sufficient = val !== null && n >= requiredBars;
    let signal: TechnicalSignal = 'Insufficient Data';
    let interp = `Requires ${requiredBars} trading days (${n} available).`;
    if (sufficient && val !== null && latestClose !== null) {
      if (latestClose > val * 1.005) {
        signal = 'Bullish';
        interp = `Price (₹${latestClose.toFixed(2)}) trades above ${name} (₹${val.toFixed(2)}).`;
      } else if (latestClose < val * 0.995) {
        signal = 'Bearish';
        interp = `Price (₹${latestClose.toFixed(2)}) trades below ${name} (₹${val.toFixed(2)}).`;
      } else {
        signal = 'Neutral';
        interp = `Price consolidating near ${name} (₹${val.toFixed(2)}).`;
      }
    }
    indicators.push({
      id,
      name,
      value: sufficient ? val : null,
      formattedValue: sufficient && val !== null ? `₹${val.toFixed(2)}` : 'N/A',
      period: periodLabel,
      signal,
      interpretation: interp,
      requiredBars,
      availableBars: n,
      sufficientData: sufficient,
    });
  };

  pushMA('sma20', 'Simple Moving Average (SMA 20)', sma20Arr[last] ?? null, '20 Days', 20);
  pushMA('sma50', 'Simple Moving Average (SMA 50)', sma50Arr[last] ?? null, '50 Days', 50);
  pushMA('sma200', 'Simple Moving Average (SMA 200)', sma200Arr[last] ?? null, '200 Days', 200);
  pushMA('ema12', 'Exponential Moving Average (EMA 12)', ema12Arr[last] ?? null, '12 Days', 12);
  pushMA('ema26', 'Exponential Moving Average (EMA 26)', ema26Arr[last] ?? null, '26 Days', 26);

  // 6. RSI 14
  const rsi = n >= 15 ? rsi14Arr[last] ?? null : null;
  let rsiSig: TechnicalSignal = 'Insufficient Data';
  let rsiInterp = `Requires 15 trading days (${n} available).`;
  if (rsi !== null) {
    if (rsi >= 70) {
      rsiSig = 'Bearish';
      rsiInterp = `RSI at ${rsi.toFixed(1)} indicates overbought territory (>= 70).`;
    } else if (rsi <= 30) {
      rsiSig = 'Bullish';
      rsiInterp = `RSI at ${rsi.toFixed(1)} indicates oversold rebound zone (<= 30).`;
    } else if (rsi >= 52) {
      rsiSig = 'Bullish';
      rsiInterp = `Positive momentum regime (RSI ${rsi.toFixed(1)} in 52–70 zone).`;
    } else if (rsi <= 45) {
      rsiSig = 'Bearish';
      rsiInterp = `Weak momentum (RSI ${rsi.toFixed(1)} below 45).`;
    } else {
      rsiSig = 'Neutral';
      rsiInterp = `Balanced momentum (RSI ${rsi.toFixed(1)}).`;
    }
  }
  indicators.push({
    id: 'rsi14',
    name: 'Relative Strength Index (RSI 14)',
    value: rsi,
    formattedValue: rsi !== null ? rsi.toFixed(2) : 'N/A',
    period: '14 Days',
    signal: rsiSig,
    interpretation: rsiInterp,
    requiredBars: 15,
    availableBars: n,
    sufficientData: rsi !== null,
  });

  // 7, 8, 9 MACD, Signal, Histogram
  const macdVal = n >= 35 ? macdLineArr[last] ?? null : null;
  const macdSigVal = n >= 35 ? macdSignalArr[last] ?? null : null;
  const macdHistVal = n >= 35 ? macdHistArr[last] ?? null : null;

  indicators.push({
    id: 'macd',
    name: 'MACD Line (12, 26)',
    value: macdVal,
    formattedValue: macdVal !== null ? macdVal.toFixed(2) : 'N/A',
    period: '12, 26 Days',
    signal:
      macdVal === null
        ? 'Insufficient Data'
        : macdVal > 0
        ? 'Bullish'
        : macdVal < 0
        ? 'Bearish'
        : 'Neutral',
    interpretation:
      macdVal === null
        ? `Requires 35 trading days (${n} available).`
        : macdVal > 0
        ? 'EMA 12 sits above EMA 26, confirming upward trend bias.'
        : 'EMA 12 sits below EMA 26, reflecting downward trend pressure.',
    requiredBars: 35,
    availableBars: n,
    sufficientData: macdVal !== null,
  });

  indicators.push({
    id: 'macdSignal',
    name: 'MACD Signal Line (9)',
    value: macdSigVal,
    formattedValue: macdSigVal !== null ? macdSigVal.toFixed(2) : 'N/A',
    period: '9-Day EMA of MACD',
    signal:
      macdVal !== null && macdSigVal !== null
        ? macdVal > macdSigVal
          ? 'Bullish'
          : 'Bearish'
        : 'Insufficient Data',
    interpretation:
      macdVal !== null && macdSigVal !== null
        ? macdVal > macdSigVal
          ? 'MACD line is above its 9-day signal line.'
          : 'MACD line remains below its 9-day signal line.'
        : `Requires 35 trading days (${n} available).`,
    requiredBars: 35,
    availableBars: n,
    sufficientData: macdSigVal !== null,
  });

  indicators.push({
    id: 'macdHist',
    name: 'MACD Histogram',
    value: macdHistVal,
    formattedValue: macdHistVal !== null ? macdHistVal.toFixed(2) : 'N/A',
    period: '12, 26, 9',
    signal:
      macdHistVal === null
        ? 'Insufficient Data'
        : macdHistVal > 0
        ? 'Bullish'
        : macdHistVal < 0
        ? 'Bearish'
        : 'Neutral',
    interpretation:
      macdHistVal === null
        ? `Requires 35 trading days (${n} available).`
        : macdHistVal > 0
        ? 'Positive histogram spread suggests accelerating upside momentum.'
        : 'Negative histogram spread points to bearish momentum.',
    requiredBars: 35,
    availableBars: n,
    sufficientData: macdHistVal !== null,
  });

  // 10. Bollinger Bands
  const bbu = n >= 20 ? bbUpperArr[last] ?? null : null;
  const bbl = n >= 20 ? bbLowerArr[last] ?? null : null;
  let bbSig: TechnicalSignal = 'Insufficient Data';
  let bbInterp = `Requires 20 trading days (${n} available).`;
  if (bbu !== null && bbl !== null && latestClose !== null) {
    if (latestClose >= bbu * 0.99) {
      bbSig = 'Bearish';
      bbInterp = `Price near upper Bollinger Band (₹${bbu.toFixed(2)}), potential near-term resistance.`;
    } else if (latestClose <= bbl * 1.01) {
      bbSig = 'Bullish';
      bbInterp = `Price near lower Bollinger Band (₹${bbl.toFixed(2)}), testing support.`;
    } else {
      bbSig = 'Neutral';
      bbInterp = `Price trading inside bands (₹${bbl.toFixed(2)} – ₹${bbu.toFixed(2)}).`;
    }
  }
  indicators.push({
    id: 'bollinger',
    name: 'Bollinger Bands (20, 2)',
    value: bbu !== null && bbl !== null ? Number((bbu - bbl).toFixed(2)) : null,
    formattedValue:
      bbu !== null && bbl !== null ? `₹${bbl.toFixed(0)} – ₹${bbu.toFixed(0)}` : 'N/A',
    secondaryValue: bbu !== null && bbl !== null ? `Width ₹${(bbu - bbl).toFixed(1)}` : undefined,
    period: '20 Days, 2 SD',
    signal: bbSig,
    interpretation: bbInterp,
    requiredBars: 20,
    availableBars: n,
    sufficientData: bbu !== null && bbl !== null,
  });

  // 11. ATR 14
  indicators.push({
    id: 'atr14',
    name: 'Average True Range (ATR 14)',
    value: atr14,
    formattedValue: atr14 !== null ? `₹${atr14.toFixed(2)}` : 'N/A',
    secondaryValue:
      atr14 !== null && latestClose ? `${((atr14 / latestClose) * 100).toFixed(2)}% of price` : undefined,
    period: '14 Days',
    signal: atr14 !== null ? 'Neutral' : 'Insufficient Data',
    interpretation:
      atr14 !== null && latestClose
        ? `Average daily range of ₹${atr14.toFixed(2)} (${((atr14 / latestClose) * 100).toFixed(2)}% volatility).`
        : `Requires 15 trading days (${n} available).`,
    requiredBars: 15,
    availableBars: n,
    sufficientData: atr14 !== null,
  });

  // 12. ADX 14
  let adxSig: TechnicalSignal = 'Insufficient Data';
  let adxInterp = `Requires 29 trading days (${n} available).`;
  if (adx14 !== null && plusDIVal !== null && minusDIVal !== null) {
    if (adx14 >= 25) {
      adxSig = plusDIVal > minusDIVal ? 'Bullish' : 'Bearish';
      adxInterp = `Strong trend (ADX ${adx14.toFixed(1)}): +DI (${plusDIVal}) vs -DI (${minusDIVal}).`;
    } else {
      adxSig = 'Neutral';
      adxInterp = `Weak or range-bound trend (ADX ${adx14.toFixed(1)} < 25).`;
    }
  }
  indicators.push({
    id: 'adx14',
    name: 'Average Directional Index (ADX 14)',
    value: adx14,
    formattedValue: adx14 !== null ? adx14.toFixed(2) : 'N/A',
    secondaryValue:
      plusDIVal !== null && minusDIVal !== null ? `+DI ${plusDIVal} / -DI ${minusDIVal}` : undefined,
    period: '14 Days',
    signal: adxSig,
    interpretation: adxInterp,
    requiredBars: 29,
    availableBars: n,
    sufficientData: adx14 !== null,
  });

  // 13. Stochastic Oscillator
  let stochSig: TechnicalSignal = 'Insufficient Data';
  let stochInterp = `Requires 16 trading days (${n} available).`;
  if (stochK !== null && stochD !== null) {
    if (stochK > 80) {
      stochSig = 'Bearish';
      stochInterp = `Overbought oscillator (%K ${stochK.toFixed(1)}, %D ${stochD.toFixed(1)}).`;
    } else if (stochK < 20) {
      stochSig = 'Bullish';
      stochInterp = `Oversold oscillator (%K ${stochK.toFixed(1)}, %D ${stochD.toFixed(1)}).`;
    } else if (stochK > stochD) {
      stochSig = 'Bullish';
      stochInterp = `%K (${stochK.toFixed(1)}) crossed above %D (${stochD.toFixed(1)}).`;
    } else {
      stochSig = 'Bearish';
      stochInterp = `%K (${stochK.toFixed(1)}) sits below %D (${stochD.toFixed(1)}).`;
    }
  }
  indicators.push({
    id: 'stochastic',
    name: 'Stochastic Oscillator (14, 3)',
    value: stochK,
    formattedValue:
      stochK !== null && stochD !== null ? `%K ${stochK.toFixed(1)} / %D ${stochD.toFixed(1)}` : 'N/A',
    period: '14, 3 Days',
    signal: stochSig,
    interpretation: stochInterp,
    requiredBars: 16,
    availableBars: n,
    sufficientData: stochK !== null,
  });

  // 14. OBV
  let obvSig: TechnicalSignal = 'Insufficient Data';
  let obvInterp = `Requires 21 trading days (${n} available).`;
  if (obvLatest !== null && obvPrev20 !== null) {
    if (obvLatest > obvPrev20) {
      obvSig = 'Bullish';
      obvInterp = '20-day On-Balance Volume trend shows net accumulation.';
    } else if (obvLatest < obvPrev20) {
      obvSig = 'Bearish';
      obvInterp = '20-day On-Balance Volume trend indicates net distribution.';
    } else {
      obvSig = 'Neutral';
      obvInterp = 'Volume accumulation is flat over the past 20 trading days.';
    }
  }
  indicators.push({
    id: 'obv',
    name: 'On-Balance Volume (OBV)',
    value: obvLatest,
    formattedValue:
      obvLatest !== null
        ? `${(obvLatest / 1e6).toFixed(2)}M`
        : 'N/A',
    period: '20-Day Trend',
    signal: obvSig,
    interpretation: obvInterp,
    requiredBars: 21,
    availableBars: n,
    sufficientData: obvLatest !== null,
  });

  // 15. ROC 12
  let rocSig: TechnicalSignal = 'Insufficient Data';
  let rocInterp = `Requires 13 trading days (${n} available).`;
  if (roc12 !== null) {
    if (roc12 > 1.5) {
      rocSig = 'Bullish';
      rocInterp = `Positive 12-day price velocity (+${roc12.toFixed(2)}%).`;
    } else if (roc12 < -1.5) {
      rocSig = 'Bearish';
      rocInterp = `Negative 12-day price velocity (${roc12.toFixed(2)}%).`;
    } else {
      rocSig = 'Neutral';
      rocInterp = `Flat 12-day momentum (${roc12.toFixed(2)}%).`;
    }
  }
  indicators.push({
    id: 'roc12',
    name: 'Rate of Change (ROC 12)',
    value: roc12,
    formattedValue: roc12 !== null ? `${roc12.toFixed(2)}%` : 'N/A',
    period: '12 Days',
    signal: rocSig,
    interpretation: rocInterp,
    requiredBars: 13,
    availableBars: n,
    sufficientData: roc12 !== null,
  });

  // 16. CCI 20
  let cciSig: TechnicalSignal = 'Insufficient Data';
  let cciInterp = `Requires 20 trading days (${n} available).`;
  if (cci20 !== null) {
    if (cci20 > 100) {
      cciSig = 'Bullish';
      cciInterp = `CCI at ${cci20.toFixed(1)} (> +100) reflects strong upward impulse.`;
    } else if (cci20 < -100) {
      cciSig = 'Bearish';
      cciInterp = `CCI at ${cci20.toFixed(1)} (< -100) indicates downward weakness.`;
    } else {
      cciSig = 'Neutral';
      cciInterp = `CCI at ${cci20.toFixed(1)} remains within normal [-100, +100] channel.`;
    }
  }
  indicators.push({
    id: 'cci20',
    name: 'Commodity Channel Index (CCI 20)',
    value: cci20,
    formattedValue: cci20 !== null ? cci20.toFixed(2) : 'N/A',
    period: '20 Days',
    signal: cciSig,
    interpretation: cciInterp,
    requiredBars: 20,
    availableBars: n,
    sufficientData: cci20 !== null,
  });

  // 17. MFI 14
  let mfiSig: TechnicalSignal = 'Insufficient Data';
  let mfiInterp = `Requires 15 trading days (${n} available).`;
  if (mfi14 !== null) {
    if (mfi14 >= 80) {
      mfiSig = 'Bearish';
      mfiInterp = `MFI at ${mfi14.toFixed(1)} flags volume-weighted overbought condition.`;
    } else if (mfi14 <= 20) {
      mfiSig = 'Bullish';
      mfiInterp = `MFI at ${mfi14.toFixed(1)} flags volume-weighted oversold zone.`;
    } else if (mfi14 >= 52) {
      mfiSig = 'Bullish';
      mfiInterp = `Healthy capital inflow pressure (MFI ${mfi14.toFixed(1)}).`;
    } else {
      mfiSig = 'Neutral';
      mfiInterp = `Balanced money flow (MFI ${mfi14.toFixed(1)}).`;
    }
  }
  indicators.push({
    id: 'mfi14',
    name: 'Money Flow Index (MFI 14)',
    value: mfi14,
    formattedValue: mfi14 !== null ? mfi14.toFixed(2) : 'N/A',
    period: '14 Days',
    signal: mfiSig,
    interpretation: mfiInterp,
    requiredBars: 15,
    availableBars: n,
    sufficientData: mfi14 !== null,
  });

  const chartSeries = bars.slice(-180).map((b, idx) => {
    const origIdx = Math.max(0, bars.length - 180) + idx;
    return {
      date: b.date,
      close: b.close,
      sma20: sma20Arr[origIdx] ?? null,
      sma50: sma50Arr[origIdx] ?? null,
      sma200: sma200Arr[origIdx] ?? null,
      rsi14: rsi14Arr[origIdx] ?? null,
      macd: macdLineArr[origIdx] ?? null,
      macdSignal: macdSignalArr[origIdx] ?? null,
      macdHist: macdHistArr[origIdx] ?? null,
      bbUpper: bbUpperArr[origIdx] ?? null,
      bbLower: bbLowerArr[origIdx] ?? null,
    };
  });

  return {
    indicators,
    availableCount: indicators.filter((ind) => ind.sufficientData).length,
    totalCount: indicators.length,
    tradingDaysAvailable: n,
    chartSeries,
  };
}

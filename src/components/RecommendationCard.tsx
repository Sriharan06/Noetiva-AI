import { AlertTriangle, Calculator, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  GeminiExplanationPayload,
  RecommendationResult,
  RecommendationVerdict,
} from '../types/stock.ts';

interface RecommendationCardProps {
  symbol?: string;
  companyName: string;
  recommendation: RecommendationResult;
  aiExplanation?: GeminiExplanationPayload | null;
  aiLoading?: boolean;
  onUpdateWeights: (fundamentalWeight: number, technicalWeight: number) => void;
}

function verdictStyle(verdict: RecommendationVerdict): {
  text: string;
  accentHex: string;
  trackHex: string;
  border: string;
  bg: string;
  headerBorder: string;
  label: string;
} {
  switch (verdict) {
    case 'BUY':
      return {
        text: 'text-emerald-700',
        accentHex: '#059669',
        trackHex: '#d1fae5',
        border: 'border-emerald-200',
        bg: 'bg-emerald-50/70',
        headerBorder: 'border-emerald-300',
        label: 'BUY',
      };
    case 'HOLD':
      return {
        text: 'text-amber-700',
        accentHex: '#d97706',
        trackHex: '#fef3c7',
        border: 'border-amber-200',
        bg: 'bg-amber-50/70',
        headerBorder: 'border-amber-300',
        label: 'HOLD',
      };
    case 'AVOID':
      return {
        text: 'text-rose-700',
        accentHex: '#e11d48',
        trackHex: '#ffe4e6',
        border: 'border-rose-200',
        bg: 'bg-rose-50/70',
        headerBorder: 'border-rose-300',
        label: 'AVOID',
      };
    default:
      return {
        text: 'text-slate-700',
        accentHex: '#64748b',
        trackHex: '#e2e8f0',
        border: 'border-slate-300',
        bg: 'bg-slate-50',
        headerBorder: 'border-slate-300',
        label: 'INSUFFICIENT DATA',
      };
  }
}

function metricBarPalette(score: number): {
  barBg: string;
  trackBorder: string;
  pctText: string;
} {
  if (score >= 65) {
    return {
      barBg: 'bg-emerald-500',
      trackBorder: 'border-emerald-200',
      pctText: 'text-emerald-800',
    };
  }
  if (score >= 45) {
    return {
      barBg: 'bg-amber-500',
      trackBorder: 'border-amber-200',
      pctText: 'text-amber-800',
    };
  }
  return {
    barBg: 'bg-rose-500',
    trackBorder: 'border-rose-200',
    pctText: 'text-rose-800',
  };
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToCartesian(cx, cy, radius, startDeg);
  const end = polarToCartesian(cx, cy, radius, endDeg);
  const sweep = endDeg - startDeg;
  const largeArcFlag = sweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function ConfidenceGauge({
  confidence,
  accentHex,
  trackHex,
  textClass,
}: {
  confidence: number;
  accentHex: string;
  trackHex: string;
  textClass: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(confidence * 10) / 10));
  const displayPct = clamped.toFixed(1);
  const startDeg = 145;
  const sweepDeg = 250;
  const endDeg = startDeg + sweepDeg;
  const activeEndDeg = startDeg + (clamped / 100) * sweepDeg;

  const trackPath = describeArc(100, 100, 72, startDeg, endDeg);
  const activePath = clamped > 1 ? describeArc(100, 100, 72, startDeg, activeEndDeg) : '';

  const tip = polarToCartesian(100, 100, 58, activeEndDeg);
  const leftBase = polarToCartesian(100, 100, 4.5, activeEndDeg - 90);
  const rightBase = polarToCartesian(100, 100, 4.5, activeEndDeg + 90);
  const tail = polarToCartesian(100, 100, 10, activeEndDeg + 180);

  return (
    <div className="relative mx-auto flex w-44 flex-col items-center justify-center sm:w-48">
      <svg
        viewBox="0 0 200 200"
        className="h-44 w-44 sm:h-48 sm:w-48"
        role="img"
        aria-label={`Confidence Score ${displayPct}%`}
      >
        {/* Outer clean dial bezel */}
        <circle
          cx="100"
          cy="100"
          r="92"
          fill="#ffffff"
          stroke={trackHex}
          strokeWidth="2"
        />

        {/* Background gauge track */}
        <path
          d={trackPath}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Active confidence arc */}
        {activePath && (
          <path
            d={activePath}
            fill="none"
            stroke={accentHex}
            strokeWidth="12"
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        )}

        {/* Tapered instrument needle */}
        <polygon
          points={`${tip.x.toFixed(2)},${tip.y.toFixed(2)} ${leftBase.x.toFixed(2)},${leftBase.y.toFixed(2)} ${tail.x.toFixed(2)},${tail.y.toFixed(2)} ${rightBase.x.toFixed(2)},${rightBase.y.toFixed(2)}`}
          fill={accentHex}
          className="transition-all duration-500"
        />
        <circle cx="100" cy="100" r="6.5" fill="#ffffff" stroke={accentHex} strokeWidth="3" />
      </svg>

      {/* Centered lower readout inside dial gap */}
      <div className="pointer-events-none absolute bottom-4 left-0 right-0 flex flex-col items-center text-center">
        <span className="text-[11px] font-medium text-slate-500">Confidence Score:</span>
        <span className={`font-mono text-2xl font-bold leading-tight tabular-nums ${textClass}`}>
          {displayPct}%
        </span>
      </div>
    </div>
  );
}

function PillarProgressBar({
  label,
  sublabel,
  score,
}: {
  label: string;
  sublabel: string;
  score: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score * 10) / 10));
  const palette = metricBarPalette(clamped);

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900">{label}</span>
        <span className="text-[11px] text-slate-500">{sublabel}</span>
      </div>
      <div
        className={`flex items-center gap-2.5 rounded-full border ${palette.trackBorder} bg-white p-1`}
      >
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full ${palette.barBg} transition-all duration-500`}
            style={{ width: `${Math.max(4, clamped)}%` }}
          />
        </div>
        <span
          className={`w-12 pr-1.5 text-right font-mono text-xs font-bold tabular-nums ${palette.pctText}`}
        >
          {clamped.toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

export default function RecommendationCard({
  symbol,
  companyName,
  recommendation,
  aiExplanation,
  aiLoading,
  onUpdateWeights,
}: RecommendationCardProps) {
  const { scores, verdict, overriddenByDataCoverage, overrideReason } = recommendation;
  const style = verdictStyle(verdict);

  const [configOpen, setConfigOpen] = useState(false);
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [fundPct, setFundPct] = useState(Math.round(scores.weights.fundamentalWeight * 100));

  useEffect(() => {
    setFundPct(Math.round(scores.weights.fundamentalWeight * 100));
  }, [scores.weights.fundamentalWeight]);

  const handleApplyWeights = () => {
    const f = Math.min(90, Math.max(10, fundPct)) / 100;
    const t = Number((1 - f).toFixed(2));
    onUpdateWeights(f, t);
    setConfigOpen(false);
  };

  const effF = scores.formulaSummary?.effectiveFundamentalPct ?? Math.round(scores.weights.fundamentalWeight * 85);
  const effT = scores.formulaSummary?.effectiveTechnicalPct ?? 85 - effF;
  const effS = scores.formulaSummary?.effectiveSentimentPct ?? 15;

  const sentimentScore =
    typeof scores.marketSentimentScore === 'number'
      ? scores.marketSentimentScore
      : Math.round((scores.fundamentalScore + scores.technicalScore) / 2);

  const sentimentLabel =
    scores.marketSentimentLabel ??
    (sentimentScore >= 65 ? 'Bullish' : sentimentScore >= 45 ? 'Neutral' : 'Bearish');

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
      {/* Top Final Verdict Header Row */}
      <div className="relative flex flex-col items-center justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row">
        <div className="hidden sm:block sm:w-44 text-left text-xs text-slate-500">
          <div>
            Analyzed:{' '}
            <span className="font-mono text-slate-700">
              {new Date(recommendation.analyzedAtIso).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                dateStyle: 'medium',
                timeStyle: 'short',
              })}{' '}
              IST
            </span>
          </div>
        </div>

        {/* Centered Final Verdict + Ticker Frame */}
        <div
          className={`flex flex-col items-center rounded-md border ${style.headerBorder} bg-white px-7 py-2 text-center`}
        >
          <h2 className="font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            Final Verdict
          </h2>
          <div className="mt-0.5 flex items-center gap-2">
            {symbol && (
              <span className="font-mono text-sm font-semibold tracking-wide text-slate-800">
                {symbol}
              </span>
            )}
            <span className="text-xs text-slate-500 truncate max-w-[220px]">{companyName}</span>
          </div>
        </div>

        {/* Right Controls: How % Works + Weights Toggle */}
        <div className="flex sm:w-52 items-center justify-end gap-2">
          {scores.formulaSummary && (
            <button
              type="button"
              onClick={() => setFormulaOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                formulaOpen
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              <Calculator className="h-3.5 w-3.5" />
              <span>How % Works</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfigOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Weights</span>
          </button>
        </div>
      </div>

      {formulaOpen && scores.formulaSummary && (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <span className="font-semibold text-slate-900">
              Live Percentage Calculation Breakdown ({symbol || companyName})
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              BUY ≥ {scores.thresholds.buyMin} · HOLD {scores.thresholds.holdMin}–{scores.thresholds.buyMin - 1} · AVOID &lt; {scores.thresholds.holdMin}
            </span>
          </div>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-[155px_1fr]">
              <dt className="font-semibold text-slate-800">Fundamental Health</dt>
              <dd className="font-mono text-[11px] text-slate-700">
                {scores.formulaSummary.fundamentalFormula}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-[155px_1fr]">
              <dt className="font-semibold text-slate-800">Technical Trend</dt>
              <dd className="font-mono text-[11px] text-slate-700">
                {scores.formulaSummary.technicalFormula}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-[155px_1fr]">
              <dt className="font-semibold text-slate-800">Market Sentiment</dt>
              <dd className="font-mono text-[11px] text-slate-700">
                {scores.formulaSummary.sentimentFormula}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 border-t border-slate-200 pt-2 sm:grid-cols-[155px_1fr]">
              <dt className="font-semibold text-slate-900">Overall Score</dt>
              <dd className="font-mono text-[11px] font-semibold text-slate-900">
                {scores.formulaSummary.overallFormula}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-[155px_1fr]">
              <dt className="font-semibold text-slate-900">Confidence Score</dt>
              <dd className="font-mono text-[11px] font-semibold text-slate-900">
                {scores.formulaSummary.confidenceFormula}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {configOpen && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="text-slate-700">
              Fundamental Weight:{' '}
              <span className="font-mono font-semibold text-blue-600">{fundPct}%</span>
            </label>
            <input
              type="range"
              min={10}
              max={90}
              step={5}
              value={fundPct}
              onChange={(e) => setFundPct(Number(e.target.value))}
              className="w-40 accent-blue-600"
            />
            <span className="text-slate-600">
              Technical Weight:{' '}
              <span className="font-mono font-semibold text-cyan-700">{100 - fundPct}%</span>
            </span>
          </div>
          <button
            type="button"
            onClick={handleApplyWeights}
            className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
          >
            Recalculate Score
          </button>
        </div>
      )}

      {/* Main 3-Zone Final Verdict Visual Panel (Confidence Dial | RATING | 3 Pillar Bars) */}
      <div className="grid grid-cols-1 items-center gap-6 border-b border-slate-200 py-6 lg:grid-cols-[210px_1fr_330px]">
        {/* Left: Circular Confidence Gauge Dial */}
        <ConfidenceGauge
          confidence={scores.recommendationConfidence}
          accentHex={style.accentHex}
          trackHex={style.trackHex}
          textClass={style.text}
        />

        {/* Center: Prominent RATING Callout */}
        <div className="flex flex-col items-center justify-center text-center">
          <div
            className={`font-display text-3xl font-extrabold tracking-tight sm:text-4xl ${style.text}`}
          >
            RATING: {style.label}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span>
              Overall Score:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {scores.overallScore.toFixed(1)}/100
              </strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Mix:{' '}
              <span className="font-mono tabular-nums text-slate-700">
                {effF}% F / {effT}% T / {effS}% S
              </span>
            </span>
          </div>
          <p className="mt-1.5 max-w-xs text-[11px] text-slate-500">
            Live weighted score of Fundamental Health ({effF}%), Technical Trend ({effT}%), and Market Sentiment ({effS}%) synced with market price.
          </p>
        </div>

        {/* Right: 3 Core Pillar Progress Bars */}
        <div className="space-y-4">
          <PillarProgressBar
            label="Fundamental Health"
            sublabel={`${scores.fundamentalFactorsCount} ratios evaluated`}
            score={scores.fundamentalScore}
          />
          <PillarProgressBar
            label="Technical Trend"
            sublabel={`${scores.technicalFactorsCount} indicators evaluated`}
            score={scores.technicalScore}
          />
          <PillarProgressBar
            label="Market Sentiment"
            sublabel={`${sentimentLabel} flow & news`}
            score={sentimentScore}
          />
        </div>
      </div>

      {overriddenByDataCoverage && overrideReason && (
        <div className="mt-4 flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <span className="font-semibold">INSUFFICIENT DATA Override Active: </span>
            <span>{overrideReason}</span>
          </div>
        </div>
      )}

      {/* Clear Buy / Hold / Avoid Buying Decision Rationale */}
      <div className={`mt-5 rounded-md border px-4 py-3.5 ${style.border} ${style.bg}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className={`text-xs font-semibold uppercase tracking-wide ${style.text}`}>
            Investment Decision: Can You Buy This Stock?
          </div>
          <span className={`font-mono text-xs font-bold ${style.text}`}>
            {recommendation.decisionHeadline}
          </span>
        </div>
        {recommendation.decisionReasons && recommendation.decisionReasons.length > 0 && (
          <ul className="mt-2.5 space-y-1.5 text-xs text-slate-800">
            {recommendation.decisionReasons.map((reason, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className={`font-mono font-bold ${style.text}`}>•</span>
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Google Gemini AI explanation of Why AVOID / Don't Buy, HOLD, or BUY */}
        {(aiLoading ||
          aiExplanation?.sections?.verdictSummary ||
          (aiExplanation?.sections?.verdictReasons &&
            aiExplanation.sections.verdictReasons.length > 0)) && (
          <div className="mt-3.5 border-t border-slate-200/80 pt-3">
            <div className={`flex items-center gap-1.5 text-xs font-semibold ${style.text}`}>
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>
                {verdict === 'AVOID'
                  ? "Google Gemini AI: Why You Shouldn't Buy / Avoid"
                  : verdict === 'HOLD'
                  ? 'Google Gemini AI: Why Wait / Hold Before Buying'
                  : verdict === 'BUY'
                  ? 'Google Gemini AI: Why This Stock Rates BUY'
                  : 'Google Gemini AI Explanation'}
              </span>
            </div>
            {aiLoading && !aiExplanation?.sections?.verdictSummary ? (
              <p className="mt-1.5 text-xs text-slate-500">
                Generating Google Gemini explanation for this {verdict} rating…
              </p>
            ) : (
              <>
                {aiExplanation?.sections?.verdictSummary && (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
                    {aiExplanation.sections.verdictSummary}
                  </p>
                )}
                {aiExplanation?.sections?.verdictReasons &&
                  aiExplanation.sections.verdictReasons.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-slate-800">
                      {aiExplanation.sections.verdictReasons.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className={`font-mono font-bold ${style.text}`}>→</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Quantitative Forward Outlook & Projected Price Range */}
      {recommendation.outlook && verdict !== 'INSUFFICIENT DATA' && (
        <div className="mt-4 rounded-md border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <span className="text-xs font-semibold text-slate-900">
              {recommendation.outlook.horizonLabel}
            </span>
            <span
              className={`font-mono text-xs font-semibold ${
                recommendation.outlook.direction === 'Bullish'
                  ? 'text-emerald-700'
                  : recommendation.outlook.direction === 'Bearish'
                  ? 'text-rose-700'
                  : 'text-amber-700'
              }`}
            >
              Trend Bias: {recommendation.outlook.direction}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="text-[11px] text-slate-500">Projected Price Range</div>
              <div className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                {recommendation.outlook.projectedLow !== null &&
                recommendation.outlook.projectedHigh !== null
                  ? `₹${recommendation.outlook.projectedLow.toLocaleString('en-IN', { maximumFractionDigits: 0 })} – ₹${recommendation.outlook.projectedHigh.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
                  : 'N/A'}
              </div>
              <div
                className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                  recommendation.outlook.expectedReturnMaxPct < 0
                    ? 'text-rose-600'
                    : recommendation.outlook.expectedReturnMinPct > 0
                    ? 'text-emerald-600'
                    : 'text-slate-600'
                }`}
              >
                {recommendation.outlook.expectedReturnMinPct > 0 ? '+' : ''}
                {recommendation.outlook.expectedReturnMinPct}% to{' '}
                {recommendation.outlook.expectedReturnMaxPct > 0 ? '+' : ''}
                {recommendation.outlook.expectedReturnMaxPct}%
              </div>
            </div>

            <div className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="text-[11px] text-slate-500">Key Support Zone</div>
              <div className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                {recommendation.outlook.keySupport !== null
                  ? `₹${recommendation.outlook.keySupport.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
                  : 'N/A'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">Technical downside floor</div>
            </div>

            <div className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="text-[11px] text-slate-500">Key Resistance Zone</div>
              <div className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                {recommendation.outlook.keyResistance !== null
                  ? `₹${recommendation.outlook.keyResistance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
                  : 'N/A'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">Overhead breakout level</div>
            </div>

            <div className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="text-[11px] text-slate-500">Valuation Check</div>
              <div
                className={`mt-0.5 font-mono font-semibold ${
                  recommendation.outlook.valuationSignal === 'Undervalued'
                    ? 'text-emerald-700'
                    : recommendation.outlook.valuationSignal === 'Overvalued'
                    ? 'text-rose-700'
                    : 'text-slate-800'
                }`}
              >
                {recommendation.outlook.valuationSignal}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">vs. sector P/E &amp; P/B</div>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-700">
            {recommendation.outlook.trendSummary}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-400">
            {recommendation.outlook.disclaimer}
          </p>
        </div>
      )}

      {/* Reasons & What could change */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h3 className="text-xs font-semibold text-slate-900">
            Primary Drivers Behind Rating
          </h3>
          <ul className="mt-2.5 space-y-2 text-xs text-slate-700">
            {recommendation.reasons.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="font-mono text-slate-500">{i + 1}.</span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-900">
            What Could Change This Recommendation
          </h3>
          <ul className="mt-2.5 space-y-2 text-xs text-slate-600">
            {recommendation.whatCouldChange.map((w, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-blue-600">·</span>
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

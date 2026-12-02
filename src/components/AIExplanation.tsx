import { RefreshCw, Sparkles } from 'lucide-react';
import { GeminiExplanationPayload, RecommendationVerdict } from '../types/stock.ts';

interface AIExplanationProps {
  symbol: string;
  verdict?: RecommendationVerdict;
  explanation: GeminiExplanationPayload | null;
  loading: boolean;
  onGenerate: () => void;
}

const SECTION_LABELS: Array<{
  key: keyof Omit<
    NonNullable<GeminiExplanationPayload['sections']>,
    'verdictSummary' | 'verdictReasons'
  >;
  title: string;
}> = [
  { key: 'financialCondition', title: '1. Financial Condition' },
  { key: 'fundamentalStrengths', title: '2. Fundamental Strengths' },
  { key: 'fundamentalWeaknesses', title: '3. Fundamental Weaknesses' },
  { key: 'technicalSignals', title: '4. Technical Signals' },
  { key: 'positiveIndicators', title: '5. Positive Indicators' },
  { key: 'negativeIndicators', title: '6. Negative Indicators' },
  { key: 'importantRisks', title: '7. Important Risks' },
  { key: 'peerComparison', title: '8. Peer Comparison' },
  { key: 'dataLimitations', title: '9. Data Limitations' },
  { key: 'investorConsiderations', title: '10. Investor Considerations' },
];

export default function AIExplanation({
  symbol,
  verdict,
  explanation,
  loading,
  onGenerate,
}: AIExplanationProps) {
  const verdictBannerStyle =
    verdict === 'AVOID'
      ? {
          box: 'border-rose-200 bg-rose-50/80',
          heading: 'text-rose-800',
          bullet: 'text-rose-600',
          title: `Why Google Gemini Advises: Don't Buy / AVOID (${symbol})`,
        }
      : verdict === 'HOLD'
      ? {
          box: 'border-amber-200 bg-amber-50/80',
          heading: 'text-amber-800',
          bullet: 'text-amber-600',
          title: `Why Google Gemini Advises: Wait / HOLD (${symbol})`,
        }
      : verdict === 'BUY'
      ? {
          box: 'border-emerald-200 bg-emerald-50/80',
          heading: 'text-emerald-800',
          bullet: 'text-emerald-600',
          title: `Why Google Gemini Supports: BUY (${symbol})`,
        }
      : {
          box: 'border-slate-200 bg-slate-50',
          heading: 'text-slate-800',
          bullet: 'text-slate-600',
          title: `Google Gemini Verdict Explanation (${symbol})`,
        };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            AI Research Explanation ({symbol})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Powered by Google Gemini strictly from server-verified metrics and scores. Cannot override the deterministic verdict.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onGenerate}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Analyzing with Gemini…' : 'Regenerate Memo'}</span>
        </button>
      </div>

      {loading ? (
        <div className="mt-5 space-y-4">
          <div className="h-24 rounded-md border border-slate-200 bg-slate-100 animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-20 rounded border border-slate-200 bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : !explanation ? (
        <div className="mt-4 text-xs text-slate-500">
          AI research memo runs automatically with your stock report. Click "Regenerate Memo" to re-run narrative synthesis for {symbol}.
        </div>
      ) : !explanation.available || !explanation.sections ? (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          {explanation.error ||
            'AI explanation is temporarily unavailable. Deterministic scores and financial metrics remain fully operational.'}
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {(explanation.sections.verdictSummary ||
            (explanation.sections.verdictReasons &&
              explanation.sections.verdictReasons.length > 0)) && (
            <div className={`rounded-md border p-4 ${verdictBannerStyle.box}`}>
              <div className={`flex items-center gap-1.5 text-xs font-semibold ${verdictBannerStyle.heading}`}>
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>{verdictBannerStyle.title}</span>
              </div>
              {explanation.sections.verdictSummary && (
                <p className="mt-2 text-xs leading-relaxed text-slate-800">
                  {explanation.sections.verdictSummary}
                </p>
              )}
              {explanation.sections.verdictReasons &&
                explanation.sections.verdictReasons.length > 0 && (
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-800">
                    {explanation.sections.verdictReasons.map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className={`font-mono font-bold ${verdictBannerStyle.bullet}`}>
                          •
                        </span>
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
            {SECTION_LABELS.map(({ key, title }) => (
              <div key={key} className="border-b border-slate-200 pb-4">
                <h3 className="text-xs font-semibold text-blue-700">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                  {explanation.sections?.[key]}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

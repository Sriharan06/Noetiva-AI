import { FileText } from 'lucide-react';
import {
  CompleteStockAnalysis,
  GeminiExplanationPayload,
  HistoricalAnalysisRecord,
} from '../types/stock.ts';

interface ReportsPageProps {
  analysis: CompleteStockAnalysis | null;
  aiExplanation: GeminiExplanationPayload | null;
  history: HistoricalAnalysisRecord[];
  onSelectAndAnalyze: (symbol: string) => void;
}

export default function ReportsPage({
  analysis,
  aiExplanation,
  history,
  onSelectAndAnalyze,
}: ReportsPageProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Equity Research Reports
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Review structured buy, hold, and avoid reports with fundamental metrics, technical indicators, peer comparisons, risks, and AI commentary.
            </p>
          </div>
        </div>

        {analysis && (
          <div className="mt-6 space-y-5 border-t border-slate-200 pt-5 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                <div className="text-slate-500">Active Company</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {analysis.listing.companyName} ({analysis.listing.nseSymbol})
                </div>
                <div className="mt-1 font-mono text-slate-600">
                  Verdict: {analysis.recommendation.verdict} · {analysis.recommendation.scores.overallScore}/100
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                <div className="text-slate-500">Included Quantitative Tables</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {analysis.fundamentals.availableCount} Fundamentals · {analysis.technicals.availableCount} Technicals
                </div>
                <div className="mt-1 text-slate-600">
                  Plus {analysis.peers.length} peer comparisons & {analysis.recommendation.risks.length} risks
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                <div className="text-slate-500">AI Explanation Attachment</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {aiExplanation?.available ? 'Ready & Included' : 'Unavailable'}
                </div>
                <div className="mt-1 text-slate-600">
                  {aiExplanation?.available
                    ? `Model: ${aiExplanation.model}`
                    : aiExplanation?.error || 'Deterministic report ready for review'}
                </div>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  Decision Verdict & Rationale
                </span>
                <span className="font-mono font-semibold text-blue-700">
                  {analysis.recommendation.decisionHeadline}
                </span>
              </div>
              <ul className="space-y-1.5 text-slate-700">
                {analysis.recommendation.decisionReasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-blue-600">•</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                <div>
                  <div className="font-semibold text-emerald-700 mb-1">
                    Key Pros ({analysis.recommendation.positiveFactors.length})
                  </div>
                  <ul className="space-y-1 text-slate-600">
                    {analysis.recommendation.positiveFactors.slice(0, 4).map((p, i) => (
                      <li key={i}>+ {p.title}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-rose-700 mb-1">
                    Key Cons ({analysis.recommendation.negativeFactors.length})
                  </div>
                  <ul className="space-y-1 text-slate-600">
                    {analysis.recommendation.negativeFactors.slice(0, 4).map((c, i) => (
                      <li key={i}>− {c.title}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Saved Analysis Archive */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Saved Analysis History Archive
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Open any previously tracked analysis to review its latest metrics and verdict
          </p>
        </div>

        {history.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            No saved historical snapshots found. Click "Track Snapshot" on any stock dashboard to archive point-in-time evaluations.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 text-xs hover:bg-slate-50"
              >
                <div className="flex items-start gap-3">
                  <FileText className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {item.companyName} ({item.symbol})
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {new Date(item.analyzedAtIso).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                      })}{' '}
                      IST · Score {item.overallScore}/100 · {item.recommendation}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectAndAnalyze(item.symbol)}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline self-start sm:self-center"
                >
                  Open in Dashboard →
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

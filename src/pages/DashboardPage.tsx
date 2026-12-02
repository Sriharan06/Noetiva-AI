import { ExternalLink } from 'lucide-react';
import AIExplanation from '../components/AIExplanation.tsx';
import DataFreshness from '../components/DataFreshness.tsx';
import OverviewCards from '../components/OverviewCards.tsx';
import PeerComparison from '../components/PeerComparison.tsx';
import ProsCons from '../components/ProsCons.tsx';
import RecommendationCard from '../components/RecommendationCard.tsx';
import RiskAnalysis from '../components/RiskAnalysis.tsx';
import StockChart from '../components/StockChart.tsx';
import StockHeader from '../components/StockHeader.tsx';
import {
  CompleteStockAnalysis,
  GeminiExplanationPayload,
  HistoricalAnalysisRecord,
  NavSection,
} from '../types/stock.ts';

interface DashboardPageProps {
  analysis: CompleteStockAnalysis | null;
  loading: boolean;
  refreshingLive: boolean;
  error: string | null;
  savingSnapshot: boolean;
  aiExplanation: GeminiExplanationPayload | null;
  aiLoading: boolean;
  symbolHistory: HistoricalAnalysisRecord[];
  onSelectSymbol: (symbol: string) => void;
  onRefreshLive: () => void;
  onSaveSnapshot: () => void;
  onUpdateWeights: (fw: number, tw: number) => void;
  onGenerateAI: () => void;
  onNavigate: (section: NavSection) => void;
}

export default function DashboardPage({
  analysis,
  loading,
  refreshingLive,
  error,
  savingSnapshot,
  aiExplanation,
  aiLoading,
  symbolHistory,
  onSelectSymbol,
  onRefreshLive,
  onSaveSnapshot,
  onUpdateWeights,
  onGenerateAI,
  onNavigate,
}: DashboardPageProps) {
  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-28 rounded-lg border border-slate-200 bg-slate-100 animate-pulse" />
        <div className="h-36 rounded-lg border border-slate-200 bg-slate-100 animate-pulse" />
        <div className="h-96 rounded-lg border border-slate-200 bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  if (!analysis) {
    const quickPicks = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'ITC', 'SUNPHARMA', 'BAJFINANCE'];
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Select an NSE/BSE Company to Analyze
        </h2>
        <p className="mt-1.5 text-xs text-slate-500">
          Search for any verified Indian stock in the bar above, or pick a company below to open its live dashboard.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {quickPicks.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => onSelectSymbol(sym)}
              className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-mono text-xs font-medium text-slate-700 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              {sym}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <StockHeader
        listing={analysis.listing}
        quote={analysis.quote}
        savingSnapshot={savingSnapshot}
        refreshing={refreshingLive}
        onRefreshLive={onRefreshLive}
        onSaveSnapshot={onSaveSnapshot}
      />

      <DataFreshness freshness={analysis.quote.freshness} />

      <OverviewCards
        overview={analysis.fundamentals.overviewCards}
        sector={analysis.listing.sector}
      />

      <RecommendationCard
        symbol={analysis.listing.nseSymbol}
        companyName={analysis.listing.companyName}
        recommendation={analysis.recommendation}
        aiExplanation={aiExplanation}
        aiLoading={aiLoading}
        onUpdateWeights={onUpdateWeights}
      />

      <ProsCons
        positiveFactors={analysis.recommendation.positiveFactors}
        negativeFactors={analysis.recommendation.negativeFactors}
      />

      <StockChart
        symbol={analysis.listing.nseSymbol}
        initialHistory={analysis.initialHistory}
        quote={analysis.quote}
        fundamentals={analysis.fundamentals}
        statements={analysis.statements}
      />

      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-5 py-3.5 text-xs">
        <span className="text-slate-700">
          Need all {analysis.fundamentals.totalCount} Fundamental Ratios, Financial Statements, and {analysis.technicals.totalCount} Technical Indicators?
        </span>
        <button
          type="button"
          onClick={() => onNavigate('analysis')}
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline whitespace-nowrap shrink-0"
        >
          Open Full Stock Analysis →
        </button>
      </div>

      <PeerComparison
        peers={analysis.peers}
        sector={analysis.listing.sector}
        onSelectSymbol={onSelectSymbol}
      />

      <AIExplanation
        symbol={analysis.listing.nseSymbol}
        verdict={analysis.recommendation.verdict}
        explanation={aiExplanation}
        loading={aiLoading}
        onGenerate={onGenerateAI}
      />

      <RiskAnalysis risks={analysis.recommendation.risks} />

      {/* Historical Recommendation Tracking + Market News */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Historical Recommendation Tracking ({analysis.listing.nseSymbol})
            </h2>
            <span className="font-mono text-xs text-slate-500">
              {symbolHistory.length} snapshots
            </span>
          </div>

          {symbolHistory.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              No saved snapshots for {analysis.listing.nseSymbol} yet. Click "Track Snapshot" above to log a historical score record.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-2 pr-3">Date (IST)</th>
                    <th className="py-2 px-2 text-right">Price</th>
                    <th className="py-2 px-2 text-right">Score</th>
                    <th className="py-2 pl-2">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {symbolHistory.slice(0, 8).map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 text-slate-600">
                        {new Date(rec.analyzedAtIso).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-800">
                        {rec.price ? `₹${rec.price.toFixed(2)}` : 'N/A'}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-900 font-semibold">
                        {rec.overallScore}/100
                      </td>
                      <td className="py-2 pl-2 font-semibold text-blue-700">{rec.recommendation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Recent Market News
            </h2>
            <span className="font-mono text-xs text-slate-500">
              {analysis.news.length} headlines
            </span>
          </div>

          {analysis.news.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              No recent company headlines returned by the market wire.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200">
              {analysis.news.map((item, idx) => (
                <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-start gap-1.5 text-xs font-medium text-slate-800 hover:text-blue-600"
                  >
                    <span>{item.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 mt-0.5 opacity-60 group-hover:opacity-100" />
                  </a>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {item.publisher} ·{' '}
                    {new Date(item.publishedAtIso).toLocaleDateString('en-IN')}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

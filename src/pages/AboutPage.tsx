export default function AboutPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          About Noetiva AI Methodology
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Noetiva AI is an analytical equity research platform focused exclusively on Indian companies listed on the National Stock Exchange (NSE) and Bombay Stock Exchange (BSE). Every metric, indicator, and score is calculated deterministically on the server from verified exchange data.
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Scoring Formula & Recommendation Thresholds
        </h2>
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800">
          Overall Score = (Fundamental × 51%) + (Technical × 34%) + (Market Sentiment × 15%)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Overall Score</th>
                <th className="py-2 px-4">Verdict</th>
                <th className="py-2 pl-4">Conditions & Override Rules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              <tr>
                <td className="py-2.5 pr-4 font-mono">68 – 100</td>
                <td className="py-2.5 px-4 font-mono font-semibold text-emerald-700">BUY</td>
                <td className="py-2.5 pl-4">Strong fundamentals (&ge; 62) aligned with constructive technical trend (&ge; 60) and no earnings contraction or long-term breakdown red flags.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-mono">50 – 67</td>
                <td className="py-2.5 px-4 font-mono font-semibold text-amber-700">HOLD</td>
                <td className="py-2.5 pl-4">Balanced valuation, sideways consolidation, or strong fundamentals awaiting technical trend confirmation.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-mono">0 – 49</td>
                <td className="py-2.5 px-4 font-mono font-semibold text-rose-700">AVOID</td>
                <td className="py-2.5 pl-4">Low composite score, confirmed bearish downtrend below key moving averages, or sharp YoY earnings contraction with stretched valuation.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-mono">Override</td>
                <td className="py-2.5 px-4 font-mono font-semibold text-slate-700">INSUFFICIENT DATA</td>
                <td className="py-2.5 pl-4">Automatically overrides any score if Data Coverage &lt; 55/100 or fewer than 6 fundamental metrics / 30 price bars exist.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-3 text-xs leading-relaxed text-slate-600">
        <h2 className="font-display text-base font-semibold text-slate-900">
          AI Safeguards & Data Disclaimers
        </h2>
        <p>
          1. <strong className="text-slate-900">Unified Backend Pipeline & Authority:</strong> Server-side code automatically computes all 16 fundamental ratios, 17 technical indicators, peer rankings, Pros & Cons, and final BUY/HOLD/AVOID verdicts in one pass. Google Gemini explains those completed results and cannot fabricate numbers or alter recommendations.
        </p>
        <p>
          2. <strong className="text-slate-900">Latest / Live Exchange Quotes:</strong> Quotes and historical OHLCV bars are fetched directly from upstream NSE/BSE market feeds with freshness indicators.
        </p>
        <p>
          3. <strong className="text-slate-900">Not Investment Advice:</strong> Recommendation Confidence measures data completeness and fundamental-technical signal alignment, not a probability of financial profit. Always consult a SEBI-registered investment advisor before making capital decisions.
        </p>
      </section>
    </div>
  );
}

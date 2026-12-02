import Link from "next/link";

const STACK_LAYERS = [
  {
    layer: "Frontend",
    technology: "Next.js + React",
    role: "Interactive Indian stock dashboard, instant company search, OHLCV charts, fundamental/technical tables, and saved report history.",
  },
  {
    layer: "Backend & Engine",
    technology: "Python + FastAPI",
    role: "Async REST API, fundamental & technical ratio computations, weighted composite scoring, and transparent Buy / Hold / Avoid verdict logic.",
  },
  {
    layer: "Market Data API",
    technology: "Alpha Vantage API",
    role: "Indian NSE/BSE stock search, available prices (GLOBAL_QUOTE), daily historical series (TIME_SERIES_DAILY), statements (OVERVIEW, INCOME_STATEMENT, BALANCE_SHEET, CASH_FLOW), and company news (NEWS_SENTIMENT).",
  },
  {
    layer: "AI Reasoning",
    technology: "Google Gemini API",
    role: "Structured financial explanations, investment reasoning, pros/cons synthesis, and risk summaries grounded strictly in computed metrics and recent news.",
  },
  {
    layer: "Primary Database",
    technology: "PostgreSQL",
    role: "Persistent storage for verified Indian company profiles, recommendation audit history, and historical valuation snapshots via asyncpg.",
  },
  {
    layer: "High-Speed Cache",
    technology: "Redis",
    role: "Low-latency TTL caching for quotes (60s), daily history (1h), fundamentals (6h), news (15m), and Gemini explanations (12h).",
  },
];

export default function AboutPage() {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
          About Noetiva AI
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
          Deterministic Indian Equity Analysis Powered by Alpha Vantage &amp;
          Google Gemini
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
          Noetiva AI analyzes verified NSE and BSE listed Indian companies by
          fetching live market data, financial statements, historical OHLCV
          prices, and company news in the backend, calculating quantitative
          fundamental and technical scores in Python FastAPI, and generating
          grounded Buy, Hold, or Avoid reasoning with Google Gemini.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Core 6-Technology Architecture
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STACK_LAYERS.map((item) => (
            <div
              key={item.layer}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                {item.layer}
              </div>
              <div className="mt-1 text-base font-bold text-slate-900">
                {item.technology}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {item.role}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Scoring &amp; Verdict Rules
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Every recommendation is calculated transparently in Python before
            Gemini drafts the natural-language explanation:
          </p>
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800">
            Overall Score = (0.60 × Fundamental Score) + (0.40 × Technical
            Score)
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
            <li className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="font-semibold text-emerald-700">BUY</span>
              <span className="font-mono text-xs text-slate-700">
                Score ≥ 70.0 &amp; Sufficient Data Coverage
              </span>
            </li>
            <li className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="font-semibold text-amber-700">HOLD</span>
              <span className="font-mono text-xs text-slate-700">
                Score 45.0 – 69.9 (Explicit Hold Reasons Shown)
              </span>
            </li>
            <li className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="font-semibold text-rose-700">AVOID</span>
              <span className="font-mono text-xs text-slate-700">
                Score &lt; 45.0 (Explicit Avoid Reasons Shown)
              </span>
            </li>
            <li className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">
                INSUFFICIENT DATA
              </span>
              <span className="font-mono text-xs text-slate-600">
                Coverage &lt; 35% (Never Fabricated)
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Data Integrity &amp; Research Disclaimer
          </h2>
          <ul className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600">
            <li>
              <strong className="text-slate-900">No Synthetic Numbers:</strong>{" "}
              Missing financial ratios or unavailable Alpha Vantage fields are
              explicitly marked unavailable rather than approximated.
            </li>
            <li>
              <strong className="text-slate-900">Explicit Hold/Avoid Reasons:</strong>{" "}
              Whenever a stock receives a HOLD or AVOID verdict, Noetiva AI
              enumerates the exact fundamental and technical drivers behind that
              caution alongside full Pros, Cons, and Risks.
            </li>
            <li>
              <strong className="text-slate-900">Educational Use Only:</strong>{" "}
              Noetiva AI provides automated equity research for informational
              and educational purposes and is not SEBI-registered investment
              advice.
            </li>
          </ul>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Start Analyzing
            </Link>
            <Link
              href="/reports"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-500 hover:text-blue-700"
            >
              View Saved Reports
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

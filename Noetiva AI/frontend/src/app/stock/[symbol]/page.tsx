"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AIInsightPanel } from "@/components/AIInsightPanel";
import { FundamentalTable } from "@/components/FundamentalTable";
import { PriceChart } from "@/components/PriceChart";
import { RecommendationCard } from "@/components/RecommendationCard";
import { StockOverview } from "@/components/StockOverview";
import { TechnicalPanel } from "@/components/TechnicalPanel";
import { StockAnalysisPayload, fetchStockAnalysis } from "@/services/api";

export default function StockDetailPage() {
  const params = useParams<{ symbol: string }>();
  const symbol = decodeURIComponent(params.symbol || "WIPRO").toUpperCase();

  const [data, setData] = useState<StockAnalysisPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load full stock dashboard whenever the URL symbol changes
  useEffect(() => {
    const controller = new AbortController();

    async function loadInitialData() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchStockAnalysis(
          symbol,
          0.6,
          0.4,
          false,
          controller.signal
        );
        setData(result);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to load stock analysis."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadInitialData();
    return () => controller.abort();
  }, [symbol]);

  // Bypass Redis cache and pull the latest quote & analysis
  async function handleRefreshLive() {
    setRefreshing(true);
    try {
      const fresh = await fetchStockAnalysis(symbol, 0.6, 0.4, true);
      setData(fresh);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not refresh live price."
      );
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Loading Alpha Vantage analysis for {symbol}...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-8 text-center">
        <h1 className="text-xl font-bold text-rose-700">
          Unable to Analyze {symbol}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {error || "Company not verified on NSE/BSE."}
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Back to Search
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <StockOverview
        data={data}
        refreshing={refreshing}
        onRefreshLive={handleRefreshLive}
      />

      <RecommendationCard data={data} />

      <PriceChart
        symbol={data.company.symbol}
        initialBars={data.history}
        analysis={data}
      />

      <div id="analysis" className="space-y-6">
        <FundamentalTable
          metrics={data.fundamentals.metrics}
          availableCount={data.fundamentals.available_count}
          totalCount={data.fundamentals.total_count}
        />

        <TechnicalPanel
          indicators={data.technicals.indicators}
          availableBars={data.technicals.available_bars}
        />
      </div>

      <AIInsightPanel symbol={data.company.symbol} />

      {data.news && data.news.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Latest Company News &amp; Sentiment (Alpha Vantage)
          </h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {data.news.map((article, idx) => (
              <a
                key={idx}
                href={article.url}
                target="_blank"
                rel="noreferrer"
                className="block rounded-lg border border-slate-200 bg-slate-50 p-4 transition hover:border-blue-400 hover:bg-white"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{article.publisher}</span>
                  <span className="rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                    {article.sentiment}
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-semibold text-slate-900">
                  {article.title}
                </div>
                {article.summary && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                    {article.summary}
                  </p>
                )}
              </a>
            ))}
          </div>
        </section>
      )}

      {data.peers.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Sector Peers ({data.company.sector})
          </h2>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {data.peers.map((peer) => (
              <Link
                key={peer.symbol}
                href={`/stock/${peer.symbol}`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:border-blue-500 hover:bg-white hover:text-blue-700"
              >
                {peer.symbol} · {peer.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

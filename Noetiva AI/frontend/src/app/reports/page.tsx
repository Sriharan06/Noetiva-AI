"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { fetchRecentReports, ReportHistoryItem } from "@/services/api";

function verdictClasses(verdict: ReportHistoryItem["verdict"]): string {
  if (verdict === "BUY") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }
  if (verdict === "HOLD") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  if (verdict === "AVOID") {
    return "border-rose-200 bg-rose-50 text-rose-800";
  }
  return "border-slate-300 bg-slate-100 text-slate-700";
}

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"ALL" | "BUY" | "HOLD" | "AVOID">("ALL");

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchRecentReports(50);
      setReports(items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load saved reports from PostgreSQL."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const filtered =
    filter === "ALL"
      ? reports
      : reports.filter((item) => item.verdict === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
            PostgreSQL Audit Ledger
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            Saved Stock Analysis Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Historical Buy, Hold, and Avoid verdicts persisted automatically
            whenever an Indian stock is analyzed on Noetiva AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "BUY", "HOLD", "AVOID"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900"
              }`}
            >
              {tab}
            </button>
          ))}
          <button
            type="button"
            onClick={loadReports}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-500 hover:text-blue-700 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            No saved reports yet
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Search for an NSE or BSE company to run a live Alpha Vantage &amp;
            Gemini analysis. Every completed report is logged here in
            PostgreSQL.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            Search a Company
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Company</th>
                  <th className="px-4 py-3 font-semibold">Verdict</th>
                  <th className="px-4 py-3 font-semibold">Score</th>
                  <th className="px-4 py-3 font-semibold">Price (INR)</th>
                  <th className="px-4 py-3 font-semibold">Rationale</th>
                  <th className="px-4 py-3 font-semibold">Generated</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-slate-900">
                        {item.symbol}
                      </div>
                      <div className="text-xs text-slate-600">
                        {item.company_name}
                      </div>
                      {item.sector && (
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {item.sector}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-flex rounded-md border px-2.5 py-0.5 text-xs font-bold ${verdictClasses(
                          item.verdict
                        )}`}
                      >
                        {item.verdict}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono font-semibold text-slate-900">
                      {item.overall_score.toFixed(1)}/100
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono text-slate-800">
                      {item.price_at_verdict !== null
                        ? `₹${item.price_at_verdict.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        : "N/A"}
                    </td>
                    <td className="max-w-md px-4 py-3.5 align-top text-xs leading-relaxed text-slate-700">
                      {item.rationale}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs text-slate-500">
                      {item.created_at
                        ? new Date(item.created_at).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                      <Link
                        href={`/stock/${encodeURIComponent(item.symbol)}`}
                        className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100"
                      >
                        Open Report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

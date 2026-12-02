import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import Navbar from './components/Navbar.tsx';
import SearchBar from './components/SearchBar.tsx';
import AboutPage from './pages/AboutPage.tsx';
import DashboardPage from './pages/DashboardPage.tsx';
import HomePage from './pages/HomePage.tsx';
import ReportsPage from './pages/ReportsPage.tsx';
import StockAnalysisPage from './pages/StockAnalysisPage.tsx';
import { api } from './services/api.ts';
import {
  CompleteStockAnalysis,
  GeminiExplanationPayload,
  HistoricalAnalysisRecord,
  NavSection,
} from './types/stock.ts';

interface PageHistoryItem {
  section: NavSection;
  symbol: string | null;
}

const HISTORY_STORAGE_KEY = 'noetiva_analysis_history_v1';
const CLIENT_CACHE_TTL_MS = 10_000;
const LIVE_POLL_INTERVAL_MS = 10_000;

function loadStoredHistory(): HistoricalAnalysisRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoricalAnalysisRecord[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [pageHistory, setPageHistory] = useState<PageHistoryItem[]>([]);
  const [weights, setWeights] = useState<{ fw: number; tw: number }>({ fw: 0.6, tw: 0.4 });

  const [analysis, setAnalysis] = useState<CompleteStockAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState<boolean>(false);
  const [refreshingLive, setRefreshingLive] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [aiExplanation, setAiExplanation] = useState<GeminiExplanationPayload | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);

  const [history, setHistory] = useState<HistoricalAnalysisRecord[]>(() => loadStoredHistory());
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const analysisAbortRef = useRef<AbortController | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const activeKeyRef = useRef<string | null>(null);
  const clientCacheRef = useRef<
    Map<string, { data: CompleteStockAnalysis; expiresAt: number }>
  >(new Map());

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 5500);
  };

  const fetchAiInBackground = useCallback(
    async (symbol: string, fw: number, tw: number, forceRefresh = false) => {
      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;
      setAiLoading(true);
      try {
        const res = await api.getAIExplanation(
          symbol,
          { fundamentalWeight: fw, technicalWeight: tw, forceRefresh },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setAiExplanation(res);
        // Also warm client cache entry with the completed AI explanation
        const cacheKey = `${symbol}:${fw.toFixed(2)}:${tw.toFixed(2)}`;
        const cached = clientCacheRef.current.get(cacheKey);
        if (cached) {
          cached.data = { ...cached.data, aiExplanation: res };
        }
      } catch (err) {
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        setAiExplanation({
          available: false,
          model: 'gemini-4-hydrogen',
          generatedAtIso: new Date().toISOString(),
          error:
            err instanceof Error
              ? err.message
              : 'Unable to reach Google Gemini explanation service right now.',
        });
      } finally {
        if (!controller.signal.aborted) {
          setAiLoading(false);
        }
      }
    },
    []
  );

  const loadAnalysis = useCallback(
    async (symbol: string, fw = weights.fw, tw = weights.tw, isRefresh = false) => {
      const normalized = symbol.toUpperCase();
      const cacheKey = `${normalized}:${fw.toFixed(2)}:${tw.toFixed(2)}`;

      // Serve immediately from short-lived client cache unless user explicitly refreshed
      if (!isRefresh) {
        const cached = clientCacheRef.current.get(cacheKey);
        if (cached && Date.now() < cached.expiresAt) {
          analysisAbortRef.current?.abort();
          activeKeyRef.current = cacheKey;
          setAnalysis(cached.data);
          setAnalysisError(null);
          setAnalysisLoading(false);
          if (cached.data.aiExplanation) {
            setAiExplanation(cached.data.aiExplanation);
            setAiLoading(false);
          } else {
            setAiExplanation(null);
            fetchAiInBackground(normalized, fw, tw, false);
          }
          return;
        }
      }

      analysisAbortRef.current?.abort();
      aiAbortRef.current?.abort();
      const controller = new AbortController();
      analysisAbortRef.current = controller;
      activeKeyRef.current = cacheKey;

      if (isRefresh) {
        setRefreshingLive(true);
      } else {
        setAnalysisLoading(true);
        setAiExplanation(null);
        setAiLoading(false);
      }
      setAnalysisError(null);

      try {
        const res = await api.getCompleteAnalysis(
          normalized,
          {
            fundamentalWeight: fw,
            technicalWeight: tw,
            refresh: isRefresh,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;

        clientCacheRef.current.set(cacheKey, {
          data: res,
          expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
        });
        setAnalysis(res);
        setAnalysisLoading(false);
        setRefreshingLive(false);

        if (res.aiExplanation) {
          setAiExplanation(res.aiExplanation);
          setAiLoading(false);
        } else {
          setAiExplanation(null);
          // Load AI narrative asynchronously so the dashboard renders immediately
          fetchAiInBackground(res.listing.nseSymbol, fw, tw, false);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!isRefresh) {
          setAnalysis(null);
        }
        setAnalysisError(
          err instanceof Error ? err.message : `Unable to load analysis for ${normalized}.`
        );
        setAnalysisLoading(false);
        setRefreshingLive(false);
      }
    },
    [weights.fw, weights.tw, fetchAiInBackground]
  );

  useEffect(() => {
    if (
      selectedSymbol &&
      (activeSection === 'dashboard' ||
        activeSection === 'analysis' ||
        activeSection === 'reports')
    ) {
      const targetKey = `${selectedSymbol.toUpperCase()}:${weights.fw.toFixed(2)}:${weights.tw.toFixed(2)}`;
      if (activeKeyRef.current !== targetKey) {
        loadAnalysis(selectedSymbol, weights.fw, weights.tw, false);
      }
    }
  }, [activeSection, selectedSymbol, weights.fw, weights.tw, loadAnalysis]);

  // Automatic live market polling every 15s while viewing a stock so price ticks dynamically update all percentages
  useEffect(() => {
    if (!selectedSymbol || (activeSection !== 'dashboard' && activeSection !== 'analysis')) {
      return;
    }

    const normalized = selectedSymbol.toUpperCase();
    const cacheKey = `${normalized}:${weights.fw.toFixed(2)}:${weights.tw.toFixed(2)}`;
    let cancelled = false;
    let pollInFlight = false;
    let pollController: AbortController | null = null;

    const tickLivePrice = async () => {
      if (cancelled || pollInFlight || document.visibilityState !== 'visible') return;
      if (activeKeyRef.current !== cacheKey) return;
      pollInFlight = true;
      pollController = new AbortController();
      try {
        const fresh = await api.getCompleteAnalysis(
          normalized,
          {
            fundamentalWeight: weights.fw,
            technicalWeight: weights.tw,
            refresh: true,
          },
          pollController.signal
        );
        if (cancelled || activeKeyRef.current !== cacheKey) return;
        setAnalysis((prev) => {
          const merged =
            prev?.aiExplanation && !fresh.aiExplanation
              ? { ...fresh, aiExplanation: prev.aiExplanation }
              : fresh;
          clientCacheRef.current.set(cacheKey, {
            data: merged,
            expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
          });
          return merged;
        });
      } catch {
        // Ignore silent background poll failures; existing live data stays displayed
      } finally {
        pollInFlight = false;
      }
    };

    const timer = window.setInterval(tickLivePrice, LIVE_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      pollController?.abort();
    };
  }, [activeSection, selectedSymbol, weights.fw, weights.tw]);

  const navigateTo = (nextSection: NavSection) => {
    if (nextSection === activeSection) return;
    setPageHistory((prev) => [...prev, { section: activeSection, symbol: selectedSymbol }]);
    setActiveSection(nextSection);
  };

  const handleGoBack = () => {
    if (pageHistory.length === 0) {
      setActiveSection('home');
      return;
    }
    const previousPage = pageHistory[pageHistory.length - 1];
    setPageHistory((prev) => prev.slice(0, -1));
    setSelectedSymbol(previousPage.symbol);
    setActiveSection(previousPage.section);
  };

  const handleSelectSymbol = (symbol: string) => {
    const normalized = symbol.toUpperCase();
    if (activeSection !== 'dashboard' || selectedSymbol !== normalized) {
      setPageHistory((prev) => [...prev, { section: activeSection, symbol: selectedSymbol }]);
    }
    setSelectedSymbol(normalized);
    setActiveSection('dashboard');
    loadAnalysis(normalized, weights.fw, weights.tw, false);
  };

  const handleUpdateWeights = (fw: number, tw: number) => {
    setWeights({ fw, tw });
    if (selectedSymbol) {
      loadAnalysis(selectedSymbol, fw, tw, false);
    }
  };

  const handleRefreshLive = () => {
    if (selectedSymbol) {
      loadAnalysis(selectedSymbol, weights.fw, weights.tw, true);
    }
  };

  const handleGenerateAI = async () => {
    if (!analysis) return;
    await fetchAiInBackground(analysis.listing.nseSymbol, weights.fw, weights.tw, true);
  };

  const handleSaveSnapshot = () => {
    if (!analysis) return;
    setSavingSnapshot(true);
    try {
      const record: HistoricalAnalysisRecord = {
        id: `${analysis.listing.nseSymbol}_${Date.now()}`,
        symbol: analysis.listing.nseSymbol,
        companyName: analysis.listing.companyName,
        price: analysis.quote.currentPrice ?? 0,
        overallScore: analysis.recommendation.scores.overallScore,
        fundamentalScore: analysis.recommendation.scores.fundamentalScore,
        technicalScore: analysis.recommendation.scores.technicalScore,
        dataCoverageScore: analysis.recommendation.scores.dataCoverageScore,
        confidenceScore: analysis.recommendation.scores.recommendationConfidence,
        recommendation: analysis.recommendation.verdict,
        dataSource: analysis.quote.freshness.provider,
        analyzedAtIso: new Date().toISOString(),
      };
      setHistory((prev) => {
        const next = [record, ...prev].slice(0, 100);
        try {
          window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      notify(`Saved historical score snapshot for ${analysis.listing.nseSymbol}.`);
    } finally {
      setSavingSnapshot(false);
    }
  };

  const symbolHistory = selectedSymbol
    ? history.filter((h) => h.symbol === selectedSymbol)
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar
        activeSection={activeSection}
        onNavigate={navigateTo}
      />

      {/* Sub-header workspace bar with Back button and search */}
      {activeSection !== 'home' && (
        <div className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex w-full items-center gap-2.5 sm:max-w-lg">
              <button
                type="button"
                onClick={handleGoBack}
                aria-label="Go back to previous page"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>

              <div className="w-full">
                <SearchBar
                  compact
                  onSelectSymbol={handleSelectSymbol}
                  placeholder="Search for a company"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600">
              {selectedSymbol ? (
                <>
                  <span>Active Equity:</span>
                  <button
                    type="button"
                    onClick={() => navigateTo('dashboard')}
                    className="font-mono font-semibold text-blue-600 hover:underline"
                  >
                    {selectedSymbol}
                  </button>
                </>
              ) : (
                <span className="text-slate-400">No equity selected</span>
              )}
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs text-slate-900 shadow-lg">
          {toastMsg}
        </div>
      )}

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeSection === 'home' && (
          <HomePage
            onSelectSymbol={handleSelectSymbol}
            onNavigate={navigateTo}
          />
        )}

        {activeSection === 'dashboard' && (
          <DashboardPage
            analysis={analysis}
            loading={analysisLoading}
            refreshingLive={refreshingLive}
            error={analysisError}
            savingSnapshot={savingSnapshot}
            aiExplanation={aiExplanation ?? analysis?.aiExplanation ?? null}
            aiLoading={aiLoading}
            symbolHistory={symbolHistory}
            onSelectSymbol={handleSelectSymbol}
            onRefreshLive={handleRefreshLive}
            onSaveSnapshot={handleSaveSnapshot}
            onUpdateWeights={handleUpdateWeights}
            onGenerateAI={handleGenerateAI}
            onNavigate={navigateTo}
          />
        )}

        {activeSection === 'analysis' && (
          <StockAnalysisPage
            analysis={analysis}
            loading={analysisLoading}
            error={analysisError}
            onSelectSymbol={handleSelectSymbol}
          />
        )}

        {activeSection === 'reports' && (
          <ReportsPage
            analysis={analysis}
            aiExplanation={aiExplanation ?? analysis?.aiExplanation ?? null}
            history={history}
            onSelectAndAnalyze={handleSelectSymbol}
          />
        )}

        {activeSection === 'about' && <AboutPage />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-xs text-slate-500">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>
            Noetiva AI · NSE & BSE Equity Analysis Platform
          </span>
          <span>
            Market data reflects latest NSE/BSE feed updates. For informational research only; not SEBI-registered investment advice.
          </span>
        </div>
      </footer>
    </div>
  );
}

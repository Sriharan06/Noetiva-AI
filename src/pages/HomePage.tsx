import MarketScreener from '../components/MarketScreener.tsx';
import SearchBar from '../components/SearchBar.tsx';
import { NavSection } from '../types/stock.ts';

interface HomePageProps {
  onSelectSymbol: (symbol: string) => void;
  onNavigate?: (section: NavSection) => void;
}

export default function HomePage({ onSelectSymbol }: HomePageProps) {
  return (
    <div className="space-y-8 py-4">
      <div className="mx-auto w-full max-w-2xl text-center pt-4">
        <div className="text-xs font-semibold text-blue-600">
          NSE &amp; BSE Indian Equity Research
        </div>

        <h1 className="mt-3 font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900">
          Noetiva <span className="text-blue-600">AI</span>
        </h1>

        <p className="mt-3 text-sm text-slate-600">
          Enter a company name, NSE symbol, or BSE security code across 2,600+ listed equities to inspect live stock value, fundamentals, technical indicators, sentiment, and overall score.
        </p>

        <div className="mt-7 text-left">
          <SearchBar onSelectSymbol={onSelectSymbol} />
        </div>
      </div>

      <MarketScreener onSelectSymbol={onSelectSymbol} />
    </div>
  );
}

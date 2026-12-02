import { SearchBar } from "@/components/SearchBar";

export default function HomePage() {
  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center px-4 text-center">
      <div className="w-full max-w-2xl space-y-6">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Noetiva <span className="text-blue-600">AI</span>
          </h1>
          <p className="text-sm text-slate-600 sm:text-base">
            Search verified NSE &amp; BSE listed Indian companies for fundamental, technical, and AI-assisted equity research.
          </p>
        </div>

        <SearchBar />
      </div>
    </div>
  );
}

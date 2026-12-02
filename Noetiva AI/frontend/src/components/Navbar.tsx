"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SearchBar } from "./SearchBar";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/stock/WIPRO", label: "Dashboard" },
  { href: "/stock/WIPRO#analysis", label: "Stock Analysis" },
  { href: "/reports", label: "Reports" },
  { href: "/about", label: "About" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  function handleGoBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
              NA
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Noetiva <span className="text-blue-600">AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => {
              const baseHref = link.href.split("#")[0];
              const active =
                baseHref === "/"
                  ? pathname === "/"
                  : pathname.startsWith(baseHref.split("/").slice(0, 2).join("/"));
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active && link.label !== "Stock Analysis"
                      ? "bg-blue-50 text-blue-700 font-semibold"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex w-full max-w-md items-center gap-2.5">
          {pathname !== "/" && (
            <button
              type="button"
              onClick={handleGoBack}
              aria-label="Go back to previous page"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m12 19-7-7 7-7" />
                <path d="M19 12H5" />
              </svg>
              <span>Back</span>
            </button>
          )}
          <div className="w-full">
            <SearchBar compact />
          </div>
        </div>
      </div>
    </header>
  );
}

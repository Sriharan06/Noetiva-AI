import type {
  FinancialStatementPeriod,
  IndianCompanyListing,
  RawFundamentals,
} from '../types.ts';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const CRORE_IN_INR = 1e7;

interface ParsedTable {
  headers: string[];
  rows: Map<string, string[]>;
}

function stripHtml(html: string): string {
  return html
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseNum(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/[₹,%+\s]/g, '')
    .replace(/(?:crores?|cr)\.?$/i, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '—' || cleaned.toLowerCase() === 'na') {
    return null;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function normalizeRowLabel(raw: string): string {
  return stripHtml(raw).replace(/\s*\+\s*$/, '').replace(/\s*-\s*$/, '').trim().toLowerCase();
}

function parseTopRatios(html: string): Map<string, string> {
  const map = new Map<string, string>();
  const ulMatch = html.match(/<ul\s+id=["']top-ratios["'][^>]*>([\s\S]*?)<\/ul>/i);
  if (!ulMatch) return map;

  for (const liMatch of ulMatch[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)) {
    const li = liMatch[1];
    const nameMatch = li.match(/<span\s+class=["'][^"']*\bname\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const valMatch = li.match(/<span\s+class=["'][^"']*\bvalue\b[^"']*["'][^>]*>([\s\S]*)$/i);
    if (nameMatch && valMatch) {
      const label = stripHtml(nameMatch[1]).toLowerCase();
      const value = stripHtml(valMatch[1]);
      if (label) map.set(label, value);
    }
  }
  return map;
}

function parseSectionTable(html: string, sectionId: string): ParsedTable | null {
  const secIdx = html.indexOf(`id="${sectionId}"`);
  if (secIdx === -1) return null;

  const slice = html.slice(secIdx, secIdx + 60_000);
  const tableMatch = slice.match(/<table[^>]*>([\s\S]*?)<\/table>/i);
  if (!tableMatch) return null;

  const headers: string[] = [];
  const theadMatch = tableMatch[1].match(/<thead[^>]*>([\s\S]*?)<\/thead>/i);
  if (theadMatch) {
    for (const th of theadMatch[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)) {
      headers.push(stripHtml(th[1]));
    }
  }

  const rows = new Map<string, string[]>();
  const tbodyMatch = tableMatch[1].match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  const bodyHtml = tbodyMatch ? tbodyMatch[1] : tableMatch[1];

  for (const tr of bodyHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1].matchAll(/<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>/gi)].map((m) =>
      stripHtml(m[1])
    );
    if (cells.length < 2) continue;
    const label = normalizeRowLabel(cells[0]);
    if (label && !rows.has(label)) {
      rows.set(label, cells.slice(1));
    }
  }

  return headers.length > 1 && rows.size > 0 ? { headers: headers.slice(1), rows } : null;
}

function getRowValue(
  table: ParsedTable | null,
  labels: string[],
  colIdx: number
): number | null {
  if (!table || colIdx < 0) return null;
  for (const label of labels) {
    const row = table.rows.get(label.toLowerCase());
    if (row && colIdx < row.length) {
      const val = parseNum(row[colIdx]);
      if (val !== null) return val;
    }
  }
  return null;
}

function toInr(crores: number | null): number | null {
  return crores !== null ? Math.round(crores * CRORE_IN_INR) : null;
}

/**
 * Parses Screener.in company HTML into RawFundamentals and annual financial statements.
 */
export function parseScreenerHtml(
  html: string,
  listing: IndianCompanyListing
): {
  fundamentals: RawFundamentals;
  statements: { annual: FinancialStatementPeriod[]; provider: string };
} | null {
  const top = parseTopRatios(html);
  const pl = parseSectionTable(html, 'profit-loss');
  const bs = parseSectionTable(html, 'balance-sheet');
  const cf = parseSectionTable(html, 'cash-flow');
  const ratios = parseSectionTable(html, 'ratios');

  const marketCapCr = parseNum(top.get('market cap'));
  const currentPrice = parseNum(top.get('current price'));
  const trailingPE = parseNum(top.get('stock p/e'));
  const bookValuePerShare = parseNum(top.get('book value'));
  const dividendYieldPct = parseNum(top.get('dividend yield'));
  const roceTop = parseNum(top.get('roce'));
  const roeTop = parseNum(top.get('roe'));
  const faceValue = parseNum(top.get('face value')) ?? listing.faceValue;

  const highLowStr = top.get('high / low') || '';
  const hlParts = highLowStr.split('/').map((s) => parseNum(s));
  const fiftyTwoWeekHigh = hlParts[0] ?? null;
  const fiftyTwoWeekLow = hlParts[1] ?? null;

  const plHeaders = pl?.headers || [];
  const ttmColIdx = plHeaders.findIndex((h) => h.toUpperCase() === 'TTM');
  const annualPlIndices = plHeaders
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => h.toUpperCase() !== 'TTM');
  const latestPlIdx = ttmColIdx !== -1 ? ttmColIdx : (annualPlIndices[annualPlIndices.length - 1]?.i ?? -1);
  const latestAnnualPlIdx = annualPlIndices[annualPlIndices.length - 1]?.i ?? -1;
  const prevAnnualPlIdx = annualPlIndices[annualPlIndices.length - 2]?.i ?? -1;

  const latestBsIdx = bs ? bs.headers.length - 1 : -1;
  const latestCfIdx = cf ? cf.headers.length - 1 : -1;
  const latestRatiosIdx = ratios ? ratios.headers.length - 1 : -1;

  // Bail out on empty shell pages (e.g. /consolidated/ for standalone-only stocks)
  const hasAnySignal =
    marketCapCr !== null ||
    trailingPE !== null ||
    roeTop !== null ||
    getRowValue(pl, ['sales', 'revenue'], latestPlIdx) !== null;
  if (!hasAnySignal) return null;

  const salesCr = getRowValue(pl, ['sales', 'revenue'], latestPlIdx);
  const directOpProfitCr = getRowValue(pl, ['operating profit'], latestPlIdx);
  const financingProfitCr = getRowValue(pl, ['financing profit'], latestPlIdx);
  const otherIncomeCr = getRowValue(pl, ['other income'], latestPlIdx);
  const isBankingLayout = directOpProfitCr === null && financingProfitCr !== null;
  const opProfitCr = isBankingLayout
    ? financingProfitCr + (otherIncomeCr ?? 0)
    : directOpProfitCr;
  const opmRowPct = getRowValue(pl, ['opm %'], latestPlIdx);
  const interestCr = getRowValue(pl, ['interest'], latestPlIdx);
  const pbtCr = getRowValue(pl, ['profit before tax'], latestPlIdx);
  const netProfitCr = getRowValue(pl, ['net profit'], latestPlIdx);
  const eps = getRowValue(pl, ['eps in rs'], latestPlIdx);
  const salesGrowthRow = getRowValue(pl, ['sales growth', 'revenue growth'], latestPlIdx);

  const latestAnnualRevCr = getRowValue(pl, ['sales', 'revenue'], latestAnnualPlIdx);
  const prevAnnualRevCr = getRowValue(pl, ['sales', 'revenue'], prevAnnualPlIdx);
  const revenueGrowthPct =
    salesGrowthRow ??
    (latestAnnualRevCr !== null && prevAnnualRevCr !== null && Math.abs(prevAnnualRevCr) > 0
      ? Number((((latestAnnualRevCr - prevAnnualRevCr) / Math.abs(prevAnnualRevCr)) * 100).toFixed(2))
      : null);

  const latestAnnualPatCr = getRowValue(pl, ['net profit'], latestAnnualPlIdx);
  const prevAnnualPatCr = getRowValue(pl, ['net profit'], prevAnnualPlIdx);
  const netProfitGrowthPct =
    latestAnnualPatCr !== null && prevAnnualPatCr !== null && Math.abs(prevAnnualPatCr) > 0
      ? Number((((latestAnnualPatCr - prevAnnualPatCr) / Math.abs(prevAnnualPatCr)) * 100).toFixed(2))
      : null;

  const bankDenominatorCr =
    isBankingLayout && salesCr !== null ? salesCr + Math.max(0, otherIncomeCr ?? 0) : salesCr;
  const operatingMarginPct =
    bankDenominatorCr !== null && bankDenominatorCr > 0 && opProfitCr !== null
      ? Number(((opProfitCr / bankDenominatorCr) * 100).toFixed(2))
      : opmRowPct;

  const netProfitMarginPct =
    salesCr !== null && salesCr > 0 && netProfitCr !== null
      ? Number(((netProfitCr / salesCr) * 100).toFixed(2))
      : null;

  // EBIT = Profit Before Tax + Interest (works consistently for both corporates and banks)
  const ebitCr = pbtCr !== null && interestCr !== null ? pbtCr + interestCr : opProfitCr;
  const interestCoverage =
    ebitCr !== null && interestCr !== null && interestCr > 0
      ? Number((ebitCr / interestCr).toFixed(2))
      : null;

  const equityCapCr = getRowValue(bs, ['equity capital'], latestBsIdx);
  const reservesCr = getRowValue(bs, ['reserves'], latestBsIdx);
  const totalEquityCr =
    equityCapCr !== null || reservesCr !== null ? (equityCapCr || 0) + (reservesCr || 0) : null;
  const borrowingsCr = getRowValue(bs, ['borrowings', 'borrowing'], latestBsIdx);
  const otherAssetsCr = getRowValue(bs, ['other assets'], latestBsIdx);
  const otherLiabCr = getRowValue(bs, ['other liabilities'], latestBsIdx);
  const depositsCr = getRowValue(bs, ['deposits'], latestBsIdx);

  const debtToEquity =
    borrowingsCr !== null && totalEquityCr !== null && totalEquityCr > 0
      ? Number((borrowingsCr / totalEquityCr).toFixed(2))
      : null;

  // Only infer current ratio for non-banks where Screener does not include a Deposits row
  const currentRatio =
    depositsCr === null &&
    otherAssetsCr !== null &&
    otherLiabCr !== null &&
    otherLiabCr > 0
      ? Number((otherAssetsCr / otherLiabCr).toFixed(2))
      : null;

  const opCfCr = getRowValue(cf, ['cash from operating activity'], latestCfIdx);
  const fcfCr = getRowValue(cf, ['free cash flow'], latestCfIdx);
  const rocePct = roceTop ?? getRowValue(ratios, ['roce %'], latestRatiosIdx);
  const priceToBook =
    currentPrice !== null && bookValuePerShare !== null && bookValuePerShare > 0
      ? Number((currentPrice / bookValuePerShare).toFixed(2))
      : null;

  const marketCap = toInr(marketCapCr);
  const totalDebt = toInr(borrowingsCr);
  const ebitda = !isBankingLayout && opProfitCr !== null && opProfitCr > 0 ? toInr(opProfitCr) : null;
  const evToEbitda =
    marketCap !== null && ebitda !== null && ebitda > 0
      ? Number(((marketCap + (totalDebt ?? 0)) / ebitda).toFixed(2))
      : null;

  // Build up to 4 most recent fiscal year statements (newest first)
  const annualStatements: FinancialStatementPeriod[] = [];
  const bsColByHeader = new Map<string, number>();
  bs?.headers.forEach((h, i) => bsColByHeader.set(h.toLowerCase(), i));
  const cfColByHeader = new Map<string, number>();
  cf?.headers.forEach((h, i) => cfColByHeader.set(h.toLowerCase(), i));

  for (const { h, i } of annualPlIndices.slice(-4).reverse()) {
    const bsIdx = bsColByHeader.get(h.toLowerCase()) ?? -1;
    const cfIdx = cfColByHeader.get(h.toLowerCase()) ?? -1;
    const stmtOpCf = toInr(getRowValue(cf, ['cash from operating activity'], cfIdx));
    const stmtFcf = toInr(getRowValue(cf, ['free cash flow'], cfIdx));
    const stmtCapex =
      stmtOpCf !== null && stmtFcf !== null ? Math.max(0, stmtOpCf - stmtFcf) : null;
    const eqCap = getRowValue(bs, ['equity capital'], bsIdx);
    const res = getRowValue(bs, ['reserves'], bsIdx);
    const stmtEq = eqCap !== null || res !== null ? toInr((eqCap || 0) + (res || 0)) : null;
    const stmtPBT = getRowValue(pl, ['profit before tax'], i);
    const stmtInt = getRowValue(pl, ['interest'], i);
    const stmtOp = getRowValue(pl, ['operating profit', 'financing profit'], i);
    const stmtEbit =
      stmtPBT !== null && stmtInt !== null ? toInr(stmtPBT + stmtInt) : toInr(stmtOp);

    annualStatements.push({
      periodEnd: h,
      totalRevenue: toInr(getRowValue(pl, ['sales', 'revenue'], i)),
      grossProfit: null,
      operatingIncome: toInr(stmtOp),
      ebit: stmtEbit,
      netIncome: toInr(getRowValue(pl, ['net profit'], i)),
      totalAssets: toInr(getRowValue(bs, ['total assets'], bsIdx)),
      totalLiabilities: toInr(getRowValue(bs, ['total liabilities'], bsIdx)),
      totalEquity: stmtEq,
      totalDebt: toInr(getRowValue(bs, ['borrowings', 'borrowing'], bsIdx)),
      cashAndEquivalents: null,
      operatingCashFlow: stmtOpCf,
      capitalExpenditures: stmtCapex,
      freeCashFlow: stmtFcf,
    });
  }

  const latestPeriodLabel =
    latestAnnualPlIdx >= 0 ? plHeaders[latestAnnualPlIdx] : annualStatements[0]?.periodEnd;

  const fundamentals: RawFundamentals = {
    marketCap,
    currentPrice,
    fiftyTwoWeekHigh,
    fiftyTwoWeekLow,
    trailingPE,
    forwardPE: null,
    priceToBook,
    bookValuePerShare,
    dividendYieldPct,
    roePct: roeTop,
    rocePct,
    debtToEquity,
    currentRatio,
    quickRatio: null,
    eps,
    revenueGrowthPct,
    netProfitGrowthPct,
    operatingMarginPct,
    netProfitMarginPct,
    interestCoverage,
    freeCashFlow: toInr(fcfCr),
    operatingCashFlow: toInr(opCfCr),
    totalRevenue: toInr(salesCr),
    totalDebt,
    totalCash: null,
    ebitda,
    evToEbitda,
    faceValue,
    dataPeriod: latestPeriodLabel
      ? `TTM / FY ${latestPeriodLabel}`
      : 'TTM (Trailing Twelve Months)',
    provider: 'Screener.in Fundamentals (NSE/BSE)',
  };

  return {
    fundamentals,
    statements: {
      annual: annualStatements,
      provider: 'Screener.in Financial Statements (NSE/BSE)',
    },
  };
}

/**
 * Fetches Indian company fundamentals and annual statements from Screener.in.
 */
export async function fetchScreenerFundamentals(listing: IndianCompanyListing): Promise<{
  fundamentals: RawFundamentals;
  statements: { annual: FinancialStatementPeriod[]; provider: string };
} | null> {
  const candidates = [listing.nseSymbol, listing.bseCode]
    .filter((id): id is string => Boolean(id && id.trim()))
    .flatMap((id) => {
      const encoded = encodeURIComponent(id.trim());
      return [
        `https://www.screener.in/company/${encoded}/consolidated/`,
        `https://www.screener.in/company/${encoded}/`,
      ];
    });

  for (const url of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const html = await res.text();
      const parsed = parseScreenerHtml(html, listing);
      if (parsed) return parsed;
    } catch {
      clearTimeout(timer);
    }
  }

  return null;
}

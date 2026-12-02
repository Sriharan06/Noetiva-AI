import type { IndianCompanyListing } from '../types.ts';

export const NSE_BSE_CATALOGUE: IndianCompanyListing[] = [
  // IT Services
  {
    nseSymbol: 'WIPRO',
    bseCode: '507685',
    isin: 'INE075A01022',
    companyName: 'Wipro Limited',
    shortName: 'Wipro',
    sector: 'IT Services',
    industry: 'IT Consulting & Software Services',
    website: 'https://www.wipro.com',
    faceValue: 2,
    peers: ['TCS', 'INFY', 'HCLTECH', 'TECHM', 'LTM'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'TCS',
    bseCode: '532540',
    isin: 'INE467B01029',
    companyName: 'Tata Consultancy Services Limited',
    shortName: 'TCS',
    sector: 'IT Services',
    industry: 'IT Consulting & Software Services',
    website: 'https://www.tcs.com',
    faceValue: 1,
    peers: ['INFY', 'HCLTECH', 'WIPRO', 'TECHM', 'LTM'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'INFY',
    bseCode: '500209',
    isin: 'INE009A01021',
    companyName: 'Infosys Limited',
    shortName: 'Infosys',
    sector: 'IT Services',
    industry: 'IT Consulting & Software Services',
    website: 'https://www.infosys.com',
    faceValue: 5,
    peers: ['TCS', 'HCLTECH', 'WIPRO', 'TECHM', 'LTM'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'HCLTECH',
    bseCode: '532281',
    isin: 'INE860A01027',
    companyName: 'HCL Technologies Limited',
    shortName: 'HCL Tech',
    sector: 'IT Services',
    industry: 'IT Consulting & Software Services',
    website: 'https://www.hcltech.com',
    faceValue: 2,
    peers: ['TCS', 'INFY', 'WIPRO', 'TECHM', 'LTM'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'TECHM',
    bseCode: '532755',
    isin: 'INE669C01036',
    companyName: 'Tech Mahindra Limited',
    shortName: 'Tech Mahindra',
    sector: 'IT Services',
    industry: 'IT Consulting & Software Services',
    website: 'https://www.techmahindra.com',
    faceValue: 5,
    peers: ['TCS', 'INFY', 'HCLTECH', 'WIPRO', 'LTM'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'LTM',
    bseCode: '540005',
    isin: 'INE214T01019',
    companyName: 'LTIMindtree Limited',
    shortName: 'LTIMindtree',
    sector: 'IT Services',
    industry: 'IT Consulting & Software Services',
    website: 'https://www.ltimindtree.com',
    faceValue: 1,
    peers: ['TCS', 'INFY', 'HCLTECH', 'WIPRO', 'TECHM'],
    exchangeSupported: ['NSE', 'BSE'],
  },

  // Banking & Finance
  {
    nseSymbol: 'HDFCBANK',
    bseCode: '500180',
    isin: 'INE040A01034',
    companyName: 'HDFC Bank Limited',
    shortName: 'HDFC Bank',
    sector: 'Banking & Finance',
    industry: 'Private Sector Bank',
    website: 'https://www.hdfcbank.com',
    faceValue: 1,
    peers: ['ICICIBANK', 'SBIN', 'KOTAKBANK', 'AXISBANK'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'ICICIBANK',
    bseCode: '532174',
    isin: 'INE090A01021',
    companyName: 'ICICI Bank Limited',
    shortName: 'ICICI Bank',
    sector: 'Banking & Finance',
    industry: 'Private Sector Bank',
    website: 'https://www.icicibank.com',
    faceValue: 2,
    peers: ['HDFCBANK', 'SBIN', 'KOTAKBANK', 'AXISBANK'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'SBIN',
    bseCode: '500112',
    isin: 'INE062A01020',
    companyName: 'State Bank of India',
    shortName: 'SBI',
    sector: 'Banking & Finance',
    industry: 'Public Sector Bank',
    website: 'https://www.sbi.co.in',
    faceValue: 1,
    peers: ['HDFCBANK', 'ICICIBANK', 'KOTAKBANK', 'AXISBANK'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'KOTAKBANK',
    bseCode: '500247',
    isin: 'INE237A01028',
    companyName: 'Kotak Mahindra Bank Limited',
    shortName: 'Kotak Bank',
    sector: 'Banking & Finance',
    industry: 'Private Sector Bank',
    website: 'https://www.kotak.com',
    faceValue: 5,
    peers: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'AXISBANK'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'AXISBANK',
    bseCode: '532215',
    isin: 'INE238A01034',
    companyName: 'Axis Bank Limited',
    shortName: 'Axis Bank',
    sector: 'Banking & Finance',
    industry: 'Private Sector Bank',
    website: 'https://www.axisbank.com',
    faceValue: 2,
    peers: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'KOTAKBANK'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'BAJFINANCE',
    bseCode: '500034',
    isin: 'INE296A01024',
    companyName: 'Bajaj Finance Limited',
    shortName: 'Bajaj Finance',
    sector: 'Banking & Finance',
    industry: 'Non-Banking Financial Company (NBFC)',
    website: 'https://www.bajajfinserv.in',
    faceValue: 2,
    peers: ['HDFCBANK', 'ICICIBANK', 'KOTAKBANK', 'AXISBANK'],
    exchangeSupported: ['NSE', 'BSE'],
  },

  // Energy & Utilities
  {
    nseSymbol: 'RELIANCE',
    bseCode: '500325',
    isin: 'INE002A01018',
    companyName: 'Reliance Industries Limited',
    shortName: 'Reliance',
    sector: 'Energy & Utilities',
    industry: 'Oil, Gas, Petrochemicals & Digital',
    website: 'https://www.ril.com',
    faceValue: 10,
    peers: ['ONGC', 'NTPC', 'POWERGRID'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'ONGC',
    bseCode: '500312',
    isin: 'INE213A01029',
    companyName: 'Oil and Natural Gas Corporation Limited',
    shortName: 'ONGC',
    sector: 'Energy & Utilities',
    industry: 'Oil & Gas Exploration',
    website: 'https://www.ongcindia.com',
    faceValue: 5,
    peers: ['RELIANCE', 'NTPC', 'POWERGRID'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'NTPC',
    bseCode: '532555',
    isin: 'INE733E01010',
    companyName: 'NTPC Limited',
    shortName: 'NTPC',
    sector: 'Energy & Utilities',
    industry: 'Electric Power Generation',
    website: 'https://www.ntpc.co.in',
    faceValue: 10,
    peers: ['POWERGRID', 'RELIANCE', 'ONGC'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'POWERGRID',
    bseCode: '532898',
    isin: 'INE752E01010',
    companyName: 'Power Grid Corporation of India Limited',
    shortName: 'Power Grid',
    sector: 'Energy & Utilities',
    industry: 'Electric Power Transmission',
    website: 'https://www.powergrid.in',
    faceValue: 10,
    peers: ['NTPC', 'RELIANCE', 'ONGC'],
    exchangeSupported: ['NSE', 'BSE'],
  },

  // Automotive
  {
    nseSymbol: 'TMPV',
    bseCode: '500570',
    isin: 'INE155A01022',
    companyName: 'Tata Motors Passenger Vehicles Limited',
    shortName: 'Tata Motors',
    sector: 'Automotive',
    industry: 'Passenger & Electric Vehicles',
    website: 'https://www.tatamotors.com',
    faceValue: 2,
    peers: ['MARUTI', 'M&M', 'BAJAJ-AUTO'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'MARUTI',
    bseCode: '532500',
    isin: 'INE585B01010',
    companyName: 'Maruti Suzuki India Limited',
    shortName: 'Maruti Suzuki',
    sector: 'Automotive',
    industry: 'Passenger Vehicles',
    website: 'https://www.marutisuzuki.com',
    faceValue: 5,
    peers: ['TMPV', 'M&M', 'BAJAJ-AUTO'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'M&M',
    bseCode: '500520',
    isin: 'INE101A01026',
    companyName: 'Mahindra & Mahindra Limited',
    shortName: 'M&M',
    sector: 'Automotive',
    industry: 'Automobiles & Farm Equipment',
    website: 'https://www.mahindra.com',
    faceValue: 5,
    peers: ['TMPV', 'MARUTI', 'BAJAJ-AUTO'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'BAJAJ-AUTO',
    bseCode: '532977',
    isin: 'INE917I01010',
    companyName: 'Bajaj Auto Limited',
    shortName: 'Bajaj Auto',
    sector: 'Automotive',
    industry: 'Two & Three Wheelers',
    website: 'https://www.bajajauto.com',
    faceValue: 10,
    peers: ['TMPV', 'MARUTI', 'M&M'],
    exchangeSupported: ['NSE', 'BSE'],
  },

  // FMCG
  {
    nseSymbol: 'ITC',
    bseCode: '500875',
    isin: 'INE154A01025',
    companyName: 'ITC Limited',
    shortName: 'ITC',
    sector: 'FMCG',
    industry: 'Diversified FMCG & Hotels',
    website: 'https://www.itcportal.com',
    faceValue: 1,
    peers: ['HINDUNILVR', 'NESTLEIND', 'BRITANNIA'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'HINDUNILVR',
    bseCode: '500696',
    isin: 'INE030A01027',
    companyName: 'Hindustan Unilever Limited',
    shortName: 'HUL',
    sector: 'FMCG',
    industry: 'Household & Personal Products',
    website: 'https://www.hul.co.in',
    faceValue: 1,
    peers: ['ITC', 'NESTLEIND', 'BRITANNIA'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'NESTLEIND',
    bseCode: '500790',
    isin: 'INE239A01024',
    companyName: 'Nestle India Limited',
    shortName: 'Nestle India',
    sector: 'FMCG',
    industry: 'Packaged Foods & Beverages',
    website: 'https://www.nestle.in',
    faceValue: 1,
    peers: ['ITC', 'HINDUNILVR', 'BRITANNIA'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'BRITANNIA',
    bseCode: '500825',
    isin: 'INE216A01030',
    companyName: 'Britannia Industries Limited',
    shortName: 'Britannia',
    sector: 'FMCG',
    industry: 'Packaged Foods',
    website: 'https://www.britannia.co.in',
    faceValue: 1,
    peers: ['ITC', 'HINDUNILVR', 'NESTLEIND'],
    exchangeSupported: ['NSE', 'BSE'],
  },

  // Industrials & Infrastructure
  {
    nseSymbol: 'LT',
    bseCode: '500510',
    isin: 'INE018A01030',
    companyName: 'Larsen & Toubro Limited',
    shortName: 'L&T',
    sector: 'Industrials & Infrastructure',
    industry: 'Engineering, Procurement & Construction',
    website: 'https://www.larsentoubro.com',
    faceValue: 2,
    peers: ['ULTRACEMCO', 'ADANIPORTS'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'ULTRACEMCO',
    bseCode: '532538',
    isin: 'INE481G01011',
    companyName: 'UltraTech Cement Limited',
    shortName: 'UltraTech',
    sector: 'Industrials & Infrastructure',
    industry: 'Cement & Building Materials',
    website: 'https://www.ultratechcement.com',
    faceValue: 10,
    peers: ['LT', 'ADANIPORTS'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'ADANIPORTS',
    bseCode: '532921',
    isin: 'INE742F01042',
    companyName: 'Adani Ports and Special Economic Zone Limited',
    shortName: 'Adani Ports',
    sector: 'Industrials & Infrastructure',
    industry: 'Marine Ports & Logistics',
    website: 'https://www.adaniports.com',
    faceValue: 2,
    peers: ['LT', 'ULTRACEMCO'],
    exchangeSupported: ['NSE', 'BSE'],
  },

  // Pharmaceuticals
  {
    nseSymbol: 'SUNPHARMA',
    bseCode: '524715',
    isin: 'INE044A01036',
    companyName: 'Sun Pharmaceutical Industries Limited',
    shortName: 'Sun Pharma',
    sector: 'Pharmaceuticals',
    industry: 'Specialty & Generic Pharmaceuticals',
    website: 'https://sunpharma.com',
    faceValue: 1,
    peers: ['DRREDDY', 'CIPLA'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'DRREDDY',
    bseCode: '500124',
    isin: 'INE089A01031',
    companyName: "Dr. Reddy's Laboratories Limited",
    shortName: "Dr. Reddy's",
    sector: 'Pharmaceuticals',
    industry: 'Pharmaceuticals',
    website: 'https://www.drreddys.com',
    faceValue: 1,
    peers: ['SUNPHARMA', 'CIPLA'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'CIPLA',
    bseCode: '500087',
    isin: 'INE059A01026',
    companyName: 'Cipla Limited',
    shortName: 'Cipla',
    sector: 'Pharmaceuticals',
    industry: 'Pharmaceuticals',
    website: 'https://www.cipla.com',
    faceValue: 2,
    peers: ['SUNPHARMA', 'DRREDDY'],
    exchangeSupported: ['NSE', 'BSE'],
  },

  // Telecom & Metals
  {
    nseSymbol: 'BHARTIARTL',
    bseCode: '532454',
    isin: 'INE397D01024',
    companyName: 'Bharti Airtel Limited',
    shortName: 'Bharti Airtel',
    sector: 'Telecom',
    industry: 'Telecommunications Services',
    website: 'https://www.airtel.in',
    faceValue: 5,
    peers: ['TCS', 'RELIANCE'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'TATASTEEL',
    bseCode: '500470',
    isin: 'INE081A01020',
    companyName: 'Tata Steel Limited',
    shortName: 'Tata Steel',
    sector: 'Metals & Mining',
    industry: 'Iron & Steel',
    website: 'https://www.tatasteel.com',
    faceValue: 1,
    peers: ['JSWSTEEL', 'HINDALCO'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'JSWSTEEL',
    bseCode: '500228',
    isin: 'INE019A01038',
    companyName: 'JSW Steel Limited',
    shortName: 'JSW Steel',
    sector: 'Metals & Mining',
    industry: 'Iron & Steel',
    website: 'https://www.jsw.in',
    faceValue: 1,
    peers: ['TATASTEEL', 'HINDALCO'],
    exchangeSupported: ['NSE', 'BSE'],
  },
  {
    nseSymbol: 'HINDALCO',
    bseCode: '500440',
    isin: 'INE038A01020',
    companyName: 'Hindalco Industries Limited',
    shortName: 'Hindalco',
    sector: 'Metals & Mining',
    industry: 'Aluminium & Copper',
    website: 'https://www.hindalco.com',
    faceValue: 1,
    peers: ['TATASTEEL', 'JSWSTEEL'],
    exchangeSupported: ['NSE', 'BSE'],
  },
];

export const INDIAN_INDICES = [
  { id: 'NIFTY50', yahooSymbol: '^NSEI', name: 'NIFTY 50', exchange: 'NSE' },
  { id: 'SENSEX', yahooSymbol: '^BSESN', name: 'BSE SENSEX', exchange: 'BSE' },
  { id: 'NIFTYIT', yahooSymbol: '^CNXIT', name: 'NIFTY IT', exchange: 'NSE' },
  { id: 'NIFTYBANK', yahooSymbol: '^NSEBANK', name: 'NIFTY BANK', exchange: 'NSE' },
];

const NSE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const DIRECTORY_TTL_MS = 12 * 60 * 60 * 1000;

const SECTOR_DEFAULT_PEERS: Record<IndianCompanyListing['sector'], string[]> = {
  'IT Services': ['TCS', 'INFY', 'HCLTECH', 'WIPRO'],
  'Banking & Finance': ['HDFCBANK', 'ICICIBANK', 'SBIN', 'BAJFINANCE'],
  'Energy & Utilities': ['RELIANCE', 'NTPC', 'ONGC', 'POWERGRID'],
  Automotive: ['MARUTI', 'M&M', 'TMPV', 'BAJAJ-AUTO'],
  FMCG: ['ITC', 'HINDUNILVR', 'NESTLEIND', 'BRITANNIA'],
  'Industrials & Infrastructure': ['LT', 'ULTRACEMCO', 'ADANIPORTS'],
  Pharmaceuticals: ['SUNPHARMA', 'DRREDDY', 'CIPLA'],
  Telecom: ['BHARTIARTL', 'RELIANCE', 'TCS'],
  'Metals & Mining': ['TATASTEEL', 'JSWSTEEL', 'HINDALCO'],
};

const FOREIGN_TICKERS = new Set([
  'AAPL',
  'MSFT',
  'GOOGL',
  'GOOG',
  'AMZN',
  'TSLA',
  'META',
  'NVDA',
  'NFLX',
  'AMD',
  'INTC',
  'BRK',
  'JPM',
  'V',
  'MA',
]);

// Common Indian brand names that differ from their legal NSE company name / renamed ticker
const BRAND_ALIASES: Record<string, string[]> = {
  zomato: ['ETERNAL', 'ZOMATO'],
  blinkit: ['ETERNAL'],
  paytm: ['PAYTM'],
  nykaa: ['NYKAA'],
  policybazaar: ['POLICYBZR'],
  dmart: ['DMART'],
  indigo: ['INDIGO'],
  jio: ['JIOFIN', 'RELIANCE'],
  airtel: ['BHARTIARTL'],
  hul: ['HINDUNILVR'],
  sbi: ['SBIN'],
  'l&t': ['LT'],
  naukri: ['NAUKRI'],
  swiggy: ['SWIGGY'],
  ola: ['OLAELEC'],
  mamaearth: ['HONASA'],
  carwale: ['CARTRADE'],
  firstcry: ['FIRSTCRY'],
  'tata motors': ['TMPV', 'TMCV'],
  tatamotors: ['TMPV', 'TMCV'],
  ltim: ['LTM'],
  ltimindtree: ['LTM'],
};

function mapIndustryToSector(rawIndustryOrSector: string): IndianCompanyListing['sector'] {
  const s = (rawIndustryOrSector || '').toLowerCase();
  if (
    s.includes('information technology') ||
    s.includes('software') ||
    s.includes('it ') ||
    s.includes('technology') ||
    s.includes('semiconductor')
  ) {
    return 'IT Services';
  }
  if (
    s.includes('financial') ||
    s.includes('bank') ||
    s.includes('insurance') ||
    s.includes('nbfc') ||
    s.includes('capital market') ||
    s.includes('asset management') ||
    s.includes('finance')
  ) {
    return 'Banking & Finance';
  }
  if (
    s.includes('oil') ||
    s.includes('gas') ||
    s.includes('power') ||
    s.includes('energy') ||
    s.includes('utilit') ||
    s.includes('fuel')
  ) {
    return 'Energy & Utilities';
  }
  if (s.includes('auto') || s.includes('vehicle') || s.includes('tyre') || s.includes('tire')) {
    return 'Automotive';
  }
  if (
    s.includes('fmcg') ||
    s.includes('fast moving') ||
    s.includes('consumer') ||
    s.includes('food') ||
    s.includes('beverage') ||
    s.includes('retail') ||
    s.includes('textile') ||
    s.includes('media') ||
    s.includes('hotel') ||
    s.includes('hospitality')
  ) {
    return 'FMCG';
  }
  if (
    s.includes('health') ||
    s.includes('pharma') ||
    s.includes('biotech') ||
    s.includes('hospital') ||
    s.includes('diagnostic')
  ) {
    return 'Pharmaceuticals';
  }
  if (s.includes('telecom') || s.includes('communication')) {
    return 'Telecom';
  }
  if (
    s.includes('metal') ||
    s.includes('mining') ||
    s.includes('steel') ||
    s.includes('alumin') ||
    s.includes('copper') ||
    s.includes('coal') ||
    s.includes('mineral')
  ) {
    return 'Metals & Mining';
  }
  return 'Industrials & Infrastructure';
}

function deriveShortName(companyName: string): string {
  return companyName
    .replace(/\b(Limited|Ltd\.?|India|Industries|Corporation|Enterprises)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || companyName;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

// Fast runtime directory: seeded immediately with curated flagship NSE/BSE stocks,
// then automatically enriched with official NSE Nifty 500 + full NSE EQUITY_L (2,600+ companies)
// plus live Yahoo Indian exchange search results.
const directoryBySymbol = new Map<string, IndianCompanyListing>();
const directoryByBseCode = new Map<string, IndianCompanyListing>();
const nifty500Symbols = new Set<string>();

function seedCuratedCatalogue() {
  for (const item of NSE_BSE_CATALOGUE) {
    directoryBySymbol.set(item.nseSymbol.toUpperCase(), item);
    if (item.bseCode) {
      directoryByBseCode.set(item.bseCode.toUpperCase(), item);
    }
    nifty500Symbols.add(item.nseSymbol.toUpperCase());
  }
}
seedCuratedCatalogue();

let directoryLoadedAt = 0;
let directoryLoadPromise: Promise<void> | null = null;

async function fetchTextWithTimeout(url: string, timeoutMs = 6000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': NSE_UA,
        Accept: 'text/csv,text/plain,*/*',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function registerDynamicListing(listing: IndianCompanyListing, overwriteNonCurated = false) {
  const sym = listing.nseSymbol.toUpperCase();
  const existing = directoryBySymbol.get(sym);
  if (!existing) {
    directoryBySymbol.set(sym, listing);
  } else if (overwriteNonCurated && !NSE_BSE_CATALOGUE.some((c) => c.nseSymbol === sym)) {
    directoryBySymbol.set(sym, {
      ...existing,
      ...listing,
      bseCode: listing.bseCode || existing.bseCode,
      isin: listing.isin || existing.isin,
      industry:
        listing.industry && listing.industry !== 'NSE Listed Equity'
          ? listing.industry
          : existing.industry,
      faceValue: listing.faceValue > 0 ? listing.faceValue : existing.faceValue,
    });
  }
  if (listing.bseCode && !directoryByBseCode.has(listing.bseCode.toUpperCase())) {
    directoryByBseCode.set(listing.bseCode.toUpperCase(), directoryBySymbol.get(sym) || listing);
  }
}

export async function ensureIndianDirectoryLoaded(): Promise<void> {
  if (directoryLoadedAt > 0 && Date.now() - directoryLoadedAt < DIRECTORY_TTL_MS) {
    return;
  }
  if (directoryLoadPromise) {
    return directoryLoadPromise;
  }

  directoryLoadPromise = (async () => {
    try {
      const [nifty500Csv, equityAllCsv] = await Promise.all([
        fetchTextWithTimeout('https://archives.nseindia.com/content/indices/ind_nifty500list.csv', 6000),
        fetchTextWithTimeout('https://archives.nseindia.com/content/equities/EQUITY_L.csv', 7000),
      ]);

      let addedCount = 0;

      // 1. Parse official NSE Nifty 500 list (includes exact Industry & ISIN)
      if (nifty500Csv) {
        const lines = nifty500Csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          if (cols.length < 5) continue;
          const [companyName, rawIndustry, rawSymbol, , isin] = cols;
          const sym = (rawSymbol || '').trim().toUpperCase();
          if (!sym || !/^[A-Z0-9&\-]{1,24}$/.test(sym)) continue;
          nifty500Symbols.add(sym);
          const sector = mapIndustryToSector(rawIndustry);
          const peers = (SECTOR_DEFAULT_PEERS[sector] || []).filter((p) => p !== sym);
          registerDynamicListing(
            {
              nseSymbol: sym,
              bseCode: '',
              isin: (isin || '').trim(),
              companyName: (companyName || sym).trim(),
              shortName: deriveShortName((companyName || sym).trim()),
              sector,
              industry: (rawIndustry || sector).trim(),
              website: '',
              faceValue: 1,
              peers,
              exchangeSupported: ['NSE', 'BSE'],
            },
            true
          );
          addedCount++;
        }
      }

      // 2. Parse official NSE complete active equity directory (2,600+ Indian companies)
      if (equityAllCsv) {
        const lines = equityAllCsv.split(/\r?\n/).filter((l) => l.trim().length > 0);
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          if (cols.length < 7) continue;
          const sym = (cols[0] || '').trim().toUpperCase();
          const companyName = (cols[1] || '').trim();
          const series = (cols[2] || '').trim().toUpperCase();
          const isin = (cols[6] || '').trim();
          const faceValue = Number(cols[7]) || 1;
          if (!sym || !companyName || !/^[A-Z0-9&\-]{1,24}$/.test(sym)) continue;
          // Skip non-standard debt/warrant series when possible; keep EQ/BE/BZ/SM/ST
          if (series && !['EQ', 'BE', 'BZ', 'SM', 'ST'].includes(series)) continue;

          const existing = directoryBySymbol.get(sym);
          if (existing) {
            // Enrich face value / ISIN for Nifty 500 stocks loaded above
            if (!NSE_BSE_CATALOGUE.some((c) => c.nseSymbol === sym)) {
              existing.faceValue = faceValue > 0 ? faceValue : existing.faceValue;
              if (!existing.isin && isin) existing.isin = isin;
            }
            continue;
          }

          const sector = mapIndustryToSector(companyName);
          const peers = (SECTOR_DEFAULT_PEERS[sector] || []).filter((p) => p !== sym);
          registerDynamicListing({
            nseSymbol: sym,
            bseCode: '',
            isin,
            companyName,
            shortName: deriveShortName(companyName),
            sector,
            industry: 'NSE Listed Equity',
            website: '',
            faceValue,
            peers,
            exchangeSupported: ['NSE', 'BSE'],
          });
          addedCount++;
        }
      }

      if (addedCount > 0) {
        directoryLoadedAt = Date.now();
      }
    } catch {
      // Non-fatal: Layer 1 curated catalogue + Layer 3 Yahoo search still active
    } finally {
      directoryLoadPromise = null;
    }
  })();

  return directoryLoadPromise;
}

export function warmIndianListingCatalogue(): void {
  ensureIndianDirectoryLoaded().catch(() => {});
}

export function getCatalogueCount(): number {
  return directoryBySymbol.size;
}

export function getListingBySymbol(rawSymbol: string): IndianCompanyListing | undefined {
  const cleaned = (rawSymbol || '')
    .trim()
    .toUpperCase()
    .replace(/\.(NS|BO|BSE|NSE)$/i, '');
  if (!cleaned) return undefined;
  return directoryBySymbol.get(cleaned) || directoryByBseCode.get(cleaned);
}

async function lookupYahooIndianListings(query: string): Promise<IndianCompanyListing[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      query
    )}&quotesCount=16&newsCount=0&enableFuzzyQuery=true`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': NSE_UA },
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      quotes?: Array<{
        symbol?: string;
        exchange?: string;
        quoteType?: string;
        shortname?: string;
        longname?: string;
        sector?: string;
        industry?: string;
      }>;
    };

    const seen = new Set<string>();
    const results: IndianCompanyListing[] = [];

    for (const q of data.quotes || []) {
      const rawSym = (q.symbol || '').toUpperCase();
      const ex = (q.exchange || '').toUpperCase();
      const isNse = ex === 'NSI' || rawSym.endsWith('.NS');
      const isBse = ex === 'BSE' || rawSym.endsWith('.BO');
      if (!isNse && !isBse) continue;
      if (q.quoteType && q.quoteType !== 'EQUITY') continue;

      const baseSym = rawSym.replace(/\.(NS|BO)$/i, '');
      if (!baseSym || !/^[A-Z0-9&\-]{1,24}$/.test(baseSym)) continue;
      if (seen.has(baseSym)) continue;
      seen.add(baseSym);

      const existing = directoryBySymbol.get(baseSym) || directoryByBseCode.get(baseSym);
      if (existing) {
        // Enrich generic industry with Yahoo's live industry if we got one
        if (
          existing.industry === 'NSE Listed Equity' &&
          (q.industry || q.sector) &&
          !NSE_BSE_CATALOGUE.some((c) => c.nseSymbol === existing.nseSymbol)
        ) {
          existing.industry = q.industry || q.sector || existing.industry;
          existing.sector = mapIndustryToSector(`${q.sector || ''} ${q.industry || ''}`);
          existing.peers = (SECTOR_DEFAULT_PEERS[existing.sector] || []).filter(
            (p) => p !== existing.nseSymbol
          );
        }
        results.push(existing);
        continue;
      }

      const fullName = (q.longname || q.shortname || baseSym).trim();
      const sector = mapIndustryToSector(`${q.sector || ''} ${q.industry || ''} ${fullName}`);
      const isNumericBse = /^\d{5,6}$/.test(baseSym);
      const listing: IndianCompanyListing = {
        nseSymbol: baseSym,
        bseCode: isNumericBse ? baseSym : '',
        isin: '',
        companyName: fullName,
        shortName: deriveShortName(fullName),
        sector,
        industry: (q.industry || q.sector || (isBse && !isNse ? 'BSE Listed Equity' : 'NSE Listed Equity')).trim(),
        website: '',
        faceValue: 1,
        peers: (SECTOR_DEFAULT_PEERS[sector] || []).filter((p) => p !== baseSym),
        exchangeSupported: isNse ? ['NSE', 'BSE'] : ['BSE'],
      };

      registerDynamicListing(listing);
      results.push(listing);
    }

    return results;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export function validateIndianListing(rawSymbolOrCode: string): {
  valid: boolean;
  listing?: IndianCompanyListing;
  error?: string;
} {
  const cleaned = (rawSymbolOrCode || '')
    .trim()
    .toUpperCase()
    .replace(/\.(NS|BO|BSE|NSE)$/i, '');

  if (!cleaned || !/^[A-Z0-9&\-]{1,24}$/.test(cleaned)) {
    return {
      valid: false,
      error: 'Invalid symbol format. Enter a verified NSE symbol (e.g., RELIANCE, TRENT, DIXON) or BSE security code.',
    };
  }

  const found = getListingBySymbol(cleaned);

  if (!found) {
    return {
      valid: false,
      error: `"${cleaned}" could not be verified in the NSE/BSE listed instrument catalogue. Non-Indian exchanges (NASDAQ/NYSE) and unverified tickers are rejected.`,
    };
  }

  return { valid: true, listing: found };
}

export async function validateIndianListingAsync(rawSymbolOrCode: string): Promise<{
  valid: boolean;
  listing?: IndianCompanyListing;
  error?: string;
}> {
  const cleaned = (rawSymbolOrCode || '')
    .trim()
    .toUpperCase()
    .replace(/\.(NS|BO|BSE|NSE)$/i, '');

  if (!cleaned || !/^[A-Z0-9&\-]{1,24}$/.test(cleaned)) {
    return {
      valid: false,
      error: 'Invalid symbol format. Enter a verified NSE symbol (e.g., RELIANCE, TRENT, DIXON) or BSE security code.',
    };
  }

  if (FOREIGN_TICKERS.has(cleaned)) {
    return {
      valid: false,
      error: `"${cleaned}" is not listed on NSE or BSE. Noetiva AI only analyzes Indian equity listings on NSE and BSE.`,
    };
  }

  await ensureIndianDirectoryLoaded();

  const existing = getListingBySymbol(cleaned);
  if (existing) {
    return { valid: true, listing: existing };
  }

  const aliasTargets = BRAND_ALIASES[cleaned.toLowerCase()];
  if (aliasTargets) {
    for (const sym of aliasTargets) {
      const aliased = getListingBySymbol(sym);
      if (aliased) {
        return { valid: true, listing: aliased };
      }
    }
  }

  // Layer 3: Verify live against Yahoo Finance NSE/BSE Indian exchanges
  const liveMatches = await lookupYahooIndianListings(
    /^\d{5,6}$/.test(cleaned) ? `${cleaned}.BO` : cleaned
  );
  const exact =
    liveMatches.find((m) => m.nseSymbol === cleaned || m.bseCode === cleaned) ||
    (liveMatches.length === 1 && liveMatches[0].nseSymbol.startsWith(cleaned)
      ? liveMatches[0]
      : undefined);

  if (exact) {
    return { valid: true, listing: exact };
  }

  return {
    valid: false,
    error: `"${cleaned}" could not be verified on NSE or BSE. Non-Indian exchanges (NASDAQ/NYSE) and unverified tickers are rejected.`,
  };
}

function rankAndFilterDirectory(query: string): IndianCompanyListing[] {
  const q = query.trim();
  const upper = q.toUpperCase().replace(/\.(NS|BO)$/i, '');
  const lower = q.toLowerCase();
  const tokens = lower.split(/\s+/).filter(Boolean);

  // Check well-known Indian brand aliases (e.g., "Zomato" -> ETERNAL, "Policybazaar" -> POLICYBZR)
  const aliasMatches = new Set<string>();
  for (const [alias, syms] of Object.entries(BRAND_ALIASES)) {
    if (lower === alias || alias.startsWith(lower) || lower.includes(alias)) {
      for (const s of syms) aliasMatches.add(s);
    }
  }

  const scored: Array<{ item: IndianCompanyListing; rank: number }> = [];

  for (const item of directoryBySymbol.values()) {
    const sym = item.nseSymbol;
    const bse = item.bseCode;
    const isin = item.isin.toUpperCase();
    const shortLower = item.shortName.toLowerCase();
    const nameLower = item.companyName.toLowerCase();
    const indLower = item.industry.toLowerCase();
    const secLower = item.sector.toLowerCase();

    let rank = 0;
    if (sym === upper || (bse && bse === upper) || (isin && isin === upper)) {
      rank = 120;
    } else if (aliasMatches.has(sym)) {
      rank = 115;
    } else if (sym.startsWith(upper)) {
      rank = 95;
    } else if (shortLower === lower || nameLower === lower) {
      rank = 90;
    } else if (shortLower.startsWith(lower) || nameLower.startsWith(lower)) {
      rank = 75;
    } else if (tokens.length > 1 && tokens.every((t) => nameLower.includes(t) || sym.toLowerCase().includes(t))) {
      rank = 65;
    } else if (sym.includes(upper) || nameLower.includes(lower)) {
      rank = 45;
    } else if (indLower.includes(lower) || secLower.includes(lower)) {
      rank = 20;
    }

    if (rank > 0) {
      if (nifty500Symbols.has(sym)) {
        rank += 10;
      }
      scored.push({ item, rank });
    }
  }

  scored.sort((a, b) => {
    if (b.rank !== a.rank) return b.rank - a.rank;
    return a.item.nseSymbol.localeCompare(b.item.nseSymbol);
  });

  return scored.slice(0, 25).map((entry) => entry.item);
}

export function searchIndianListings(query: string): {
  results: IndianCompanyListing[];
  rejectedReason?: string;
} {
  const q = (query || '').trim();
  if (!q) {
    return { results: [] };
  }

  const upper = q.toUpperCase().replace(/\.(NS|BO)$/i, '');
  if (FOREIGN_TICKERS.has(upper)) {
    return {
      results: [],
      rejectedReason: `${upper} is not listed on NSE or BSE. Noetiva AI only validates Indian equity listings on NSE and BSE.`,
    };
  }

  return { results: rankAndFilterDirectory(q) };
}

export async function searchIndianListingsAsync(query: string): Promise<{
  results: IndianCompanyListing[];
  rejectedReason?: string;
}> {
  const q = (query || '').trim();
  if (!q) {
    return { results: [] };
  }

  const upper = q.toUpperCase().replace(/\.(NS|BO)$/i, '');
  if (FOREIGN_TICKERS.has(upper)) {
    return {
      results: [],
      rejectedReason: `${upper} is not listed on NSE or BSE. Noetiva AI only validates Indian equity listings on NSE and BSE.`,
    };
  }

  await ensureIndianDirectoryLoaded();
  const localResults = rankAndFilterDirectory(q);

  // If few local matches (e.g., brand alias like "Zomato", "DMart", "Paytm", or BSE-only code),
  // enrich seamlessly with live Yahoo Finance Indian exchange search (strictly NSI / BSE).
  const hasExactSymbol = localResults.some(
    (item) => item.nseSymbol === upper || item.bseCode === upper
  );
  if (!hasExactSymbol && localResults.length < 5 && q.length >= 2) {
    const liveResults = await lookupYahooIndianListings(q);
    if (liveResults.length > 0) {
      const mergedMap = new Map<string, IndianCompanyListing>();
      for (const item of localResults) mergedMap.set(item.nseSymbol, item);
      for (const item of liveResults) {
        if (!mergedMap.has(item.nseSymbol)) {
          mergedMap.set(item.nseSymbol, item);
        }
      }
      return { results: Array.from(mergedMap.values()).slice(0, 25) };
    }
  }

  return { results: localResults };
}

export interface DirectoryListingItem extends IndianCompanyListing {
  isNifty500: boolean;
}

export function getDirectoryListings(options?: {
  scope?: 'nifty500' | 'all';
  sector?: string;
  q?: string;
  page?: number;
  limit?: number;
}): {
  items: DirectoryListingItem[];
  totalFiltered: number;
  totalCatalogueCount: number;
  nifty500Count: number;
  page: number;
  limit: number;
  totalPages: number;
  sectors: Array<{ sector: string; count: number }>;
} {
  const scope = options?.scope === 'all' ? 'all' : 'nifty500';
  const sectorFilter = (options?.sector || '').trim();
  const q = (options?.q || '').trim().toLowerCase();
  const limit = Math.max(1, Math.min(50, Number(options?.limit) || 25));

  const curatedRank = new Map<string, number>();
  NSE_BSE_CATALOGUE.forEach((c, idx) => curatedRank.set(c.nseSymbol, idx));

  const scopeItems: IndianCompanyListing[] = [];
  let nifty500Count = 0;

  for (const item of directoryBySymbol.values()) {
    const isN500 = nifty500Symbols.has(item.nseSymbol);
    if (isN500) nifty500Count++;
    if (scope === 'nifty500' && !isN500) continue;
    scopeItems.push(item);
  }

  const sectorCounts = new Map<string, number>();
  for (const item of scopeItems) {
    sectorCounts.set(item.sector, (sectorCounts.get(item.sector) || 0) + 1);
  }
  const sectors = Array.from(sectorCounts.entries())
    .map(([sector, count]) => ({ sector, count }))
    .sort((a, b) => b.count - a.count || a.sector.localeCompare(b.sector));

  const filtered = scopeItems.filter((item) => {
    if (sectorFilter && sectorFilter !== 'All' && item.sector !== sectorFilter) {
      return false;
    }
    if (!q) return true;
    return (
      item.nseSymbol.toLowerCase().includes(q) ||
      item.companyName.toLowerCase().includes(q) ||
      item.shortName.toLowerCase().includes(q) ||
      item.sector.toLowerCase().includes(q) ||
      item.industry.toLowerCase().includes(q) ||
      (item.bseCode && item.bseCode.toLowerCase().includes(q))
    );
  });

  filtered.sort((a, b) => {
    const ca = curatedRank.get(a.nseSymbol);
    const cb = curatedRank.get(b.nseSymbol);
    if (ca !== undefined && cb !== undefined) return ca - cb;
    if (ca !== undefined) return -1;
    if (cb !== undefined) return 1;
    const na = nifty500Symbols.has(a.nseSymbol) ? 0 : 1;
    const nb = nifty500Symbols.has(b.nseSymbol) ? 0 : 1;
    if (na !== nb) return na - nb;
    return a.nseSymbol.localeCompare(b.nseSymbol);
  });

  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / limit));
  const page = Math.max(1, Math.min(totalPages, Number(options?.page) || 1));
  const start = (page - 1) * limit;
  const items: DirectoryListingItem[] = filtered.slice(start, start + limit).map((item) => ({
    ...item,
    isNifty500: nifty500Symbols.has(item.nseSymbol),
  }));

  return {
    items,
    totalFiltered,
    totalCatalogueCount: directoryBySymbol.size,
    nifty500Count,
    page,
    limit,
    totalPages,
    sectors,
  };
}

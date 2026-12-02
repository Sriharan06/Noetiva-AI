import type { MarketFreshness } from '../types.ts';

export function formatIstTimestamp(unixSecondsOrMs?: number | null): {
  iso: string;
  istDisplay: string;
} {
  if (!unixSecondsOrMs || !Number.isFinite(unixSecondsOrMs)) {
    const now = new Date();
    return {
      iso: now.toISOString(),
      istDisplay: now.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      }) + ' IST',
    };
  }

  const ms = unixSecondsOrMs < 1e12 ? unixSecondsOrMs * 1000 : unixSecondsOrMs;
  const date = new Date(ms);
  return {
    iso: date.toISOString(),
    istDisplay:
      date.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }) + ' IST',
  };
}

export function buildFreshnessMetadata(params: {
  provider: string;
  fallbackUsed: boolean;
  tradingTimestampUnix?: number | null;
  cacheHit: boolean;
  cacheTtlSeconds: number;
  marketState?: string | null;
}): MarketFreshness {
  const { iso, istDisplay } = formatIstTimestamp(params.tradingTimestampUnix);
  const tsMs = params.tradingTimestampUnix
    ? params.tradingTimestampUnix < 1e12
      ? params.tradingTimestampUnix * 1000
      : params.tradingTimestampUnix
    : 0;
  const ageMinutes = tsMs > 0 ? (Date.now() - tsMs) / 60000 : Infinity;
  const isLiveSession = params.marketState === 'REGULAR' || (ageMinutes >= -2 && ageMinutes <= 20);

  const freshnessLabel = isLiveSession
    ? params.cacheHit
      ? 'Live Market Feed (Cached)'
      : 'Live Market Feed'
    : params.cacheHit
    ? 'Latest Market Close (Cached)'
    : 'Latest Market Close';

  return {
    provider: params.provider,
    fallbackUsed: params.fallbackUsed,
    freshnessLabel,
    tradingTimestampIso: iso,
    tradingDateIst: istDisplay,
    fetchedAtIso: new Date().toISOString(),
    cacheHit: params.cacheHit,
    cacheTtlSeconds: params.cacheTtlSeconds,
    disclaimer:
      'Exchange quotes reflect latest available NSE/BSE market data from the upstream feed.',
  };
}

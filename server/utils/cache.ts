interface CacheEntry<T> {
  value: T;
  cachedAt: number;
  expiresAt: number;
  ttlSeconds: number;
}

class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): { value: T; cachedAt: number; ttlSeconds: number } | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return {
      value: entry.value as T,
      cachedAt: entry.cachedAt,
      ttlSeconds: entry.ttlSeconds,
    };
  }

  set<T>(key: string, value: T, ttlSeconds: number): void {
    const now = Date.now();
    this.store.set(key, {
      value,
      cachedAt: now,
      expiresAt: now + ttlSeconds * 1000,
      ttlSeconds,
    });
  }

  clear(): void {
    this.store.clear();
  }
}

export const marketCache = new MemoryCache();

export const CACHE_TTL = {
  QUOTE: 10,         // 10 seconds for live market quote refresh
  HISTORY: 300,      // 5 minutes for OHLCV series (latest bar synced to live quote)
  FUNDAMENTALS: 14400, // 4 hours for financial statements/ratios (valuation ratios synced to live quote)
  PEERS: 900,        // 15 minutes for peer comparison batch
  NEWS: 900,         // 15 minutes for company news
  AI_EXPLANATION: 900, // 15 minutes for server-verified Gemini narrative
} as const;

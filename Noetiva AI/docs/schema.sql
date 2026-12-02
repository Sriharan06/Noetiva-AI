CREATE TABLE IF NOT EXISTS companies (
    symbol VARCHAR(20) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    exchange VARCHAR(10) NOT NULL,
    bse_code VARCHAR(20),
    sector VARCHAR(120) NOT NULL,
    industry VARCHAR(120) NOT NULL,
    alpha_vantage_symbol VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_snapshots (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL REFERENCES companies(symbol) ON DELETE CASCADE,
    latest_price NUMERIC(14, 2),
    overall_score NUMERIC(5, 2) NOT NULL,
    fundamental_score NUMERIC(5, 2) NOT NULL,
    technical_score NUMERIC(5, 2) NOT NULL,
    data_coverage NUMERIC(5, 2) NOT NULL,
    verdict VARCHAR(32) NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analysis_snapshots_symbol_created
    ON analysis_snapshots (symbol, created_at DESC);

CREATE TABLE IF NOT EXISTS recommendation_history (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL REFERENCES companies(symbol) ON DELETE CASCADE,
    verdict VARCHAR(32) NOT NULL,
    overall_score NUMERIC(5, 2) NOT NULL,
    price_at_verdict NUMERIC(14, 2),
    rationale TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS watchlist (
    symbol VARCHAR(20) PRIMARY KEY REFERENCES companies(symbol) ON DELETE CASCADE,
    target_price NUMERIC(14, 2),
    notes TEXT DEFAULT '',
    added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

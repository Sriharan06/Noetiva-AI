import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { CompleteStockAnalysis, GeminiExplanationPayload } from '../types.ts';
import { CACHE_TTL, marketCache } from '../utils/cache.ts';

const inflightAiRequests = new Map<string, Promise<GeminiExplanationPayload>>();

function getAiCacheKey(
  symbol: string,
  fw?: number,
  tw?: number
): string {
  const f = typeof fw === 'number' ? fw.toFixed(2) : '0.60';
  const t = typeof tw === 'number' ? tw.toFixed(2) : '0.40';
  return `ai_explain:${symbol.toUpperCase()}:${f}:${t}`;
}

export function getCachedGeminiExplanation(
  symbol: string,
  fw?: number,
  tw?: number
): GeminiExplanationPayload | null {
  const cached = marketCache.get<GeminiExplanationPayload>(getAiCacheKey(symbol, fw, tw));
  return cached ? cached.value : null;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey.includes('MY_GEMINI_API_KEY')) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: any): string {
  const msg = String(err?.message || err || '');
  const status = err?.status;
  if (
    status === 403 ||
    status === 400 ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key')
  ) {
    return 'Google Gemini API key is missing or invalid. Please check your GEMINI_API_KEY in Settings > Secrets. All quantitative scores and verdicts above remain active.';
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'Google Gemini rate limit reached (429). Please retry in a moment or check your API quota in Settings > Secrets.';
  }
  if (status === 404 || msg.includes('NOT_FOUND')) {
    return 'Requested Gemini model is unavailable for this API key (404). Please verify your Gemini API configuration.';
  }
  return `Unable to generate Google Gemini explanation right now (${status || 'network error'}). All quantitative scores and verdicts remain active.`;
}

function cleanJsonResponse(raw: string): string {
  return raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

export async function generateGeminiExplanation(
  analysis: CompleteStockAnalysis,
  options?: { forceRefresh?: boolean }
): Promise<GeminiExplanationPayload> {
  const cacheKey = getAiCacheKey(
    analysis.listing.nseSymbol,
    analysis.recommendation.scores.weights.fundamentalWeight,
    analysis.recommendation.scores.weights.technicalWeight
  );

  if (!options?.forceRefresh) {
    const cached = marketCache.get<GeminiExplanationPayload>(cacheKey);
    if (cached) {
      return cached.value;
    }
    const existing = inflightAiRequests.get(cacheKey);
    if (existing) {
      return existing;
    }
  }

  const run = (async (): Promise<GeminiExplanationPayload> => {
    const model = 'gemini-4-hydrogen';
    const generatedAtIso = new Date().toISOString();
    const ai = getGeminiClient();

    if (!ai) {
      return {
        available: false,
        model,
        generatedAtIso,
        error:
          'Google Gemini explanation is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets. The deterministic quantitative analysis and recommendation above remain fully active.',
      };
    }

    const verifiedPayload = {
      company: {
        name: analysis.listing.companyName,
        nseSymbol: analysis.listing.nseSymbol,
        bseCode: analysis.listing.bseCode,
        sector: analysis.listing.sector,
        industry: analysis.listing.industry,
      },
      quote: {
        currentPriceInr: analysis.quote.currentPrice,
        percentChange: analysis.quote.percentChange,
        fiftyTwoWeekHigh: analysis.quote.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: analysis.quote.fiftyTwoWeekLow,
        tradingDateIst: analysis.quote.freshness.tradingDateIst,
        provider: analysis.quote.freshness.provider,
        freshnessLabel: analysis.quote.freshness.freshnessLabel,
      },
      scoresAndVerdict: {
        verdict: analysis.recommendation.verdict,
        decisionHeadline: analysis.recommendation.decisionHeadline,
        decisionReasons: analysis.recommendation.decisionReasons,
        overriddenByDataCoverage: analysis.recommendation.overriddenByDataCoverage,
        overrideReason: analysis.recommendation.overrideReason,
        overallScore: analysis.recommendation.scores.overallScore,
        fundamentalScore: analysis.recommendation.scores.fundamentalScore,
        technicalScore: analysis.recommendation.scores.technicalScore,
        marketSentimentScore: analysis.recommendation.scores.marketSentimentScore,
        marketSentimentLabel: analysis.recommendation.scores.marketSentimentLabel,
        dataCoverageScore: analysis.recommendation.scores.dataCoverageScore,
        recommendationConfidence: analysis.recommendation.scores.recommendationConfidence,
      },
      forwardOutlook: analysis.recommendation.outlook,
      fundamentalMetrics: analysis.fundamentals.metrics.map((m) => ({
        name: m.name,
        value: m.formattedValue,
        status: m.status,
        benchmark: m.benchmarkLabel,
      })),
      technicalIndicators: analysis.technicals.indicators.map((t) => ({
        name: t.name,
        value: t.formattedValue,
        signal: t.signal,
        sufficientData: t.sufficientData,
      })),
      pros: analysis.recommendation.positiveFactors.map((p) => p.title),
      cons: analysis.recommendation.negativeFactors.map((c) => c.title),
      risks: analysis.recommendation.risks.map(
        (r) => `${r.category} (${r.severity}): ${r.description}`
      ),
      peers: analysis.peers.map((p) => ({
        symbol: p.symbol,
        price: p.currentPrice,
        pe: p.peRatio,
        roe: p.roePct,
        roce: p.rocePct,
        rank: p.peerRank,
      })),
    };

    const verdictDirective =
      analysis.recommendation.verdict === 'AVOID'
        ? `The server verdict is AVOID (Do Not Buy Right Now). In "verdictSummary" and "verdictReasons", clearly and directly tell the investor WHY they should NOT buy this stock right now, citing exact negative numbers (such as shrinking profit growth, high P/E, bearish technical score, or 1-year price decline).`
        : analysis.recommendation.verdict === 'HOLD'
        ? `The server verdict is HOLD (Wait Before Buying). In "verdictSummary" and "verdictReasons", clearly explain WHY the investor should wait rather than buying immediately, citing the exact mixed metrics or missing catalysts.`
        : analysis.recommendation.verdict === 'BUY'
        ? `The server verdict is BUY. In "verdictSummary" and "verdictReasons", clearly explain WHY the stock qualifies as a BUY based on aligned fundamentals, growth, and technical momentum, plus the main risk to monitor.`
        : `The server verdict is INSUFFICIENT DATA. Explain clearly in "verdictSummary" and "verdictReasons" which data coverage thresholds were not met.`;

    const requestPayload = {
      model,
      contents: `Explain this server-verified Indian equity analysis for ${analysis.listing.companyName} (${analysis.listing.nseSymbol}):\n\n${JSON.stringify(verifiedPayload)}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: `You are an institutional Indian equity research analyst explaining a deterministic quantitative analysis.
CRITICAL RULES:
1. Never invent, alter, or extrapolate financial numbers. Only cite exact figures from the JSON payload provided, or explicitly state when metrics are N/A or missing.
2. Never change or contradict the server-determined recommendation (${analysis.recommendation.verdict}) or scores.
3. ${verdictDirective}
4. Never guarantee profits or present Recommendation Confidence as a probability of future returns.
5. Explicitly state data freshness (${analysis.quote.freshness.freshnessLabel}) and any missing/unavailable metrics in dataLimitations.
6. Keep each text section concise, clear, and easy for everyday investors to understand (2-3 sentences per section, and 3-4 crisp bullet points for verdictReasons).`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            verdictSummary: {
              type: Type.STRING,
              description:
                'Direct 2-3 sentence explanation of why this stock is rated AVOID (Don’t Buy), HOLD, or BUY.',
            },
            verdictReasons: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '3 to 4 specific data-backed bullet points explaining why to Avoid/Don’t Buy, Hold, or Buy.',
            },
            financialCondition: { type: Type.STRING },
            fundamentalStrengths: { type: Type.STRING },
            fundamentalWeaknesses: { type: Type.STRING },
            technicalSignals: { type: Type.STRING },
            positiveIndicators: { type: Type.STRING },
            negativeIndicators: { type: Type.STRING },
            importantRisks: { type: Type.STRING },
            peerComparison: { type: Type.STRING },
            dataLimitations: { type: Type.STRING },
            investorConsiderations: { type: Type.STRING },
          },
          required: [
            'verdictSummary',
            'verdictReasons',
            'financialCondition',
            'fundamentalStrengths',
            'fundamentalWeaknesses',
            'technicalSignals',
            'positiveIndicators',
            'negativeIndicators',
            'importantRisks',
            'peerComparison',
            'dataLimitations',
            'investorConsiderations',
          ],
        },
      },
    };

    const modelsToTry = [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-4-hydrogen',
    'gemini-3.1-flash-lite',
  ];
  const baseConfig = {
    systemInstruction: requestPayload.config.systemInstruction,
    responseMimeType: requestPayload.config.responseMimeType,
    responseSchema: requestPayload.config.responseSchema,
  };
  let lastError: unknown = null;
  let lastModel = modelsToTry[0];
  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    const currentModel = modelsToTry[attempt];
    lastModel = currentModel;
    const useThinkingLevel =
      currentModel.startsWith('gemini-3') || currentModel.startsWith('gemini-4');
    try {
      const response = await ai.models.generateContent({
        model: currentModel,
        contents: requestPayload.contents,
        config: useThinkingLevel
          ? { ...baseConfig, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : baseConfig,
      });
      const rawText = cleanJsonResponse(response.text ?? '{}');
      const parsed = JSON.parse(rawText);
      const payload: GeminiExplanationPayload = {
        available: true,
        model: currentModel,
        generatedAtIso,
        sections: parsed,
      };
      marketCache.set(cacheKey, payload, CACHE_TTL.AI_EXPLANATION);
      return payload;
    } catch (err: any) {
      lastError = err;
      const status = err?.status;
      if (
        attempt < modelsToTry.length - 1 &&
        (!status || status >= 500 || status === 429 || status === 404)
      ) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        continue;
      }
      break;
    }
  }

  console.error('Gemini explanation error:', (lastError as any)?.message || lastError);
  return {
    available: false,
    model: lastModel,
    generatedAtIso,
    error: formatGeminiError(lastError),
  };
  })().finally(() => {
    inflightAiRequests.delete(cacheKey);
  });

  inflightAiRequests.set(cacheKey, run);
  return run;
            }

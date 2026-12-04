let cachedGeminiModels: {
  key: string;
  models: string[];
  fetchedAt: number;
} | null = null;

export async function getAvailableFlashModels(
  apiKey: string
): Promise<string[]> {
  const now = Date.now();
  if (
    cachedGeminiModels &&
    cachedGeminiModels.key === apiKey &&
    now - cachedGeminiModels.fetchedAt < 10 * 60 * 1000
  ) {
    return cachedGeminiModels.models;
  }

  const fallbackList = [
    'gemini-4-hydrogen',
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
    'gemini-2.5-flash',
  ];

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
        apiKey
      )}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return fallbackList;

    const data = (await res.json()) as {
      models?: Array<{
        name: string;
        supportedGenerationMethods?: string[];
      }>;
    };

    const candidates = (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter(
        (name) =>
          /^gemini-/.test(name) &&
          !/-(tts|image|transcribe|robotics|computer-use|audio)/i.test(name) &&
          /(hydrogen|flash|argon|neon|carbon)/i.test(name)
      );

    const prioritized = candidates.sort((a, b) => {
      if (a === 'gemini-4-hydrogen') return -1;
      if (b === 'gemini-4-hydrogen') return 1;
      if (a === 'gemini-flash-latest') return -1;
      if (b === 'gemini-flash-latest') return 1;
      return b.localeCompare(a, undefined, { numeric: true });
    });

    const selected =
      prioritized.length > 0 ? prioritized.slice(0, 6) : fallbackList;
    cachedGeminiModels = { key: apiKey, models: selected, fetchedAt: now };
    return selected;
  } catch {
    return fallbackList;
  }
}

export async function generateGeminiJson<T>(
  apiKey: string,
  prompt: string,
  temperature = 0.2
): Promise<{ data: T; model: string }> {
  const modelsToTry = await getAvailableFlashModels(apiKey);
  let rawText = '';
  let usedModel = '';

  for (const model of modelsToTry) {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature,
          },
        }),
      }
    );

    if (geminiRes.ok) {
      const payload = (await geminiRes.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string; thought?: boolean }>;
          };
        }>;
      };
      const parts = payload.candidates?.[0]?.content?.parts || [];
      const textPart =
        parts.find((p) => !p.thought && p.text) || parts.find((p) => p.text);
      rawText = textPart?.text || '';
      if (rawText) {
        usedModel = model;
        break;
      }
    }
  }

  if (!rawText) {
    throw new Error('Không gọi được Gemini API');
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  return {
    data: JSON.parse(cleaned) as T,
    model: usedModel,
  };
}

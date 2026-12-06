import type { VercelRequest } from '@vercel/node';

export type ProviderUsed = 'gemini' | 'groq';

export interface ResolvedCredentials {
  provider: ProviderUsed;
  apiKey: string;
}

export function resolveCredentials(req: VercelRequest): ResolvedCredentials | null {
  const headerKey =
    typeof req.headers['x-ai-key'] === 'string' ? req.headers['x-ai-key'].trim() : '';
  const headerProvider =
    typeof req.headers['x-ai-provider'] === 'string'
      ? req.headers['x-ai-provider'].trim().toLowerCase()
      : 'auto';

  if (headerProvider === 'keyless') {
    return null;
  }

  if (headerKey) {
    if (headerProvider === 'groq' || headerKey.startsWith('gsk_')) {
      return { provider: 'groq', apiKey: headerKey };
    }
    return { provider: 'gemini', apiKey: headerKey };
  }

  const envGemini = process.env.GEMINI_API_KEY?.trim();
  const envGroq = process.env.GROQ_API_KEY?.trim();

  if (headerProvider === 'groq' && envGroq) {
    return { provider: 'groq', apiKey: envGroq };
  }
  if (headerProvider === 'gemini' && envGemini) {
    return { provider: 'gemini', apiKey: envGemini };
  }
  if (envGemini) {
    return { provider: 'gemini', apiKey: envGemini };
  }
  if (envGroq) {
    return { provider: 'groq', apiKey: envGroq };
  }

  return null;
}

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash',
  'gemini-2.5-flash-lite',
];

export async function callStructuredAI(
  creds: ResolvedCredentials,
  systemPrompt: string,
  userPrompt: string,
  jsonMode = true
): Promise<string> {
  if (creds.provider === 'gemini') {
    let lastError = 'Gemini request failed';
    for (const model of GEMINI_MODELS) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        creds.apiKey
      )}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.65,
            ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        lastError = `Gemini error ${res.status}: ${errText.slice(0, 200)}`;
        if (res.status === 404) continue;
        throw new Error(lastError);
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        lastError = 'Empty response from Gemini';
        continue;
      }
      return text;
    }
    throw new Error(lastError);
  }

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${creds.apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.65,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq error ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('Empty response from Groq');
  }
  return text;
}

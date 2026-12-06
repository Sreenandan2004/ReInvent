import type { VercelRequest, VercelResponse } from '@vercel/node';
import { callStructuredAI, resolveCredentials } from './_ai.js';

interface AskRequestBody {
  question: string;
  modernName: string;
  historicalName: string;
  yearLabel: string;
  lat: number;
  lng: number;
  contextSummary: string;
}

const SYSTEM_PROMPT = `You are ChronoAtlas's spatial historian answering a user's follow-up question about a specific coordinate on Earth in a specific historical year.
Keep answers grounded, vivid, historically honest, and concise (3 to 5 sentences max). If historical records for an exact coordinate are sparse for that year, state what archaeology or regional history indicates without inventing fake facts.`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const creds = resolveCredentials(req);
  if (!creds) {
    return res.status(200).json({ mode: 'no-key' });
  }

  try {
    const body = req.body as AskRequestBody;
    const userPrompt = [
      `Location: ${body.modernName} (Historical context: ${body.historicalName})`,
      `Coordinates: ${body.lat.toFixed(4)}, ${body.lng.toFixed(4)}`,
      `Year: ${body.yearLabel}`,
      `Current Atlas Brief: ${body.contextSummary}`,
      `Question: ${body.question}`,
    ].join('\n');

    const answer = await callStructuredAI(creds, SYSTEM_PROMPT, userPrompt, false);
    return res.status(200).json({
      mode: 'ai',
      engineSource: creds.provider,
      answer: answer.trim(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI question failed';
    return res.status(200).json({ mode: 'fallback', error: message });
  }
}

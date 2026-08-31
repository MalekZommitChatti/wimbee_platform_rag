import { GoogleGenAI } from '@google/genai';
import {
  ModerationViolation,
  ModerationSeverity,
  ModerationFlagType,
} from './types';

interface GeminiViolation {
  category: string;
  severity: ModerationSeverity;
  confidence: number;
  snippet?: string;
  reason: string;
}

interface GeminiModerationResult {
  flagged: boolean;
  violations: GeminiViolation[];
}

const MODERATION_SCHEMA = {
  type: 'object',
  properties: {
    flagged: {
      type: 'boolean',
    },
    violations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
          },
          severity: {
            type: 'string',
            enum: ['low', 'medium', 'high', 'critical'],
          },
          confidence: {
            type: 'number',
            minimum: 0,
            maximum: 1,
          },
          snippet: {
            type: 'string',
          },
          reason: {
            type: 'string',
          },
        },
        required: ['category', 'severity', 'confidence', 'reason'],
      },
    },
  },
  required: ['flagged', 'violations'],
};

function normalizeViolation(violation: GeminiViolation): ModerationViolation {
  const validSeverities: ModerationSeverity[] = ['low', 'medium', 'high', 'critical'];
  const severity: ModerationSeverity = validSeverities.includes(violation.severity)
    ? violation.severity
    : 'medium';

  return {
    category: violation.category || 'general',
    severity,
    confidence: Math.max(0, Math.min(1, Number(violation.confidence) || 0.8)),
    snippet: violation.snippet ? String(violation.snippet).substring(0, 100) : undefined,
    reason: violation.reason || 'Flagged by Gemini content moderation.',
    source: 'gemini_moderation',
  };
}

/**
 * Executes Gemini moderation analysis via Google GenAI.
 * Throws on failure (timeout, 429, invalid key, bad JSON) so caller can mark AI moderation as unavailable.
 */
export async function runGeminiModeration(
  content: string
): Promise<{ violations: ModerationViolation[] }> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    throw new Error('GEMINI_API_KEY is not configured in server environment');
  }

  if (!content || content.trim().length === 0) {
    return { violations: [] };
  }

  const ai = new GoogleGenAI({ apiKey });

  const prompt = `
You are a content moderation AI for an internal corporate social network (WimSocialBee).
Analyze the following user content for internal workplace policy violations.

Detect:
1. Spam, deceptive marketing, affiliate links, cryptocurrency giveaways, scams, or phishing.
2. Hate speech, workplace harassment, severe toxic attacks, discrimination, bullying, or threats.
3. Violence, graphic harm, or dangerous activities.
4. Sexual content, adult solicitations, or inappropriate explicit media references.
5. Sensitive personal data leaks (PII, credentials, payment info, employee private records).

Rules:
- Do NOT flag normal workplace greetings, technical engineering discussions, announcements, respectful debates, or professional questions.
- If content is safe, return: {"flagged": false, "violations": []}
- If policy violations exist, return: {"flagged": true, "violations": [{ "category": "...", "severity": "low"|"medium"|"high"|"critical", "confidence": 0.0-1.0, "snippet": "...", "reason": "..." }]}

Content to evaluate:
"""
${content.substring(0, 4000)}
"""
`;

  // Try modern models in order of capability
  const modelCandidates = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.0-flash'];
  let lastError: any = null;

  for (const modelName of modelCandidates) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: MODERATION_SCHEMA,
        },
      });

      const text = response.text?.trim();
      if (!text) {
        throw new Error('Gemini returned an empty response');
      }

      const parsed: GeminiModerationResult = JSON.parse(text);

      if (typeof parsed.flagged !== 'boolean' || !Array.isArray(parsed.violations)) {
        throw new Error('Gemini returned invalid response structure');
      }

      const violations = parsed.violations.map(normalizeViolation);
      return { violations };
    } catch (err: any) {
      lastError = err;
      // If error is model not found, try next candidate
      if (err?.message?.includes('not found') || err?.status === 404) {
        continue;
      }
      break;
    }
  }

  throw lastError || new Error('Gemini moderation failed');
}

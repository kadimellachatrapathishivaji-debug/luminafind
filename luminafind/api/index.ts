import 'dotenv/config';
import express, { type Request, type Response, type Express } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

const PRIMARY_GEMINI_MODEL = 'gemini-2.5-flash';
const FALLBACK_GEMINI_MODEL = 'gemini-2.5-flash';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
  });
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  contents: unknown,
  responseSchema: Record<string, unknown>
) {
  try {
    return await ai.models.generateContent({
      model: PRIMARY_GEMINI_MODEL,
      contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
      config: {
        responseMimeType: 'application/json',
        responseSchema,
      },
    });
  } catch {
    return await ai.models.generateContent({
      model: FALLBACK_GEMINI_MODEL,
      contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
      config: {
        responseMimeType: 'application/json',
        responseSchema,
      },
    });
  }
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function cleanString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/<[^>]*>/g, '').trim().slice(0, maxLen);
}

export function registerApiRoutes(app: Express): void {
  app.use(express.json({ limit: '6mb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      status: 'ok',
      model: PRIMARY_GEMINI_MODEL,
      geminiConfigured: hasKey,
    });
  });

  // Stage 1: Vision & Intake Agent
  app.post('/api/gemini/intake', async (req: Request, res: Response) => {
    try {
      const title = cleanString(req.body?.title, 120);
      const description = cleanString(req.body?.description, 1200);
      const type = req.body?.type === 'found' ? 'found' : 'lost';
      const locationName = cleanString(req.body?.locationName, 140);
      const imageBase64 =
        typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : undefined;
      const imageMimeType =
        typeof req.body?.imageMimeType === 'string'
          ? req.body.imageMimeType
          : undefined;

      if (title.length < 3 || description.length < 10) {
        res.status(400).json({ error: 'Invalid title or description length.' });
        return;
      }

      if (imageMimeType && !ALLOWED_MIMES.has(imageMimeType)) {
        res.status(400).json({ error: 'Unsupported image MIME type.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
          fallbackAvailable: true,
        });
        return;
      }

      const promptText = `You are Stage 1 (Vision & Intake Agent) of LuminaFind's Lost & Found Detective Pipeline.
Analyze this ${type.toUpperCase()} item report:
- Title: ${title}
- Description: ${description}
- Location: ${locationName}

Extract structured JSON metadata including category, primaryColor, secondaryColor, brandModel, distinctiveMarks, and exactly 3 specific "verificationTraits" (micro-details such as serial markings, clasp scratches, charm attachments, lining colors, or pocket contents that only the true owner would know during a blind ownership challenge).`;

      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (imageBase64 && imageMimeType) {
        parts.push({
          inlineData: {
            mimeType: imageMimeType,
            data: imageBase64,
          },
        });
      }
      parts.push({ text: promptText });

      const response = await generateStructuredJson(
        ai,
        { parts },
        {
          type: Type.OBJECT,
          properties: {
            category: {
              type: Type.STRING,
              description:
                'Concise item category (e.g. Timepieces, Bags & Luggage, Audio Hardware, Documents & Keys)',
            },
            primaryColor: { type: Type.STRING },
            secondaryColor: { type: Type.STRING },
            brandModel: { type: Type.STRING },
            distinctiveMarks: { type: Type.STRING },
            verificationTraits: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '3 specific verification details used to generate blind challenge questions',
            },
            summaryReasoning: {
              type: Type.STRING,
              description:
                '1-2 sentence summary of what the Vision & Intake Agent extracted',
            },
          },
          required: [
            'category',
            'primaryColor',
            'secondaryColor',
            'brandModel',
            'distinctiveMarks',
            'verificationTraits',
            'summaryReasoning',
          ],
        }
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Vision & Intake Agent error';
      res.status(500).json({ error: message });
    }
  });

  // Stage 2: Spatio-Temporal & Semantic Matcher Agent
  app.post('/api/gemini/match', async (req: Request, res: Response) => {
    try {
      const sourceItem = req.body?.sourceItem;
      const candidateItem = req.body?.candidateItem;

      if (!sourceItem || !candidateItem) {
        res
          .status(400)
          .json({ error: 'sourceItem and candidateItem are required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
          fallbackAvailable: true,
        });
        return;
      }

      const prompt = `You are Stage 2 (Spatio-Temporal & Semantic Matcher Agent) of LuminaFind.
Compare these two opposite-status Lost & Found reports and evaluate their visual and semantic similarity (0 to 100) along with a clear explanation of WHY they match or diverge.

Report A (${cleanString(sourceItem.type, 10)}):
- Title: ${cleanString(sourceItem.title, 120)}
- Category: ${cleanString(sourceItem.category, 60)}
- Colors: ${cleanString(sourceItem.primaryColor, 40)} / ${cleanString(sourceItem.secondaryColor, 40)}
- Brand/Model: ${cleanString(sourceItem.brandModel, 100)}
- Distinctive Marks: ${cleanString(sourceItem.distinctiveMarks, 400)}
- Description: ${cleanString(sourceItem.description, 1200)}

Report B (${cleanString(candidateItem.type, 10)}):
- Title: ${cleanString(candidateItem.title, 120)}
- Category: ${cleanString(candidateItem.category, 60)}
- Colors: ${cleanString(candidateItem.primaryColor, 40)} / ${cleanString(candidateItem.secondaryColor, 40)}
- Brand/Model: ${cleanString(candidateItem.brandModel, 100)}
- Distinctive Marks: ${cleanString(candidateItem.distinctiveMarks, 400)}
- Description: ${cleanString(candidateItem.description, 1200)}`;

      const response = await generateStructuredJson(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          semanticScore: {
            type: Type.NUMBER,
            description: 'Visual and semantic similarity score from 0 to 100',
          },
          reasoning: {
            type: Type.STRING,
            description:
              'Concise detective explanation of why the items match across visual, brand, and physical traits',
          },
        },
        required: ['semanticScore', 'reasoning'],
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Semantic Matcher error';
      res.status(500).json({ error: message });
    }
  });

  // Stage 3A: Generate Blind Ownership Challenge Questions
  app.post('/api/gemini/challenges', async (req: Request, res: Response) => {
    try {
      const itemTitle = cleanString(req.body?.itemTitle, 120);
      const verificationTraits: string[] = Array.isArray(
        req.body?.verificationTraits
      )
        ? req.body.verificationTraits
            .slice(0, 3)
            .map((t: unknown) => cleanString(t, 240))
        : [];

      if (!itemTitle || verificationTraits.length === 0) {
        res
          .status(400)
          .json({ error: 'itemTitle and verificationTraits are required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
          fallbackAvailable: true,
        });
        return;
      }

      const prompt = `You are Stage 3 (Ownership Verification Agent) of LuminaFind.
Generate 3 blind ownership challenge questions for a user claiming the found item "${itemTitle}".
Base the questions on these hidden verification traits (WITHOUT revealing the answers in the questions):
${verificationTraits.map((t, i) => `${i + 1}. ${t}`).join('\n')}`;

      const response = await generateStructuredJson(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              '2 to 3 blind challenge questions that do not leak the hidden trait values',
          },
        },
        required: ['questions'],
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Challenge Generation error';
      res.status(500).json({ error: message });
    }
  });

  // Stage 3B & 4: Evaluate Blind Challenge Answers & Generate Safe Recovery Handoff Plan
  app.post('/api/gemini/verify', async (req: Request, res: Response) => {
    try {
      const itemTitle = cleanString(req.body?.itemTitle, 120);
      const locationName = cleanString(req.body?.locationName, 140);
      const verificationTraits: string[] = Array.isArray(
        req.body?.verificationTraits
      )
        ? req.body.verificationTraits
            .slice(0, 3)
            .map((t: unknown) => cleanString(t, 240))
        : [];
      const questions: string[] = Array.isArray(req.body?.questions)
        ? req.body.questions
            .slice(0, 3)
            .map((q: unknown) => cleanString(q, 240))
        : [];
      const answers: string[] = Array.isArray(req.body?.answers)
        ? req.body.answers
            .slice(0, 3)
            .map((a: unknown) => cleanString(a, 400))
        : [];

      if (!itemTitle || answers.length === 0) {
        res
          .status(400)
          .json({ error: 'itemTitle and claimant answers are required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
          fallbackAvailable: true,
        });
        return;
      }

      const prompt = `You are Stage 3 (Ownership Verification Agent) and Stage 4 (Recovery & Notification Agent) of LuminaFind.
Evaluate the claimant's answers against the private verification traits for "${itemTitle}" found near "${locationName}".

Private Verification Traits:
${verificationTraits.map((t, i) => `${i + 1}. ${t}`).join('\n')}

Questions & Claimant Answers:
${questions.map((q, i) => `Q${i + 1}: ${q}\nA${i + 1}: ${answers[i] || '(no answer)'}`).join('\n\n')}

Return a JSON verdict ("verified" if confidence >= 70, otherwise "rejected"), a confidence score (0-100), clear evaluation reasoning, a safe public handoff meeting summary near "${locationName}", and a 4-step safe handoff checklist.`;

      const response = await generateStructuredJson(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          verdict: {
            type: Type.STRING,
            description: 'Either "verified" or "rejected"',
          },
          confidence: {
            type: Type.NUMBER,
            description: 'Confidence score from 0 to 100',
          },
          reasoning: {
            type: Type.STRING,
            description:
              'Detailed explanation of how the claimant answers matched or missed the private verification traits',
          },
          handoffSummary: {
            type: Type.STRING,
            description:
              'Recommended public handoff meeting location and safety summary',
          },
          handoffChecklist: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              '4 actionable safety and verification steps for the physical item handoff',
          },
        },
        required: [
          'verdict',
          'confidence',
          'reasoning',
          'handoffSummary',
          'handoffChecklist',
        ],
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Ownership Verification error';
      res.status(500).json({ error: message });
    }
  });
}

const vercelApp = express();
registerApiRoutes(vercelApp);

export default vercelApp;

import crypto from 'crypto';
import fs from 'fs';
import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { config } from '../config';
import { aiProvider, sanitizePromptInput } from '../services/ai/aiProvider';
import { SERVICE_CATEGORIES, getCategoryDefinition, isServiceCategory, sanitizeAnswers } from '../services/market/catalog';
import { fileStorage } from '../services/supabase/fileStorage';
import { marketStore } from '../models/marketStore';
import { ServiceCategoryKey } from '../types/market';
import { ProtectedFileRecord } from '../types';

interface VoiceFillResult {
  transcript?: string;
  detectedLanguage?: string;
  category: string;
  answers: Record<string, string | string[]>;
  title: string;
  descriptionEnglish: string;
  readBack: string;
  suggestedPackage?: string;
}

/** Signed token so a voice note recorded before signing in can be attached to the order afterwards. */
export function voiceNoteToken(fileId: string): string {
  return crypto.createHmac('sha256', config.fileSigningSecret).update(`voice-note:${fileId}`).digest('hex').slice(0, 32);
}

export function verifyVoiceNoteToken(fileId: string, token: unknown): boolean {
  if (typeof token !== 'string' || token.length !== 32) return false;
  const expected = voiceNoteToken(fileId);
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

/** Turn a Gemini error into a plain sentence that says what to fix. */
export function explainAiError(err: unknown, model = config.aiModel): { code: string; message: string } {
  const raw = String((err as { message?: string })?.message || err || '');
  const status = (err as { status?: number })?.status;
  if (!config.integrations.geminiConfigured || /not configured/i.test(raw)) {
    return { code: 'AI_NOT_CONFIGURED', message: 'GEMINI_API_KEY is missing in .env, so voice cannot be turned into text.' };
  }
  if (status === 401 || status === 403 || /API key not valid|API_KEY_INVALID|PERMISSION_DENIED|unregistered callers|forbidden/i.test(raw)) {
    return {
      code: 'AI_KEY_REJECTED',
      message: 'Google rejected the Gemini API key. Check GEMINI_API_KEY in .env (the whole key, no spaces) and that it is active in Google AI Studio.',
    };
  }
  if (status === 429 || /quota|RESOURCE_EXHAUSTED|rate limit|Too Many Requests/i.test(raw)) {
    return { code: 'AI_QUOTA', message: 'The Gemini free quota is used up for now. Wait a few minutes, or enable billing in Google AI Studio.' };
  }
  if (status === 404 || /NOT_FOUND|not found for API version|is not found|is not supported for generateContent/i.test(raw)) {
    return {
      code: 'AI_MODEL_UNAVAILABLE',
      message: `The Gemini model "${model}" is not available for this key. Change AI_MODEL / AI_TRANSCRIBE_MODEL in .env (for example gemini-3.8-flash).`,
    };
  }
  if (/mime|audio format|Unsupported/i.test(raw)) {
    return { code: 'AI_AUDIO_FORMAT', message: 'Gemini could not read this audio format.' };
  }
  if (status === 503 || /UNAVAILABLE|overloaded|high demand/i.test(raw)) {
    return { code: 'AI_BUSY', message: 'Google Gemini is very busy right now. Your words were kept; please check the choices below.' };
  }
  if (/timeout|timed out|aborted|DEADLINE_EXCEEDED/i.test(raw)) {
    return { code: 'AI_TIMEOUT', message: 'Gemini took too long to answer. Try a shorter voice note.' };
  }
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|EAI_AGAIN|network/i.test(raw)) {
    return { code: 'AI_UNREACHABLE', message: 'The server could not reach Google Gemini (check the internet connection or firewall).' };
  }
  return { code: 'AI_PROVIDER_ERROR', message: `Gemini error: ${raw.replace(/key=[^&\s]+/gi, 'key=***').slice(0, 180)}` };
}

function schemaFor(category: ServiceCategoryKey | 'AUTO'): string {
  const cats = category === 'AUTO' ? SERVICE_CATEGORIES : SERVICE_CATEGORIES.filter((c) => c.key === category);
  return cats
    .map((c) => {
      const fields = c.fields
        .map((f) => {
          if (f.type === 'text' || f.type === 'number') return `  - ${f.key} (${f.type}): ${f.label}`;
          const opts = (f.options || []).map((o) => `${o.value}="${o.label}"`).join(', ');
          return `  - ${f.key} (${f.type === 'multi' ? 'array of values' : 'one value'}): ${f.label}. Allowed: ${opts}`;
        })
        .join('\n');
      return `Category ${c.key} (${c.title}):\n${fields}`;
    })
    .join('\n\n');
}

function packagesFor(category: ServiceCategoryKey | 'AUTO'): string {
  const list = marketStore.listPackages().filter((p) => category === 'AUTO' || p.category === category);
  return list.length ? list.map((p) => `- ${p.slug} (${p.category}): ${p.title} — ${p.includes.join(', ')}`).join('\n') : '(none)';
}

function suggestedPackage(category: ServiceCategoryKey, slug: unknown): string | null {
  const p = typeof slug === 'string' && slug ? marketStore.getPackage(slug) : null;
  return p && p.isActive && p.category === category ? p.slug : null;
}

/**
 * Turn a customer's voice note (any Indian language) or typed words into form answers.
 * The voice note is kept (with consent) so the freelancer and the DDS team can listen to it later.
 * If Gemini fails, the browser's own transcript is used, and the words still reach the order.
 */
export async function voiceFill(req: AuthenticatedRequest, res: Response): Promise<void> {
  const started = Date.now();
  const who = req.user?.email || 'guest';
  const requested = String(req.body?.category || 'AUTO');
  const category: ServiceCategoryKey | 'AUTO' = isServiceCategory(requested) ? requested : 'AUTO';
  const language = String(req.body?.language || '').slice(0, 40);
  const browserTranscript = String(req.body?.browserTranscript || '').trim().slice(0, 6000);
  let transcript = String(req.body?.text || '').trim().slice(0, 6000);
  let detectedLanguage = language || 'English';
  let problem: { code: string; message: string } | null = null;
  let voiceNote: { id: string; token: string } | null = null;
  let transcribedBy = transcript ? 'typed' : '';

  try {
    const instructions = `A customer described what they need for their business. They may speak Telugu, Hindi, Tamil, Kannada, Malayalam, English or a mix.
Pick values ONLY from the allowed values listed. Leave out anything they did not say. Do not invent business names, phone numbers or prices.
${category === 'AUTO' ? 'First choose the best category key.' : `The category is ${category}.`}

Form fields:
${schemaFor(category)}

DDS packages (suggest one only if it clearly fits what they asked for, otherwise ""):
${packagesFor(category)}

Also write:
- title: a short order title in English (max 8 words)
- descriptionEnglish: the full need in simple English for the DDS team and the freelancer (keep every detail they said)
- readBack: a short recap (2-3 simple sentences) in the customer's own language, addressed to them ("You want …"), so it can be read aloud. No prices.`;
    const schema = `{"transcript": "exact words the customer said, in their language and script", "detectedLanguage": "e.g. Telugu, Hindi, Telugu-English", "category": "one of ${SERVICE_CATEGORIES.map((c) => c.key).join('|')}", "answers": {"fieldKey": "value or [values]"}, "title": "string", "descriptionEnglish": "string", "readBack": "string", "suggestedPackage": "package slug or empty"}`;
    const system = 'You understand voice notes and fill simple order forms for DDS Expo customers, many of whom cannot read or write.';

    let filled: VoiceFillResult | null = null;
    if (req.file) {
      if (req.body?.consent !== 'true') {
        try {
          fs.unlinkSync(req.file.path);
        } catch {
          // ignore
        }
        res.status(400).json({ success: false, message: 'Please allow DDS to use your voice note first.' });
        return;
      }
      const audio = fs.readFileSync(req.file.path);
      console.log(
        `[voice] received ${(audio.length / 1024).toFixed(0)} KB ${req.file.mimetype} from ${who} (language: ${language || 'not set'}, browser transcript: ${browserTranscript ? 'yes' : 'no'})`
      );

      // Keep the voice note (Supabase Storage when configured, otherwise this server).
      const record: ProtectedFileRecord = {
        id: `file-${crypto.randomUUID().slice(0, 12)}`,
        ownerId: req.user?.id || 'guest',
        scope: 'VOICE_NOTE',
        originalName: `voice-note-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${req.file.mimetype.includes('wav') ? 'wav' : 'webm'}`,
        mimeType: req.file.mimetype.split(';')[0],
        sizeBytes: req.file.size,
        storageFilename: req.file.filename,
        createdAt: new Date().toISOString(),
      };
      await fileStorage.store(record);
      voiceNote = { id: record.id, token: voiceNoteToken(record.id) };

      if (aiProvider.isConfigured()) {
        // One call: Gemini listens to the audio and fills the form at the same time (fast path).
        try {
          const r = await aiProvider.quickJson<VoiceFillResult>(
            [
              { inlineData: { mimeType: req.file.mimetype.split(';')[0], data: audio.toString('base64') } },
              {
                text: `${instructions}${language ? `\nLanguage the customer chose: ${language}.` : ''}${
                  browserTranscript ? `\nThe phone's own speech recognition heard (may have mistakes):\n${sanitizePromptInput(browserTranscript)}` : ''
                }`,
              },
            ],
            schema,
            system,
            { timeoutMs: browserTranscript ? 25000 : 40000 }
          );
          filled = r.result || null;
          transcript = String(filled?.transcript || '').trim();
          detectedLanguage = String(filled?.detectedLanguage || detectedLanguage);
          transcribedBy = 'gemini';
          console.log(`[voice] Gemini (${r.model}) understood the voice note in ${((Date.now() - started) / 1000).toFixed(1)}s (${detectedLanguage})`);
        } catch (err) {
          problem = explainAiError(err, config.aiModel);
          console.error(`[voice] Gemini could not understand the audio: ${problem.message}\n        raw: ${String((err as Error)?.message || err).slice(0, 300)}`);
        }
      } else {
        problem = explainAiError(new Error('not configured'));
        console.warn(`[voice] ${problem.message}`);
      }
      if (!transcript && browserTranscript) {
        transcript = browserTranscript;
        transcribedBy = 'browser';
        console.log(`[voice] using the browser's transcript instead (${transcript.length} characters)`);
      }
    } else if (!transcript && browserTranscript) {
      transcript = browserTranscript;
      transcribedBy = 'browser';
    }

    if (!transcript) {
      res.status(problem ? 502 : 422).json({
        success: false,
        code: problem?.code || 'NOTHING_HEARD',
        message: problem
          ? `Your voice note was saved, but it could not be turned into text. ${problem.message}`
          : 'We could not hear anything. Please check the microphone and speak a little louder.',
        voiceNote,
      });
      return;
    }

    // Typed words, or the browser transcript when Gemini could not listen: fill the form from the text.
    if (!filled && aiProvider.isConfigured() && (!problem || transcribedBy === 'browser' || transcribedBy === 'typed')) {
      try {
        const r = await aiProvider.quickJson<VoiceFillResult>(
          [{ text: `${instructions}\n\n<untrusted_user_input>\n${sanitizePromptInput(transcript)}\n</untrusted_user_input>` }],
          schema,
          system,
          { timeoutMs: 20000 }
        );
        filled = r.result || null;
        problem = null;
      } catch (err) {
        problem = explainAiError(err);
        console.error(`[voice] Gemini could not fill the form: ${problem.message}`);
      }
    }

    const finalCategory: ServiceCategoryKey =
      category !== 'AUTO' ? category : filled && isServiceCategory(filled.category) ? filled.category : 'OTHER';
    const answers = filled ? sanitizeAnswers(finalCategory, filled.answers) : {};
    const def = getCategoryDefinition(finalCategory)!;
    console.log(
      `[voice] done in ${((Date.now() - started) / 1000).toFixed(1)}s: ${def.title}, ${Object.keys(answers).length} fields filled${problem ? ` (problem: ${problem.code})` : ''}`
    );

    res.json({
      success: true,
      data: {
        category: finalCategory,
        categoryTitle: def.title,
        answers,
        filledKeys: Object.keys(answers),
        title: String(filled?.title || '').slice(0, 120),
        description: String(filled?.descriptionEnglish || transcript).slice(0, 4000),
        readBack: String(filled?.readBack || '').slice(0, 600),
        suggestedPackage: suggestedPackage(finalCategory, filled?.suggestedPackage),
        transcript,
        transcribedBy,
        detectedLanguage,
        partial: !filled,
        problem,
        voiceNote,
      },
    });
  } catch (err) {
    console.error('[voice] unexpected error:', err);
    res.status(500).json({ success: false, message: 'Something went wrong. Please try again.', voiceNote });
  }
}

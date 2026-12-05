import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2, Volume2, RotateCcw, Keyboard, CheckCircle2, AlertCircle, Info, ThumbsUp, MessageCircleQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';
import { marketApi, VoiceFillResult, MarketApiError } from '../../services/marketApi';
import { toGeminiWav, getSpeechRecognition } from '../../utils/audio';

export const VOICE_LANGUAGES: Array<{ code: string; label: string; native: string; speech: string }> = [
  { code: 'Telugu', label: 'Telugu', native: 'తెలుగు', speech: 'te-IN' },
  { code: 'Hindi', label: 'Hindi', native: 'हिन्दी', speech: 'hi-IN' },
  { code: 'English', label: 'English', native: 'English', speech: 'en-IN' },
  { code: 'Tamil', label: 'Tamil', native: 'தமிழ்', speech: 'ta-IN' },
  { code: 'Kannada', label: 'Kannada', native: 'ಕನ್ನಡ', speech: 'kn-IN' },
  { code: 'Malayalam', label: 'Malayalam', native: 'മലയാളം', speech: 'ml-IN' },
];

/** What the assistant says, in each language. English is shown under it on screen. */
const PHRASES: Record<string, { anythingElse: string; isThisRight: string; gotIt: string }> = {
  Telugu: { anythingElse: 'ఇంకా ఏమైనా చెప్పాలనుకుంటున్నారా?', isThisRight: 'ఇదేనా మీకు కావలసింది?', gotIt: 'సరే, అర్థమైంది.' },
  Hindi: { anythingElse: 'क्या आप कुछ और बताना चाहते हैं?', isThisRight: 'क्या आपको यही चाहिए?', gotIt: 'ठीक है, समझ गए।' },
  English: { anythingElse: 'Is there anything else you want to tell us?', isThisRight: 'Is this what you need?', gotIt: 'Okay, got it.' },
  Tamil: { anythingElse: 'வேறு ஏதாவது சொல்ல விரும்புகிறீர்களா?', isThisRight: 'இதுதான் உங்களுக்கு வேண்டுமா?', gotIt: 'சரி, புரிந்தது.' },
  Kannada: { anythingElse: 'ಇನ್ನೇನಾದರೂ ಹೇಳಲು ಬಯಸುತ್ತೀರಾ?', isThisRight: 'ನಿಮಗೆ ಬೇಕಾಗಿರುವುದು ಇದೇನಾ?', gotIt: 'ಸರಿ, ಅರ್ಥವಾಯಿತು.' },
  Malayalam: { anythingElse: 'മറ്റെന്തെങ്കിലും പറയാനുണ്ടോ?', isThisRight: 'ഇതാണോ നിങ്ങൾക്ക് വേണ്ടത്?', gotIt: 'ശരി, മനസ്സിലായി.' },
};
const phrase = (language: string) => PHRASES[language] || PHRASES.English;

/** "That's all" in the languages we support (said at the end, or as the answer to "anything else?"). */
const FINISH_WORDS =
  /(^|\s)(ante|anthe|antey|anthey|inthe|chalu|chaalu|that'?s all|that is all|thats it|nothing else|no more|bas|bus|itna hi|bas itna|enough|pothum|podhum|avvalavu ?than|ashte|ashtu|saaku|athraye ullu|mathi|అంతే|ఇంతే|చాలు|ఏమీ లేదు|ఇంకేమీ లేదు|बस|इतना ही|और कुछ नहीं|அவ்வளவுதான்|போதும்|ಅಷ್ಟೇ|ಸಾಕು|അത്രയേ ഉള്ളൂ|മതി)[\s.!।]*$/i;
/** A short "no" to "anything else?" also means finished. */
const NO_WORDS = /^(no|nope|nahi|nahin|ledu|leedu|ledhu|vaddu|illa|illai|ille|alla|venda|వద్దు|లేదు|కాదు|नहीं|ना|இல்லை|வேண்டாம்|ಇಲ್ಲ|ಬೇಡ|ഇല്ല|വേണ്ട)[\s.!।]*$/i;
const YES_WORDS = /^(yes|yeah|yep|correct|right|ok|okay|haan|han|ha|ji|theek|thik|avunu|aunu|sare|sari|aamam|aam|howdu|houdu|athe|shari|అవును|ఔను|సరే|हाँ|हां|जी|ठीक|சரி|ஆமாம்|ஆம்|ಹೌದು|ಸರಿ|അതെ|ശരി)\b/i;

const SILENCE_MS = 2200; // a long pause ends a part
const FOLLOW_UP_WAIT_MS = 7000; // no answer to "anything else?" = finished
const MAX_FOLLOW_UPS = 3;
const MAX_SECONDS = 240;

/** Read text aloud in the customer's language. Resolves when finished (or quickly if the device has no voice). */
export function speak(text: string, language: string): Promise<void> {
  return new Promise((resolve) => {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return resolve();
    const lang = VOICE_LANGUAGES.find((l) => l.code === language)?.speech || 'en-IN';
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = 0.95;
      const voice = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith(lang.slice(0, 2)));
      if (voice) u.voice = voice;
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
      // Some phones have no voice for the language and never fire "end".
      window.setTimeout(finish, Math.min(14000, 1500 + text.length * 85));
    } catch {
      finish();
    }
  });
}

export interface VoiceNoteRef {
  id: string;
  token: string;
  /** Local copy for playback in this browser */
  playbackUrl?: string;
}

interface VoiceFillProps {
  /** Service category the form is for, or AUTO to let DDS choose. */
  category: string;
  language: string;
  onLanguageChange: (code: string) => void;
  /** Called when the customer confirms the recap ("Yes, that's right"), or when only part could be understood. */
  onResult: (result: VoiceFillResult) => void;
  /** Called whenever a voice note was saved, even if it could not be turned into text. */
  onVoiceNote?: (note: VoiceNoteRef) => void;
  /** Big centred style for the home page. */
  hero?: boolean;
  prompt?: string;
  /** Lets the page react to the conversation (e.g. show extra help only after an error). */
  onPhaseChange?: (phase: string) => void;
}

type Phase = 'idle' | 'listening' | 'asking' | 'followup' | 'converting' | 'working' | 'confirm' | 'done' | 'partial' | 'error';

/**
 * A short conversation instead of a form:
 *  1. Tap the mic and speak. A long pause ends that part.
 *  2. DDS asks "Is there anything else you want to tell?" (out loud, in your language) and listens again.
 *     Saying "ante / that's all / bas", or staying quiet, finishes.
 *  3. DDS reads back what it understood and asks "Is this what you need?" — Yes fills and highlights the
 *     choices below; No starts again.
 * All the parts go into one voice note, which is kept with the order.
 */
export const VoiceFill: React.FC<VoiceFillProps> = ({ category, language, onLanguageChange, onResult, onVoiceNote, hero, prompt, onPhaseChange }) => {
  const [phase, setPhase] = useState<Phase>('idle');
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [liveText, setLiveText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<VoiceFillResult | null>(null);
  const [heardText, setHeardText] = useState('');
  const [showTyping, setShowTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [parts, setParts] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recognitionRef = useRef<any>(null);
  const finalTextRef = useRef('');
  const segmentTextRef = useRef('');
  const peakRef = useRef(0);
  const phaseRef = useRef<Phase>('idle');
  const floorRef = useRef(0.02);
  const spokeRef = useRef(false);
  const lastVoiceRef = useRef(0);
  const segmentStartRef = useRef(0);
  const followUpsRef = useRef(0);
  const finishingRef = useRef(false);
  const languageRef = useRef(language);
  const yesListenRef = useRef<any>(null);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
    onPhaseChange?.(p);
  };

  const stopRecognition = () => {
    try {
      recognitionRef.current?.abort?.();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  };

  const cleanupMedia = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    stopRecognition();
  };

  useEffect(
    () => () => {
      cleanupMedia();
      try {
        yesListenRef.current?.abort?.();
      } catch {
        // ignore
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // ---------------------------------------------------------------- live words (Chrome / Edge / Android)
  const startRecognition = () => {
    const SR = getSpeechRecognition();
    if (!SR) return;
    try {
      const rec = new SR();
      rec.lang = VOICE_LANGUAGES.find((l) => l.code === languageRef.current)?.speech || 'en-IN';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const r = event.results[i];
          if (r.isFinal) {
            finalTextRef.current += `${r[0].transcript} `;
            segmentTextRef.current += `${r[0].transcript} `;
          } else interim += r[0].transcript;
        }
        setLiveText(`${finalTextRef.current}${interim}`.trim());
        if (interim || event.results.length) {
          lastVoiceRef.current = Date.now();
          spokeRef.current = true;
        }
      };
      rec.onerror = () => undefined;
      rec.onend = () => {
        // Chrome stops by itself after a while; keep it going while we are listening.
        if (recognitionRef.current === rec && (phaseRef.current === 'listening' || phaseRef.current === 'followup')) {
          try {
            rec.start();
          } catch {
            // ignore
          }
        }
      };
      rec.start();
      recognitionRef.current = rec;
    } catch {
      recognitionRef.current = null;
    }
  };

  // ---------------------------------------------------------------- the conversation
  const beginSegment = (kind: 'listening' | 'followup') => {
    segmentTextRef.current = '';
    spokeRef.current = false;
    lastVoiceRef.current = Date.now();
    segmentStartRef.current = Date.now();
    setPhaseBoth(kind);
    const rec = recorderRef.current;
    if (rec && rec.state === 'paused') rec.resume();
    startRecognition();
  };

  const endSegment = async () => {
    if (finishingRef.current) return;
    const said = segmentTextRef.current.trim();
    const kind = phaseRef.current;
    setParts((n) => n + (spokeRef.current ? 1 : 0));
    // Finished: "that's all", a short "no" to the question, quiet after the question, or enough questions asked.
    const finished =
      FINISH_WORDS.test(said) ||
      (kind === 'followup' && (!spokeRef.current || (said.split(/\s+/).length <= 3 && NO_WORDS.test(said)))) ||
      followUpsRef.current >= MAX_FOLLOW_UPS;
    if (finished) {
      finish();
      return;
    }
    // Ask "anything else?" without recording our own voice.
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') rec.pause();
    stopRecognition();
    followUpsRef.current += 1;
    setPhaseBoth('asking');
    // Keep the question on screen long enough to read, even where the phone cannot speak it.
    await Promise.all([speak(phrase(languageRef.current).anythingElse, languageRef.current), new Promise((r) => window.setTimeout(r, 2500))]);
    if (phaseRef.current !== 'asking') return; // finished by a button meanwhile
    beginSegment('followup');
  };

  const finish = () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setPhaseBoth('converting');
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopRecognition();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') rec.stop();
  };

  // Watches the sound level: a long pause after speaking ends the part.
  const watch = () => {
    if (finishingRef.current) return;
    const now = Date.now();
    const p = phaseRef.current;
    if (p === 'listening' || p === 'followup') {
      if (spokeRef.current && now - lastVoiceRef.current > SILENCE_MS) {
        void endSegment();
      } else if (p === 'followup' && !spokeRef.current && now - segmentStartRef.current > FOLLOW_UP_WAIT_MS) {
        void endSegment();
      } else if (p === 'listening' && !spokeRef.current && now - segmentStartRef.current > 20000) {
        // Nothing at all for 20 seconds
        finish();
      }
    }
  };

  const handleResult = async (result: VoiceFillResult) => {
    if (result.voiceNote) onVoiceNote?.(result.voiceNote);
    setHeardText(result.transcript || '');
    if (result.partial || !result.readBack) {
      onResult(result);
      setPhaseBoth('partial');
      setMessage(
        `We wrote down what you said. Please check and tap the options below.${result.problem ? ` (${result.problem.message})` : ''}`
      );
      return;
    }
    setPending(result);
    setPhaseBoth('confirm');
    setMessage(result.problem ? result.problem.message : null);
    const lang = languageRef.current;
    await speak(`${result.readBack} ${phrase(lang).isThisRight}`, lang);
    if (phaseRef.current === 'confirm') listenForYesNo(result);
  };

  /** After "Is this what you need?", a spoken yes/no works too (where the browser can listen). */
  const listenForYesNo = (result: VoiceFillResult) => {
    const SR = getSpeechRecognition();
    if (!SR) return;
    try {
      const rec = new SR();
      rec.lang = VOICE_LANGUAGES.find((l) => l.code === languageRef.current)?.speech || 'en-IN';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (event: any) => {
        const said = String(event.results?.[0]?.[0]?.transcript || '').trim();
        if (phaseRef.current !== 'confirm') return;
        if (YES_WORDS.test(said)) confirm(result);
        else if (NO_WORDS.test(said)) void start();
      };
      rec.onerror = () => undefined;
      rec.start();
      yesListenRef.current = rec;
      window.setTimeout(() => {
        try {
          rec.abort();
        } catch {
          // ignore
        }
      }, 7000);
    } catch {
      // buttons still work
    }
  };

  const confirm = (result: VoiceFillResult) => {
    try {
      yesListenRef.current?.abort?.();
    } catch {
      // ignore
    }
    setPending(null);
    setPhaseBoth('done');
    onResult(result);
    void speak(phrase(languageRef.current).gotIt, languageRef.current);
  };

  const send = async (input: { audio?: Blob; text?: string; browserTranscript?: string }, playbackUrl?: string) => {
    setPhaseBoth('working');
    setMessage(null);
    try {
      const result = await marketApi.voiceFill({ ...input, category, language });
      if (result.voiceNote && playbackUrl) result.voiceNote = { ...result.voiceNote, playbackUrl };
      await handleResult(result);
    } catch (err) {
      const e = err as MarketApiError & { voiceNote?: VoiceNoteRef };
      if (e.voiceNote) onVoiceNote?.({ ...e.voiceNote, playbackUrl });
      setPhaseBoth('error');
      setMessage(e.message || 'Could not understand. Please try again.');
      if (e.code === 'AI_NOT_CONFIGURED') setShowTyping(true);
    }
  };

  const start = async () => {
    try {
      yesListenRef.current?.abort?.();
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setMessage(null);
    setPending(null);
    setLiveText('');
    setHeardText('');
    setParts(0);
    finalTextRef.current = '';
    peakRef.current = 0;
    followUpsRef.current = 0;
    finishingRef.current = false;
    if (!window.isSecureContext) {
      setPhaseBoth('error');
      setMessage('The microphone only works on a secure address (https:// or http://localhost). Please type instead.');
      setShowTyping(true);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setPhaseBoth('error');
      setMessage('This phone or browser cannot record. Please type instead.');
      setShowTyping(true);
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      const name = (err as DOMException)?.name;
      setPhaseBoth('error');
      setMessage(
        name === 'NotAllowedError'
          ? 'The microphone is blocked. Click the lock icon next to the web address, allow the microphone, then try again.'
          : name === 'NotFoundError'
          ? 'No microphone was found on this device.'
          : 'The microphone could not be started. Close other apps using it and try again.'
      );
      setShowTyping(true);
      return;
    }
    streamRef.current = stream;

    // Sound meter + pause detection
    floorRef.current = 0.02;
    try {
      const AC: typeof AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AC();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let smooth = 0;
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const d = (data[i] - 128) / 128;
          sum += d * d;
        }
        const rms = Math.sqrt(sum / data.length);
        smooth = smooth * 0.8 + rms * 0.2;
        // background noise level adapts slowly downwards and very slowly upwards
        floorRef.current = smooth < floorRef.current ? smooth * 0.5 + floorRef.current * 0.5 : floorRef.current * 0.999 + smooth * 0.001;
        const v = Math.min(1, smooth * 6);
        peakRef.current = Math.max(peakRef.current, v);
        setLevel(v);
        const p = phaseRef.current;
        if ((p === 'listening' || p === 'followup') && smooth > Math.max(0.025, floorRef.current * 2.8)) {
          lastVoiceRef.current = Date.now();
          if (Date.now() - segmentStartRef.current > 250) spokeRef.current = true;
        }
        watch();
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // meter is optional; the buttons still work
    }

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/mp4')
      ? 'audio/mp4'
      : '';
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = async () => {
      const browserTranscript = (finalTextRef.current || liveTextRef.current || '').trim();
      cleanupMedia();
      setLevel(0);
      const raw = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      if (raw.size < 1200) {
        setPhaseBoth('error');
        setMessage('That was too short. Tap the mic and speak for a few seconds.');
        return;
      }
      setPhaseBoth('converting');
      let upload: Blob = raw;
      try {
        const wav = await toGeminiWav(raw);
        upload = wav.blob;
        if (wav.peak < 0.01 && peakRef.current < 0.03 && !browserTranscript) {
          setPhaseBoth('error');
          setMessage('We could not hear any sound. Check that the right microphone is selected and not muted, then try again.');
          return;
        }
      } catch {
        // Older browsers: send the original recording; the server will say if it cannot read it.
      }
      const playbackUrl = URL.createObjectURL(upload);
      await send({ audio: upload, browserTranscript }, playbackUrl);
    };
    recorderRef.current = recorder;
    recorder.start(1000);
    setSeconds(0);
    beginSegment('listening');
    timerRef.current = window.setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= MAX_SECONDS) finish();
        return phaseRef.current === 'asking' ? s : s + 1;
      });
    }, 1000);
  };

  // Keep the latest live text available inside the recorder callback.
  const liveTextRef = useRef('');
  useEffect(() => {
    liveTextRef.current = liveText;
  }, [liveText]);

  const listening = phase === 'listening' || phase === 'followup' || phase === 'asking';
  const busy = listening || phase === 'working' || phase === 'converting';
  const mm = String(Math.floor(seconds / 60));
  const ss = String(seconds % 60).padStart(2, '0');
  const p = phrase(language);
  const center = hero ? 'max-w-xl mx-auto text-left' : '';

  return (
    <div className={hero ? 'space-y-5 text-center' : 'space-y-4'}>
      <div role="group" aria-label="Choose your language" className={`flex flex-wrap gap-2 ${hero ? 'justify-center' : ''}`}>
        {VOICE_LANGUAGES.map((l) => (
          <button
            key={l.code}
            type="button"
            onClick={() => onLanguageChange(l.code)}
            disabled={busy}
            aria-pressed={language === l.code}
            className={`min-h-11 px-4 rounded-full border-2 text-sm font-bold transition-colors ${
              language === l.code
                ? 'bg-brand-primary border-brand-primary text-white'
                : 'bg-white border-brand-border text-brand-ink hover:border-brand-primary'
            } disabled:opacity-60`}
          >
            {l.native}
          </button>
        ))}
      </div>

      <div className={`flex ${hero ? 'flex-col items-center' : 'flex-col sm:flex-row sm:items-center'} gap-4`}>
        <button
          type="button"
          onClick={listening ? finish : () => void start()}
          disabled={phase === 'working' || phase === 'converting'}
          aria-label={listening ? 'I have finished speaking' : 'Tap and speak'}
          className={`relative shrink-0 rounded-full flex items-center justify-center text-white shadow-lg transition-transform active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary/40 ${
            hero ? 'w-32 h-32 sm:w-36 sm:h-36' : 'w-24 h-24'
          } ${listening ? (phase === 'asking' ? 'bg-amber-600' : 'bg-red-700') : 'bg-gradient-to-br from-brand-primary to-brand-deep'} disabled:opacity-70`}
          style={phase === 'listening' || phase === 'followup' ? { boxShadow: `0 0 0 ${4 + Math.round(level * 22)}px rgba(220, 38, 38, 0.25)` } : undefined}
        >
          {phase === 'working' || phase === 'converting' ? (
            <Loader2 className={`${hero ? 'w-14 h-14' : 'w-10 h-10'} animate-spin`} />
          ) : phase === 'asking' ? (
            <MessageCircleQuestion className={hero ? 'w-14 h-14' : 'w-10 h-10'} />
          ) : listening ? (
            <Square className={`${hero ? 'w-12 h-12' : 'w-9 h-9'} fill-white`} />
          ) : (
            <Mic className={hero ? 'w-14 h-14' : 'w-10 h-10'} />
          )}
        </button>
        <div className={hero ? 'space-y-2' : 'space-y-2 text-left flex-1 min-w-0'}>
          <p className={`${hero ? 'text-xl sm:text-2xl' : 'text-lg'} font-extrabold text-brand-ink`} aria-live="polite" data-testid="voice-status">
            {phase === 'listening'
              ? `Listening… ${mm}:${ss}`
              : phase === 'asking'
              ? p.anythingElse
              : phase === 'followup'
              ? 'Listening… say more, or “that’s all”'
              : phase === 'converting'
              ? 'Preparing your voice note…'
              : phase === 'working'
              ? 'Understanding what you said…'
              : phase === 'confirm'
              ? p.isThisRight
              : phase === 'done'
              ? 'Done! Your choices are highlighted below'
              : phase === 'partial'
              ? 'We saved your words'
              : prompt || 'Tap the mic and tell us what you need'}
          </p>
          {phase === 'asking' && language !== 'English' && <p className="text-sm text-brand-muted">Is there anything else you want to tell us?</p>}
          {(phase === 'listening' || phase === 'followup') && (
            <div className={`h-3 w-48 max-w-full rounded-full bg-brand-lavender overflow-hidden ${hero ? 'mx-auto' : ''}`} aria-hidden="true">
              <div className="h-full bg-red-600 transition-[width] duration-75" style={{ width: `${Math.round(level * 100)}%` }} />
            </div>
          )}
          {phase === 'listening' && level < 0.02 && seconds >= 3 && !spokeRef.current && (
            <p className="text-sm font-semibold text-amber-800">We can’t hear you yet — speak closer to the microphone.</p>
          )}
          <p className="text-sm text-brand-muted">
            {listening
              ? 'Pause when you finish — we will ask if there is anything more. Say “that’s all” (అంతే / बस) to finish.'
              : 'Speak in any language. Say your business name, what you want, and when you need it.'}
          </p>
          {phase === 'idle' && (
            <p className="text-xs text-brand-subtle">
              Your voice note is recorded and kept with your order (
              <Link to="/privacy" target="_blank" className="underline">
                Privacy Policy
              </Link>
              ).
            </p>
          )}
          {listening && (
            <div className={`flex flex-wrap gap-2 ${hero ? 'justify-center' : ''}`}>
              <button
                type="button"
                onClick={finish}
                className="min-h-11 px-4 rounded-full bg-white border-2 border-brand-border text-sm font-bold text-brand-ink hover:border-brand-primary"
              >
                That’s all — I’m done
              </button>
              {phase === 'asking' && (
                <button
                  type="button"
                  onClick={() => {
                    window.speechSynthesis?.cancel();
                    beginSegment('followup');
                  }}
                  className="min-h-11 px-4 rounded-full bg-white border-2 border-brand-border text-sm font-bold text-brand-ink hover:border-brand-primary"
                >
                  Yes, I want to add more
                </button>
              )}
            </div>
          )}
          {parts > 1 && listening && <p className="text-xs text-brand-subtle">{parts} parts recorded</p>}
        </div>
      </div>

      {(listening || phase === 'converting' || phase === 'working') && liveText && (
        <p className={`rounded-xl bg-brand-surface border border-brand-border p-3 text-base text-brand-ink ${center}`} aria-live="polite">
          {liveText}
        </p>
      )}

      {phase === 'confirm' && pending && (
        <div className={`rounded-2xl border-2 border-brand-primary bg-white p-4 space-y-3 ${center}`} data-testid="voice-recap">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">Here is what we understood</p>
          <p className="text-lg text-brand-ink font-semibold">{pending.readBack}</p>
          {pending.description && pending.description !== pending.readBack && (
            <p className="text-sm text-brand-muted">
              <span className="font-bold">In English:</span> {pending.description}
            </p>
          )}
          <p className="text-base font-extrabold text-brand-ink">{p.isThisRight}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => confirm(pending)}
              className="min-h-12 inline-flex items-center gap-2 px-5 rounded-2xl bg-emerald-700 text-white text-base font-extrabold"
            >
              <ThumbsUp className="w-5 h-5" /> Yes, that’s right
            </button>
            <button
              type="button"
              onClick={() => void start()}
              className="min-h-12 inline-flex items-center gap-2 px-5 rounded-2xl bg-white border-2 border-brand-border text-brand-ink text-base font-bold"
            >
              <RotateCcw className="w-5 h-5" /> No, say again
            </button>
            <button
              type="button"
              onClick={() => void speak(`${pending.readBack} ${p.isThisRight}`, language)}
              className="min-h-12 inline-flex items-center gap-2 px-4 rounded-2xl text-brand-primary text-sm font-bold"
            >
              <Volume2 className="w-4 h-4" /> Listen again
            </button>
          </div>
        </div>
      )}

      {phase === 'done' && (
        <div className={`flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 ${center}`}>
          <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-2">
            <p className="text-base text-emerald-900 font-semibold">Great! We filled your choices — they are highlighted below. You can still change them.</p>
            <button
              type="button"
              onClick={() => void start()}
              className="min-h-11 inline-flex items-center gap-2 px-4 rounded-full bg-white border border-brand-border text-brand-ink text-sm font-bold"
            >
              <RotateCcw className="w-4 h-4" /> Speak again
            </button>
          </div>
        </div>
      )}

      {(phase === 'partial' || phase === 'done' || phase === 'confirm') && heardText && (
        <details className={`text-sm ${center}`}>
          <summary className="cursor-pointer font-bold text-brand-primary min-h-11 flex items-center">What we heard</summary>
          <p className="mt-1 text-brand-ink whitespace-pre-wrap">{heardText}</p>
        </details>
      )}

      {message && (
        <div
          role="alert"
          className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
            phase === 'partial' || phase === 'done' || phase === 'confirm'
              ? 'border-sky-200 bg-sky-50 text-sky-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          } ${center}`}
        >
          {phase === 'partial' || phase === 'done' || phase === 'confirm' ? <Info className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <span>{message}</span>
        </div>
      )}

      <div className={hero ? 'max-w-xl mx-auto' : ''}>
        {!showTyping ? (
          <button
            type="button"
            onClick={() => setShowTyping(true)}
            className="inline-flex items-center gap-2 text-sm font-bold text-brand-primary hover:underline min-h-11"
          >
            <Keyboard className="w-4 h-4" /> Prefer to type?
          </button>
        ) : (
          <div className="space-y-2 text-left">
            <label htmlFor={`voicefill-typed-${category}`} className="text-sm font-bold text-brand-ink">
              Type what you need
            </label>
            <textarea
              id={`voicefill-typed-${category}`}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              rows={3}
              placeholder="Example: I need 5 Diwali offer flyers for my sweet shop in Telugu by Friday"
              className="w-full rounded-xl border border-brand-border p-3 text-base focus:border-brand-primary focus:outline-none"
            />
            <button
              type="button"
              disabled={!typed.trim() || busy}
              onClick={() => void send({ text: typed.trim() })}
              className="min-h-11 px-5 rounded-full bg-brand-primary text-white text-sm font-bold disabled:opacity-50"
            >
              Fill the form for me
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

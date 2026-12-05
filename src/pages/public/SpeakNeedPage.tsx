import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { VoiceFill, VoiceNoteRef } from '../../components/market/VoiceFill';
import { VoiceFillResult } from '../../services/marketApi';

/** "Just speak": the customer says what they need, DDS picks the service and fills the order form. */
export const SpeakNeedPage: React.FC = () => {
  const navigate = useNavigate();
  const [language, setLanguage] = useState('Telugu');
  const [result, setResult] = useState<VoiceFillResult | null>(null);
  const [voiceNote, setVoiceNote] = useState<VoiceNoteRef | null>(null);
  const [voicePhase, setVoicePhase] = useState('idle');

  const goToForm = (r: VoiceFillResult) => {
    navigate(`/order/${r.category.toLowerCase()}`, { state: { prefill: r, language, voiceNote: r.voiceNote || voiceNote } });
  };

  return (
    <div className="bg-gradient-to-b from-brand-lavender to-white min-h-[80vh]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div className="text-center space-y-3">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-brand-ink">Tell us what you need</h1>
          <p className="text-base sm:text-lg text-brand-muted">
            Choose your language, tap the big button and speak. When you pause, we ask if there is anything more. Then we read it back to you
            and fill the order.
          </p>
        </div>

        <VoiceFill
          hero
          category="AUTO"
          language={language}
          onLanguageChange={setLanguage}
          onResult={(r) => {
            setResult(r);
            // Confirmed recap: go straight to the order page, where the matching choices are highlighted.
            if (!r.partial && r.readBack) window.setTimeout(() => goToForm(r), 900);
          }}
          onVoiceNote={setVoiceNote}
          onPhaseChange={setVoicePhase}
        />
        {!result && voiceNote && (voicePhase === 'error' || voicePhase === 'partial') && (
          <div className="max-w-xl mx-auto text-center space-y-2">
            <p className="text-sm text-brand-muted">Your voice note is saved. Choose the service and it will be sent with your order.</p>
            <button
              type="button"
              onClick={() => navigate('/order/other', { state: { language, voiceNote } })}
              className="min-h-12 px-6 rounded-2xl bg-brand-primary text-white font-bold"
            >
              Continue with my voice note
            </button>
          </div>
        )}

        {result && (
          <div className="max-w-xl mx-auto bg-white rounded-2xl border border-brand-border p-5 space-y-3 text-center">
            <p className="text-sm text-brand-muted">We think you need</p>
            <p className="text-xl font-extrabold text-brand-ink">{result.categoryTitle}</p>
            {result.title && <p className="text-sm text-brand-ink">{result.title}</p>}
            <button
              type="button"
              onClick={() => goToForm(result)}
              className="min-h-12 w-full sm:w-auto px-8 inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-primary text-white font-extrabold"
            >
              Continue <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}

        <p className="text-center text-sm text-brand-muted">
          Prefer to choose yourself?{' '}
          <Link to="/services" className="font-bold text-brand-primary underline">
            See all services
          </Link>
        </p>
      </div>
    </div>
  );
};

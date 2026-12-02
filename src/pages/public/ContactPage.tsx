import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MessageSquare, MapPin, Send, Globe } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { ddsApi, BrandSettings } from '../../services/ddsApi';
import { useAuth } from '../../context/AuthContext';
import { communicationApi } from '../../services/communicationApi';

export const ContactPage: React.FC = () => {
  const { user } = useAuth();
  const [brand, setBrand] = useState<BrandSettings | null>(null);
  const [formData, setFormData] = useState({
    name: user ? `${user.firstName} ${user.lastName}` : '',
    email: user?.email || '',
    subject: '',
    message: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    ddsApi
      .getBrandSettings()
      .then(setBrand)
      .catch(() => setBrand(null));
  }, []);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Full name is required';
    if (!formData.email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    if (!formData.subject.trim()) newErrors.subject = 'Subject line is required';
    if (!formData.message.trim()) {
      newErrors.message = 'Please provide a message or inquiry';
    } else if (formData.message.trim().length < 10) {
      newErrors.message = 'Message must be at least 10 characters';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedMsg(null);
    setSubmitError(null);
    if (!validate()) return;

    if (!user) {
      setSubmitError('Please sign in to submit an authenticated support ticket, or email our configured support address directly.');
      return;
    }

    try {
      setSubmitting(true);
      await communicationApi.createSupportTicket({
        category: 'TECHNICAL',
        subject: formData.subject.trim(),
        description: `${formData.message.trim()}\n\nContact: ${formData.name.trim()} (${formData.email.trim()})`,
      });
      setSubmittedMsg('Your inquiry has been recorded in the DDS Expo AI Support Desk.');
      setFormData((prev) => ({ ...prev, subject: '', message: '' }));
      setErrors({});
    } catch (err: any) {
      setSubmitError(err.message || 'Unable to submit support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Breadcrumbs items={[{ label: 'Contact' }]} />

      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-brand-ink tracking-tight">
            Contact Support & Inquiries
          </h1>
          <p className="text-sm text-brand-muted mt-1">
            Questions about AI project briefs, staff matching, billing, or contracts? Reach the DDS Expo AI team.
          </p>
        </div>

        {submittedMsg && (
          <Alert
            type="success"
            title="Support Ticket Recorded"
            message={submittedMsg}
            onDismiss={() => setSubmittedMsg(null)}
          />
        )}

        {submitError && (
          <Alert
            type="warning"
            title="Action Notice"
            message={submitError}
            onDismiss={() => setSubmitError(null)}
          />
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-7 bg-white rounded-2xl border border-brand-border p-6 sm:p-8 space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-deep">
              Send us a Message
            </h2>

            {!user && (
              <p className="text-xs text-brand-muted bg-brand-surface border border-brand-border rounded-xl p-3">
                Sign in to log a tracked ticket directly in our support desk, or{' '}
                <Link to="/login" className="text-brand-primary font-semibold hover:underline">
                  sign in now
                </Link>
                .
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Full Name"
                placeholder="Your full name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                error={errors.name}
              />

              <Input
                label="Email Address"
                type="email"
                placeholder="name@company.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                error={errors.email}
              />

              <Input
                label="Subject"
                placeholder="What can we help you with?"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                error={errors.subject}
              />

              <div className="text-left">
                <label htmlFor="contactpage-message" className="block text-xs font-semibold text-brand-ink mb-1.5">
                  Message
                </label>
                <textarea id="contactpage-message"
                  rows={4}
                  placeholder="Describe your inquiry with detail..."
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className={`w-full bg-white text-brand-ink placeholder:text-brand-subtle border text-sm rounded-lg p-3 transition-all focus:outline-none focus:ring-2 ${
                    errors.message
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                      : 'border-brand-border focus:border-brand-primary focus:ring-brand-lavender'
                  }`}
                />
                {errors.message && (
                  <p className="mt-1 text-xs text-red-600 font-medium">{errors.message}</p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full font-semibold"
                isLoading={submitting}
                rightIcon={<Send className="w-4 h-4" />}
              >
                Submit Support Ticket
              </Button>
            </form>
          </div>

          <div className="md:col-span-5 space-y-6">
            <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-subtle">
                Official Channels
              </h3>

              <div className="space-y-4 text-xs">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-brand-lavender text-brand-primary flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-brand-ink">Support Email</p>
                    <p className="text-brand-muted">
                      {brand?.supportEmail || 'Not configured in Admin Brand Settings'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-brand-lavender text-brand-primary flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-brand-ink">HR & Onboarding</p>
                    <p className="text-brand-muted">
                      {brand?.hrEmail || 'Not configured in Admin Brand Settings'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-brand-lavender text-brand-primary flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-brand-ink">Company Address</p>
                    <p className="text-brand-muted">
                      {brand?.registeredAddress || 'Address managed in Admin Brand Settings'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-brand-lavender text-brand-primary flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-brand-ink">Official Domain</p>
                    <p className="text-brand-muted">{brand?.canonicalUrl || 'https://ddsexpoai.ai'}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import { ExternalLink, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { GymHours } from '../components/common/GymHours';
import { PageHeader } from '../components/common/PageHeader';
import { useSiteConfig } from '../context/useSiteConfig';
import { apiRequest } from '../services/api';
import { safeExternalUrl, whatsappUrl } from '../utils/links';

export function ContactPage() {
  const { config } = useSiteConfig();
  const [searchParams] = useSearchParams();
  // Free-trial CTAs link here with ?intent=free-trial; those submissions go
  // to the dedicated trial-booking endpoint (admin sees them under Inquiries
  // as FREE_TRIAL), everything else uses the contact-inquiry endpoint.
  const isFreeTrial = searchParams.get('intent') === 'free-trial';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(
    isFreeTrial
      ? 'I would like to book a free trial session at Rudra Gym. Please confirm an available date and time.'
      : '',
  );
  const [preferredDate, setPreferredDate] = useState('');
  const [website, setWebsite] = useState(''); // honeypot, hidden from real users
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || name.trim().length < 2 || !phone.trim()) {
      toast.error('Please fill in your name and phone number.');
      return;
    }
    const normalizedPhone = phone.replace(/[\s-]/g, '');
    if (!/^\+?[0-9]{8,15}$/.test(normalizedPhone)) {
      toast.error('Please enter a valid phone number (digits only, optional +).');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error('Please enter a valid email address, or leave it blank.');
      return;
    }
    if (!isFreeTrial && message.trim().length < 5) {
      toast.error('Please add a short message (at least 5 characters).');
      return;
    }
    if (isFreeTrial && preferredDate) {
      const chosen = new Date(`${preferredDate}T12:00:00`);
      const now = Date.now();
      if (Number.isNaN(chosen.getTime()) || chosen.getTime() < now - 864e5 || chosen.getTime() > now + 90 * 864e5) {
        toast.error('Pick a preferred date within the next 90 days.');
        return;
      }
    }

    setSubmitting(true);
    setSubmittedMessage(null);
    try {
      const res = isFreeTrial
        ? await apiRequest<{ message: string }>('/public/trial-booking', {
            method: 'POST',
            body: JSON.stringify({
              name: name.trim(),
              phone: normalizedPhone,
              email: email.trim(),
              preferredDate: preferredDate || null,
              message: message.trim(),
              website,
            }),
          })
        : await apiRequest<{ message: string }>('/public/contact', {
            method: 'POST',
            body: JSON.stringify({
              name: name.trim(),
              phone: normalizedPhone,
              email: email.trim(),
              message: message.trim(),
              website,
            }),
          });
      const success =
        res.message ||
        (isFreeTrial
          ? 'Free trial request received. We will call you to confirm.'
          : 'Inquiry submitted! Coach Ajay or our team will contact you soon.');
      toast.success(success);
      setSubmittedMessage(success);
      setName('');
      setPhone('');
      setEmail('');
      setPreferredDate('');
      setMessage(
        isFreeTrial
          ? 'I would like to book a free trial session at Rudra Gym. Please confirm an available date and time.'
          : '',
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Could not reach server. Please call us or tap WhatsApp.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const [{ today, maxTrialDate }] = useState(() => ({
    today: new Date().toISOString().slice(0, 10),
    maxTrialDate: new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10),
  }));
  const waUrl = whatsappUrl(config.contact.whatsappNumber, config.contact.whatsappPrefill);
  const mapsUrl = safeExternalUrl(config.contact.mapsQueryUrl);

  return (
    <div>
      <PageHeader
        eyebrow="Visit or Reach Out"
        title="Contact Rudra Gym"
        description="Drop by our Somarasampettai training floor in Trichy, call Coach Ajay directly, or message us on WhatsApp."
      />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <div className="flex items-start gap-3">
                <MapPin
                  className="mt-1 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="font-display text-2xl font-bold uppercase">Location</h2>
                  <p className="mt-1.5 text-sm text-[var(--color-muted)]">
                    {config.contact.address}
                  </p>
                  {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-press mt-3 inline-flex min-h-10 items-center gap-1.5 text-xs font-bold tracking-wide text-[var(--color-primary)] uppercase hover:underline"
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <div className="flex items-start gap-3">
                <Phone
                  className="mt-1 h-5 w-5 shrink-0 text-[var(--color-primary)]"
                  aria-hidden="true"
                />
                <div className="w-full">
                  <h2 className="font-display text-2xl font-bold uppercase">Phone &amp; Coach</h2>
                  <p className="mt-1 text-sm text-[var(--color-muted)]">
                    Head Coach:{' '}
                    <span className="font-semibold text-white">{config.contact.coachName}</span>
                  </p>
                  <div className="mt-3 flex flex-col gap-2">
                    {config.contact.phones.map((num) => (
                      <a
                        key={num}
                        href={`tel:${num}`}
                        className="btn-press tabular-nums inline-flex min-h-11 items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2 text-sm font-semibold text-white hover:border-[var(--color-primary)]"
                      >
                        <span>{num}</span>
                        <span className="text-xs text-[var(--color-primary)]">Tap to Call</span>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#25D366]/35 bg-[#25D366]/10 p-6">
              <h2 className="font-display text-2xl font-bold text-white uppercase">
                Quick WhatsApp Inquiry
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Prefer WhatsApp? Send a prefilled message directly to Rudra Gym.
              </p>
              {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25D366] px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-[#20bd5a]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Message on WhatsApp</span>
              </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8"
            >
              <h2 className="font-display text-3xl font-bold uppercase">
                {isFreeTrial ? 'Book a Free Trial' : 'Send an Inquiry'}
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                {isFreeTrial
                  ? 'Tell us how to reach you and we will confirm your free trial session time.'
                  : 'Ask about timings, membership fees, or personal coaching with Coach Ajay.'}
              </p>
              <p className="tabular-nums mt-2 text-xs text-[var(--color-muted)]">
                <GymHours />
                {config.contact.email && (
                  <>
                    {' · Email: '}
                    <a href={`mailto:${config.contact.email}`} className="font-semibold text-[var(--color-secondary)] hover:underline">
                      {config.contact.email}
                    </a>
                  </>
                )}
              </p>

              {submittedMessage && (
                <div
                  role="status"
                  className="mt-5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-200"
                >
                  {submittedMessage}
                </div>
              )}

              {/* Honeypot: hidden from people, bots fill it and get dropped. */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="block text-sm font-medium text-white">
                    Full Name <span className="text-[var(--color-primary)]">*</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
                  />
                </div>

                <div>
                  <label htmlFor="contact-phone" className="block text-sm font-medium text-white">
                    Phone Number <span className="text-[var(--color-primary)]">*</span>
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="contact-email" className="block text-sm font-medium text-white">
                  Email Address (Optional)
                </label>
                <input
                  id="contact-email"
                  type="email"
                  maxLength={150}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
                />
              </div>

              {isFreeTrial && (
                <div className="mt-4">
                  <label htmlFor="trial-date" className="block text-sm font-medium text-white">
                    Preferred Date (Optional)
                  </label>
                  <input
                    id="trial-date"
                    type="date"
                    min={today}
                    max={maxTrialDate}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white sm:max-w-xs"
                  />
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    Pick a day in the next 90 days and we will call to confirm the time.
                  </p>
                </div>
              )}

              <div className="mt-4">
                <label htmlFor="contact-message" className="block text-sm font-medium text-white">
                  Message{' '}
                  {isFreeTrial ? (
                    <span className="text-[var(--color-muted)]">(Optional)</span>
                  ) : (
                    <span className="text-[var(--color-primary)]">*</span>
                  )}
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required={!isFreeTrial}
                  maxLength={1000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us what plan or timing you are looking for..."
                  className="mt-1.5 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-press mt-6 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)] disabled:opacity-60 sm:w-auto"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Sending...' : isFreeTrial ? 'Request Free Trial' : 'Send Inquiry'}</span>
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Send, CheckCircle2, Mail, Phone, MapPin } from 'lucide-react';
import { usePortfolio, useLocalizedData, useT } from './PortfolioContext';
import { resolveContactEmail } from './contact';
import { playGlassSound } from './soundEffects';

export const ContactSection: React.FC = () => {
  const { addMessage } = usePortfolio();
  const data = useLocalizedData();
  const t = useT();
  const { personalDetails } = data.about;
  const contactEmail = resolveContactEmail(data);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setErrorMessage(t('contact.errFill'));
      return;
    }

    setIsSubmitting(true);

    try {
      const sent = await addMessage(formData.name, formData.email, formData.message);
      if (!sent) {
        setErrorMessage(t('contact.errSave'));
        return;
      }

      await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      }).catch(() => {});

      playGlassSound('success');
      setSuccess(true);
      setFormData({ name: '', email: '', message: '' });
      setTimeout(() => setSuccess(false), 5000);
    } catch {
      setErrorMessage(t('contact.errSend'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contacts" className="py-20 sm:py-28 px-4 sm:px-6 relative overflow-hidden">
      <div className="max-w-4xl w-full mx-auto">
        {/* Centered Header */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="text-center mb-12 sm:mb-16"
        >
          <span className="text-xs font-bold tracking-[0.25em] text-sky-600 dark:text-sky-400 uppercase block mb-2">
            {t('contact.kicker')}
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t('contact.title')}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-3 font-medium">
            {t('contact.subtitle')}
          </p>
        </motion.div>

        {/* Single Liquid Glass Form Card */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-3xl liquid-glass p-8 sm:p-12"
        >
          {success ? (
            <div className="p-8 text-center flex flex-col items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                {t('contact.sentTitle')}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md">
                {t('contact.thanks', { name: data.profile.name ? ` ${data.profile.name}` : '' })}
              </p>
              <button
                onClick={() => setSuccess(false)}
                className="mt-6 px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer"
              >
                {t('contact.another')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {errorMessage && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                  {errorMessage}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                  {t('contact.name')}
                </label>
                <input
                  type="text"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3.5 rounded-xl liquid-input focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm text-slate-900 dark:text-white transition-all placeholder:text-slate-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                  {t('contact.email')}
                </label>
                <input
                  type="email"
                  placeholder="johndoe@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-3.5 rounded-xl liquid-input focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm text-slate-900 dark:text-white transition-all placeholder:text-slate-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                  {t('contact.message')}
                </label>
                <textarea
                  rows={5}
                  placeholder={t('contact.msgPlaceholder')}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full px-4 py-3.5 rounded-xl liquid-input focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm text-slate-900 dark:text-white transition-all resize-none placeholder:text-slate-400"
                  required
                />
              </div>

              <div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold text-xs sm:text-sm uppercase tracking-wider transition-all duration-200 shadow-lg shadow-sky-500/25 hover:opacity-95 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    t('contact.sending')
                  ) : (
                    <>
                      <span>{t('contact.send')}</span>
                      <Send className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* 3-Column Quick Contact Info Row */}
          <div className="mt-10 pt-8 border-t border-slate-200/70 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div className="flex flex-col items-center p-3 rounded-2xl liquid-glass-card">
              <Mail className="w-5 h-5 text-sky-600 dark:text-sky-400 mb-1.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t('contact.email')}
              </span>
              {contactEmail ? (
                <a
                  href={`mailto:${contactEmail}`}
                  className="text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 hover:underline break-all mt-0.5"
                >
                  {contactEmail}
                </a>
              ) : (
                <span className="text-xs font-semibold text-slate-400 mt-0.5">—</span>
              )}
            </div>

            <div className="flex flex-col items-center p-3 rounded-2xl liquid-glass-card">
              <Phone className="w-5 h-5 text-sky-600 dark:text-sky-400 mb-1.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t('contact.phone')}
              </span>
              {personalDetails.phone ? (
                <a
                  href={`https://wa.me/${personalDetails.phone.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 hover:underline tabular-nums mt-0.5"
                >
                  {personalDetails.phone}
                </a>
              ) : (
                <span className="text-xs font-semibold text-slate-400 mt-0.5">—</span>
              )}
            </div>

            <div className="flex flex-col items-center p-3 rounded-2xl liquid-glass-card">
              <MapPin className="w-5 h-5 text-sky-600 dark:text-sky-400 mb-1.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t('contact.location')}
              </span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                {personalDetails.placeOfBirth || '—'}
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

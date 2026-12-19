import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUp, X } from 'lucide-react';
import { usePortfolio, useLocalizedData, useT } from './PortfolioContext';
import { Markdown } from './Markdown';
import { resolveContactEmail } from './contact';
import { readTextStream } from './streamText';

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  time: string;
}

export const AIAssistant: React.FC = () => {
  const { lang } = usePortfolio();
  const data = useLocalizedData();
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const ownerName = data.profile.name || data.about.personalDetails.name || t('chat.ownerFallback');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-init',
      sender: 'ai',
      text: t('chat.greeting', { name: data.profile.name ? ` ${data.profile.name}` : '' }),
      time: new Date().toTimeString().slice(0, 5)
    }
  ]);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'msg-init'
        ? [{ ...prev[0], text: t('chat.greeting', { name: data.profile.name ? ` ${data.profile.name}` : '' }) }]
        : prev
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, data.profile.name]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamingRef = useRef(false);

  const formatCurrentTime = () => {
    const d = new Date();
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: streamingRef.current ? 'auto' : 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, isTyping]);

  const handleSend = async (messageText?: string) => {
    const textToSend = (messageText || input).trim();
    if (!textToSend || isTyping || streamingRef.current) return;

    const userMsg: ChatMessage = {
      id: 'user-' + Date.now(),
      sender: 'user',
      text: textToSend,
      time: formatCurrentTime()
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const portfolioContext = `
Nama: ${data.about.personalDetails.name || data.profile.name || 'Belum diisi'}
Role / Keahlian: ${data.profile.titles.join(', ') || 'Belum diisi'}
Bio: ${data.profile.bio || 'Belum diisi'}
Who Am I: ${data.about.whoAmI || 'Belum diisi'}
My Approach: ${data.about.myApproach || 'Belum diisi'}
Pendidikan: ${data.about.personalDetails.education || 'Belum diisi'} (GPA: ${data.about.personalDetails.gpa || '—'})
Lokasi: ${data.about.personalDetails.placeOfBirth || 'Belum diisi'}
Kontak: Email ${resolveContactEmail(data) || '—'}, Telp/WA ${data.about.personalDetails.phone || '—'}
Pengalaman:
${data.experiences.length > 0 ? data.experiences.map((e) => `- ${e.year}: ${e.role} di ${e.company}. ${e.description} (Skills: ${e.skills.join(', ')})`).join('\n') : 'Belum ada data pengalaman'}
Tech Stack:
${data.techStack.length > 0 ? data.techStack.map((c) => `- ${c.category}: ${c.items.map((i) => i.name).join(', ')}`).join('\n') : 'Belum ada data tech stack'}
Projects:
${data.projects.length > 0 ? data.projects.map((p) => `- ${p.title} (${p.category}): ${p.shortDescription} [Tags: ${p.tags.join(', ')}]`).join('\n') : 'Belum ada proyek'}
      `.trim();

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          portfolioContext,
          stream: true,
          lang,
          history: messages.map((m) => ({
            role: m.sender === 'user' ? 'user' : 'assistant',
            text: m.text
          }))
        })
      });

      if (res.ok && (res.headers.get('content-type') || '').includes('text/plain')) {
        // Jawaban mengalir (streaming): balon chat dibuat saat teks pertama tiba lalu terus bertambah.
        const aiId = 'ai-' + Date.now();
        let created = false;
        streamingRef.current = true;
        setIsStreaming(true);
        try {
          const full = await readTextStream(res, (text) => {
            if (!created) {
              created = true;
              setIsTyping(false);
              setMessages((prev) => [
                ...prev,
                { id: aiId, sender: 'ai', text, time: formatCurrentTime() }
              ]);
            } else {
              setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...m, text } : m)));
            }
          });
          if (!full.trim()) throw new Error('Empty stream');
        } catch (streamErr) {
          // Kalau belum ada teks sama sekali, jatuh ke jawaban cadangan; kalau sudah ada, pertahankan teksnya.
          if (!created) throw streamErr;
        } finally {
          streamingRef.current = false;
          setIsStreaming(false);
          setIsTyping(false);
        }
      } else if (res.ok) {
        const json = await res.json();
        const reply = json.reply || json.fallback;
        setTimeout(() => {
          setMessages((prev) => [
            ...prev,
            {
              id: 'ai-' + Date.now(),
              sender: 'ai',
              text: reply,
              time: formatCurrentTime()
            }
          ]);
          setIsTyping(false);
        }, 500);
      } else {
        throw new Error(`HTTP ${res.status} dari /api/assistant`);
      }
    } catch (assistantError) {
      // Jawaban cadangan dipakai diam-diam; catat penyebabnya agar mudah ditelusuri (F12 -> Console).
      console.warn('[AI Assistant] memakai jawaban cadangan lokal:', assistantError);
      setTimeout(() => {
        let fallbackText = '';
        const q = textToSend.toLowerCase();
        const projectTitles = data.projects.map((p) => p.title).filter(Boolean);
        const techNames = data.techStack.flatMap((c) => c.items.map((i) => i.name)).filter(Boolean);
        const hasName = Boolean(data.profile.name || data.about.personalDetails.name);

        if (/siapa|who/.test(q)) {
          fallbackText = hasName ? t('chat.fb.who', { name: ownerName }) : t('chat.fb.whoEmpty');
        } else if (/project|proyek|karya|work/.test(q)) {
          fallbackText = projectTitles.length > 0 ? t('chat.fb.projects', { list: projectTitles.join(', ') }) : t('chat.fb.projectsEmpty');
        } else if (/tech|stack|skill|teknolog/.test(q)) {
          fallbackText = techNames.length > 0 ? t('chat.fb.tech', { list: techNames.join(', ') }) : t('chat.fb.techEmpty');
        } else if (/kontak|hubungi|email|contact|reach|\bwa\b|whatsapp/.test(q)) {
          fallbackText =
            resolveContactEmail(data) || data.about.personalDetails.phone
              ? t('chat.fb.contact', { email: resolveContactEmail(data) || '—', phone: data.about.personalDetails.phone || '—' })
              : t('chat.fb.contactEmpty');
        } else {
          fallbackText = data.profile.bio ? t('chat.fb.bio', { name: ownerName, bio: data.profile.bio }) : t('chat.fb.empty');
        }

        setMessages((prev) => [
          ...prev,
          {
            id: 'ai-' + Date.now(),
            sender: 'ai',
            text: `${fallbackText}\n\n*${t('chat.fbNote')}*`,
            time: formatCurrentTime()
          }
        ]);
        setIsTyping(false);
      }, 600);
    }
  };

  const promptSuggestions = [
    t('chat.s1'),
    t('chat.s2'),
    t('chat.s3'),
    t('chat.s4')
  ];

  return (
    <>
      {/* Floating Circular Liquid Glass Trigger Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setIsOpen(!isOpen)}
          aria-label={t('chat.toggle')}
          className="relative w-14 h-14 rounded-full liquid-glass text-slate-900 dark:text-white flex items-center justify-center cursor-pointer"
        >
          {isOpen ? (
            <X className="w-6 h-6" />
          ) : (
            <div className="relative flex items-center justify-center">
              <span className="font-extrabold text-xs tracking-wider text-sky-600 dark:text-sky-400">
                AI
              </span>
              <span className="absolute -top-1.5 -right-2 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-950" />
            </div>
          )}
        </motion.button>
      </div>

      {/* Liquid Glass Chat Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="ai-assistant-modal"
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 15 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-24 right-4 sm:right-6 z-40 w-[92vw] sm:w-[380px] max-h-[560px] h-[520px] rounded-3xl liquid-glass flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/25 dark:border-white/10 flex items-center justify-between bg-white/30 dark:bg-white/[0.03]">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl liquid-glass-pill flex items-center justify-center font-bold text-xs text-sky-600 dark:text-sky-400">
                  AI
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                    {data.profile.name ? t('chat.titleNamed', { name: data.profile.name }) : t('chat.title')}
                  </h4>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      {t('chat.online')}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-full liquid-glass-pill text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                aria-label={t('chat.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick suggestions pills */}
            <div className="px-4 py-2.5 border-b border-white/20 dark:border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {promptSuggestions.map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(s)}
                  className="whitespace-nowrap px-3 py-1 rounded-full text-[11px] font-semibold liquid-glass-pill text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Messages Body */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {messages.map((msg) => {
                const isAi = msg.sender === 'ai';
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.25 }}
                    className={`flex flex-col ${isAi ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[85%] px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                        isAi
                          ? 'liquid-glass-card text-slate-800 dark:text-slate-100 rounded-tl-sm'
                          : 'bg-gradient-to-r from-sky-500 to-blue-600 text-white font-medium rounded-tr-sm shadow-md shadow-sky-500/20'
                      }`}
                    >
                      {isAi ? <Markdown text={msg.text} /> : msg.text}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 px-1 tabular-nums">
                      {msg.time}
                    </span>
                  </motion.div>
                );
              })}

              {isTyping && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-1.5 p-3 rounded-2xl liquid-glass-card w-fit"
                >
                  <span className="w-2 h-2 rounded-full bg-sky-500 animate-bounce" />
                  <span
                    className="w-2 h-2 rounded-full bg-sky-500 animate-bounce"
                    style={{ animationDelay: '0.2s' }}
                  />
                  <span
                    className="w-2 h-2 rounded-full bg-sky-500 animate-bounce"
                    style={{ animationDelay: '0.4s' }}
                  />
                </motion.div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <div className="p-3 border-t border-white/25 dark:border-white/10 bg-white/30 dark:bg-white/[0.03]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-2xl liquid-input"
              >
                <input
                  type="text"
                  placeholder={t('chat.placeholder')}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  className="flex-1 bg-transparent py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                />
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  type="submit"
                  disabled={!input.trim() || isTyping || isStreaming}
                  className="p-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
                  aria-label={t('chat.sendMsg')}
                >
                  <ArrowUp className="w-4 h-4" />
                </motion.button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

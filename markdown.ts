// Parser markdown kecil & aman (tanpa dependensi, tanpa HTML mentah) untuk balasan chat AI.
// Mendukung: **tebal**, *miring*, `kode`, [teks](https://tautan), URL polos, daftar (-, *, 1.), judul (#), blok kode (```).
// Aman untuk streaming: penanda yang belum ditutup (mis. "**tebal" yang masih diketik) tampil apa adanya.

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: Inline[] }
  | { type: 'italic'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: Inline[] }
  | { type: 'br' };

export type Block =
  | { type: 'p'; children: Inline[] }
  | { type: 'h'; level: 1 | 2 | 3; children: Inline[] }
  | { type: 'ul'; items: Inline[][] }
  | { type: 'ol'; items: Inline[][] }
  | { type: 'code'; text: string };

export function safeHref(raw: string): string | null {
  const href = raw.trim();
  return /^(https?:\/\/|mailto:)[^\s<>"']+$/i.test(href) ? href : null;
}

const URL_RE = /^https?:\/\/[^\s<>"')\]]+/i;

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let buf = '';
  const flush = () => {
    if (buf) {
      out.push({ type: 'text', text: buf });
      buf = '';
    }
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i];

    if (ch === '`') {
      const end = src.indexOf('`', i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: 'code', text: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    if (ch === '*' && src[i + 1] === '*') {
      const end = src.indexOf('**', i + 2);
      if (end > i + 2 && !/^\s|\s$/.test(src.slice(i + 2, end))) {
        flush();
        out.push({ type: 'bold', children: parseInline(src.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    if (ch === '*' && src[i + 1] !== '*' && src[i + 1] !== ' ' && src[i + 1] !== undefined) {
      let end = i + 1;
      let found = -1;
      while ((end = src.indexOf('*', end)) !== -1) {
        if (src[end + 1] !== '*' && src[end - 1] !== '*' && src[end - 1] !== ' ' && end > i + 1) {
          found = end;
          break;
        }
        end += 1;
      }
      if (found > -1) {
        flush();
        out.push({ type: 'italic', children: parseInline(src.slice(i + 1, found)) });
        i = found + 1;
        continue;
      }
    }

    if (ch === '[') {
      const m = /^\[([^\]\n]{1,200})\]\(([^)\s]{1,500})\)/.exec(src.slice(i));
      if (m) {
        const href = safeHref(m[2]);
        if (href) {
          flush();
          out.push({ type: 'link', href, children: parseInline(m[1]) });
          i += m[0].length;
          continue;
        }
      }
    }

    if ((ch === 'h' || ch === 'H') && /^https?:\/\//i.test(src.slice(i, i + 8))) {
      const m = URL_RE.exec(src.slice(i));
      if (m) {
        const url = m[0].replace(/[.,;:!?]+$/, '');
        const href = safeHref(url);
        if (href) {
          flush();
          out.push({ type: 'link', href, children: [{ type: 'text', text: url }] });
          i += url.length;
          continue;
        }
      }
    }

    buf += ch;
    i += 1;
  }
  flush();
  return out;
}

function inlineWithBreaks(lines: string[]): Inline[] {
  const out: Inline[] = [];
  lines.forEach((line, idx) => {
    if (idx > 0) out.push({ type: 'br' });
    out.push(...parseInline(line));
  });
  return out;
}

export function parseMarkdown(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  let i = 0;

  const flushPara = () => {
    if (para.length) {
      blocks.push({ type: 'p', children: inlineWithBreaks(para) });
      para = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    if (/^```/.test(line.trim())) {
      flushPara();
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1; // lewati penutup (atau akhir teks saat masih streaming)
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushPara();
      blocks.push({ type: 'h', level: heading[1].length as 1 | 2 | 3, children: parseInline(heading[2].trim()) });
      i += 1;
      continue;
    }

    const ul = /^\s*[-*•]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ul || ol) {
      flushPara();
      const ordered = Boolean(ol);
      const items: Inline[][] = [];
      while (i < lines.length) {
        const m = ordered ? /^\s*\d+[.)]\s+(.*)$/.exec(lines[i]) : /^\s*[-*•]\s+(.*)$/.exec(lines[i]);
        if (!m) break;
        items.push(parseInline(m[1]));
        i += 1;
      }
      blocks.push(ordered ? { type: 'ol', items } : { type: 'ul', items });
      continue;
    }

    if (line.trim() === '') {
      flushPara();
      i += 1;
      continue;
    }

    para.push(line);
    i += 1;
  }
  flushPara();
  return blocks;
}

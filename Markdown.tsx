import React, { useMemo } from 'react';
import { Block, Inline, parseMarkdown } from './markdown';

// Render markdown aman ke elemen React (tanpa dangerouslySetInnerHTML; tautan hanya http/https/mailto).
const renderInline = (nodes: Inline[], prefix: string): React.ReactNode[] =>
  nodes.map((n, i) => {
    const key = `${prefix}${i}`;
    switch (n.type) {
      case 'text':
        return <React.Fragment key={key}>{n.text}</React.Fragment>;
      case 'br':
        return <br key={key} />;
      case 'bold':
        return (
          <strong key={key} className="font-bold">
            {renderInline(n.children, `${key}.`)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {renderInline(n.children, `${key}.`)}
          </em>
        );
      case 'code':
        return (
          <code key={key} className="px-1 py-0.5 rounded bg-slate-900/10 dark:bg-white/10 font-mono text-[0.85em]">
            {n.text}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={n.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-sky-600 dark:text-sky-400 break-words"
          >
            {renderInline(n.children, `${key}.`)}
          </a>
        );
      default:
        return null;
    }
  });

const renderBlock = (b: Block, i: number): React.ReactNode => {
  const key = `b${i}`;
  switch (b.type) {
    case 'p':
      return (
        <p key={key} className="mb-2 last:mb-0">
          {renderInline(b.children, `${key}.`)}
        </p>
      );
    case 'h':
      return (
        <p key={key} className="mb-1.5 mt-1 first:mt-0 font-bold">
          {renderInline(b.children, `${key}.`)}
        </p>
      );
    case 'ul':
      return (
        <ul key={key} className="mb-2 last:mb-0 list-disc pl-5 space-y-0.5">
          {b.items.map((item, j) => (
            <li key={j}>{renderInline(item, `${key}.${j}.`)}</li>
          ))}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} className="mb-2 last:mb-0 list-decimal pl-5 space-y-0.5">
          {b.items.map((item, j) => (
            <li key={j}>{renderInline(item, `${key}.${j}.`)}</li>
          ))}
        </ol>
      );
    case 'code':
      return (
        <pre key={key} className="mb-2 last:mb-0 p-2.5 rounded-xl bg-slate-900/10 dark:bg-white/10 overflow-x-auto text-[0.85em] font-mono">
          <code>{b.text}</code>
        </pre>
      );
    default:
      return null;
  }
};

export const Markdown: React.FC<{ text: string }> = ({ text }) => {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return <>{blocks.map(renderBlock)}</>;
};

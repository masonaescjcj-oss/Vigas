'use client';

import { useState, type ReactNode } from 'react';
import { Icon } from '../ui';

interface CodeBlockProps {
  lang: string;
  code: string;
  isFa: boolean;
}

function CodeBlock({ lang, code, isFa }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="vchat-code" dir="ltr">
      <div className="vchat-code-head">
        <span className="mn">{lang || 'code'}</span>
        <button type="button" className="vchat-code-copy" onClick={onCopy}>
          <Icon name={copied ? 'check' : 'copy'} size={13} />
          <span>{copied ? (isFa ? 'کپی شد' : 'Copied') : isFa ? 'کپی' : 'Copy'}</span>
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;

  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('`')) {
      out.push(
        <code key={k++} className="vchat-inline-code" dir="ltr">
          {tok.slice(1, -1)}
        </code>,
      );
    } else if (tok.startsWith('**')) {
      out.push(<strong key={k++}>{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith('*')) {
      out.push(<em key={k++}>{tok.slice(1, -1)}</em>);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function renderTextBlocks(raw: string, keyPrefix: string): ReactNode[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const nodes: ReactNode[] = [];
  let i = 0;
  let idx = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Headings
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (hMatch) {
      const level = hMatch[1]!.length;
      const content = renderInline(hMatch[2]!);
      const Tag = level === 1 ? 'h3' : level === 2 ? 'h4' : 'h5';
      nodes.push(
        <Tag key={`${keyPrefix}-h-${idx++}`} dir="auto" className="vchat-md-h">
          {content}
        </Tag>,
      );
      i += 1;
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i]!)) {
        items.push(lines[i]!.replace(/^\s*[-*•]\s+/, ''));
        i += 1;
      }
      nodes.push(
        <ul key={`${keyPrefix}-ul-${idx++}`} className="vchat-md-list">
          {items.map((it, j) => (
            <li key={j} dir="auto">
              {renderInline(it)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i]!)) {
        items.push(lines[i]!.replace(/^\s*\d+[.)]\s+/, ''));
        i += 1;
      }
      nodes.push(
        <ol key={`${keyPrefix}-ol-${idx++}`} className="vchat-md-list">
          {items.map((it, j) => (
            <li key={j} dir="auto">
              {renderInline(it)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph (join consecutive plain lines)
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() !== '' &&
      !/^(#{1,3})\s+/.test(lines[i]!.trim()) &&
      !/^\s*[-*•]\s+/.test(lines[i]!) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]!)
    ) {
      para.push(lines[i]!);
      i += 1;
    }
    nodes.push(
      <p key={`${keyPrefix}-p-${idx++}`} dir="auto" className="vchat-md-p">
        {para.map((pl, j) => (
          <span key={j}>
            {j > 0 && <br />}
            {renderInline(pl)}
          </span>
        ))}
      </p>,
    );
  }

  return nodes;
}

/** Lightweight, zero-dependency Markdown renderer with copyable fenced code blocks and bidi auto-direction. */
export function ChatMarkdown({ content, isFa }: { content: string; isFa: boolean }) {
  const parts: Array<{ kind: 'text'; body: string } | { kind: 'code'; lang: string; body: string }> = [];
  const fenceRe = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = fenceRe.exec(content)) !== null) {
    if (m.index > last) {
      parts.push({ kind: 'text', body: content.slice(last, m.index) });
    }
    parts.push({ kind: 'code', lang: m[1] || '', body: m[2]!.replace(/\n$/, '') });
    last = m.index + m[0].length;
  }
  if (last < content.length) {
    parts.push({ kind: 'text', body: content.slice(last) });
  }

  return (
    <div className="vchat-md">
      {parts.map((part, idx) =>
        part.kind === 'code' ? (
          <CodeBlock key={`c-${idx}`} lang={part.lang} code={part.body} isFa={isFa} />
        ) : (
          <div key={`t-${idx}`}>{renderTextBlocks(part.body, `t-${idx}`)}</div>
        ),
      )}
    </div>
  );
}

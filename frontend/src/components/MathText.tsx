'use client';

import React from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

function renderLatexSegment(expr: string, displayMode: boolean, key: string) {
  try {
    const html = katex.renderToString(expr, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
    return displayMode ? (
      <div
        key={key}
        className="my-2 overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    ) : (
      <span key={key} dangerouslySetInnerHTML={{ __html: html }} />
    );
  } catch {
    return (
      <code key={key} className="rounded bg-black/20 px-1 text-xs">
        {expr}
      </code>
    );
  }
}

function renderInlineFormatting(line: string, lineKey: string): React.ReactNode[] {
  // Split display math $$...$$ and inline math $...$
  const mathRegex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
  const parts = line.split(mathRegex);
  const out: React.ReactNode[] = [];

  parts.forEach((part, idx) => {
    const key = `${lineKey}-${idx}`;
    if (part.startsWith('$$') && part.endsWith('$$')) {
      out.push(renderLatexSegment(part.slice(2, -2).trim(), true, key));
      return;
    }
    if (part.startsWith('$') && part.endsWith('$')) {
      out.push(renderLatexSegment(part.slice(1, -1).trim(), false, key));
      return;
    }

    // Handle **bold** and `code`
    const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
    const subParts = part.split(tokenRegex);
    subParts.forEach((sub, sIdx) => {
      const sKey = `${key}-${sIdx}`;
      if (sub.startsWith('**') && sub.endsWith('**')) {
        out.push(
          <strong key={sKey} className="font-semibold">
            {sub.slice(2, -2)}
          </strong>
        );
      } else if (sub.startsWith('`') && sub.endsWith('`')) {
        out.push(
          <code key={sKey} className="rounded bg-slate-500/20 px-1.5 py-0.5 font-mono text-xs">
            {sub.slice(1, -1)}
          </code>
        );
      } else if (sub) {
        out.push(<React.Fragment key={sKey}>{sub}</React.Fragment>);
      }
    });
  });

  return out;
}

export function MathText({ text, className = '' }: MathTextProps) {
  const lines = String(text || '').split('\n');

  return (
    <div className={`space-y-1.5 leading-relaxed ${className}`}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        const key = `line-${idx}`;
        if (!line.trim()) {
          return <div key={key} className="h-1" />;
        }
        if (line === '---') {
          return <hr key={key} className="my-2 border-slate-500/30" />;
        }
        if (line.startsWith('#### ')) {
          return (
            <h4 key={key} className="pt-1 text-sm font-semibold text-indigo-400">
              {renderInlineFormatting(line.slice(5), key)}
            </h4>
          );
        }
        if (line.startsWith('### ')) {
          return (
            <h3 key={key} className="pt-1 text-base font-bold text-indigo-300">
              {renderInlineFormatting(line.slice(4), key)}
            </h3>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={key}
              className="border-l-2 border-indigo-400/70 pl-3 italic opacity-90"
            >
              {renderInlineFormatting(line.slice(2), key)}
            </blockquote>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={key} className="flex gap-2 pl-2">
              <span className="text-indigo-400">•</span>
              <span>{renderInlineFormatting(line.slice(2), key)}</span>
            </div>
          );
        }
        return <p key={key}>{renderInlineFormatting(line, key)}</p>;
      })}
    </div>
  );
}

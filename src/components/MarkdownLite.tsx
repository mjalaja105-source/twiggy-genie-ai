import React from 'react';

// Safe React-only markdown formatter (no dangerouslySetInnerHTML)
export function MarkdownLite({ content }: { content: string }) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const renderInline = (text: string, keyPrefix: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-[#111827]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={`${keyPrefix}-${idx}`}
            className="font-mono text-[12px] px-1.5 py-0.5 rounded bg-slate-100 text-[#4F46E5]"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
    });
  };

  const flushList = (key: string) => {
    if (listItems.length === 0) return;
    elements.push(
      <ul key={key} className="my-2 space-y-1.5 pl-4 list-disc marker:text-[#6366F1]">
        {listItems.map((item, i) => (
          <li key={`${key}-${i}`} className="text-sm leading-relaxed text-slate-700">
            {renderInline(item, `${key}-${i}`)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (/^[-*]\s+/.test(trimmed)) {
      listItems.push(trimmed.replace(/^[-*]\s+/, ''));
      return;
    }
    flushList(`ul-${idx}`);
    if (!trimmed) {
      elements.push(<div key={`sp-${idx}`} className="h-1.5" />);
      return;
    }
    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={`h4-${idx}`} className="text-sm font-bold text-[#111827] mt-2 mb-1">
          {renderInline(trimmed.slice(4), `h4-${idx}`)}
        </h4>
      );
      return;
    }
    if (trimmed.startsWith('## ')) {
      elements.push(
        <h3 key={`h3-${idx}`} className="text-[15px] font-bold text-[#111827] mt-2 mb-1">
          {renderInline(trimmed.slice(3), `h3-${idx}`)}
        </h3>
      );
      return;
    }
    elements.push(
      <p key={`p-${idx}`} className="text-sm leading-relaxed text-slate-700">
        {renderInline(trimmed, `p-${idx}`)}
      </p>
    );
  });

  flushList('ul-end');

  return <div className="space-y-1">{elements}</div>;
}

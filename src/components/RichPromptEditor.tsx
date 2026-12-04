import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Code,
  Italic,
  Link2,
  Strikethrough,
  Underline,
  Unlink,
} from 'lucide-react';

function isSafeHref(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Safely parses inline rich syntax without dangerouslySetInnerHTML:
 * - `inline code`
 * - [link text](https://...)
 * - **bold**
 * - *italic*
 * - <u>underline</u>
 * - ~~strikethrough~~
 */
export function renderInlineRichNodes(
  text: string,
  keyPrefix = 'rich'
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(`[^`\n]+`)|(\[[^\]]+\]\([^)]+\))|(\*\*[^*\n]+\*\*)|(<u>[\s\S]*?<\/u>)|(~~[^~\n]+~~)|(\*[^*\n]+\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (match[1]) {
      const codeContent = token.slice(1, -1);
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 mx-0.5 rounded-[5px] bg-[#F1F5F9] border border-[#E2E8F0] font-mono text-[0.9em] text-[#0F172A]"
        >
          {codeContent}
        </code>
      );
    } else if (match[2]) {
      const splitIdx = token.indexOf('](');
      const label = token.slice(1, splitIdx);
      const href = token.slice(splitIdx + 2, -1).trim();
      if (isSafeHref(href)) {
        nodes.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#007AFF] hover:underline underline-offset-2 font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {renderInlineRichNodes(label, `${key}-lnk`)}
          </a>
        );
      } else {
        nodes.push(
          <span key={key} className="text-[#007AFF] font-medium">
            {label}
          </span>
        );
      }
    } else if (match[3]) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#1D1D1F]">
          {renderInlineRichNodes(token.slice(2, -2), `${key}-b`)}
        </strong>
      );
    } else if (match[4]) {
      nodes.push(
        <span
          key={key}
          className="underline decoration-[#4F46E5]/70 underline-offset-[3px]"
        >
          {renderInlineRichNodes(token.slice(3, -4), `${key}-u`)}
        </span>
      );
    } else if (match[5]) {
      nodes.push(
        <del key={key} className="line-through text-[#8E8E93]">
          {renderInlineRichNodes(token.slice(2, -2), `${key}-s`)}
        </del>
      );
    } else if (match[6]) {
      nodes.push(
        <em key={key} className="italic text-[#3A3A3C]">
          {renderInlineRichNodes(token.slice(1, -1), `${key}-i`)}
        </em>
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

interface RichPromptViewerProps {
  content: string;
  emptyText?: string;
  className?: string;
}

export const RichPromptViewer: React.FC<RichPromptViewerProps> = ({
  content,
  emptyText = '暂无指令内容',
  className = '',
}) => {
  const trimmed = content.trim();
  if (!trimmed) {
    return (
      <div className={`text-[12.5px] text-[#8E8E93] py-4 ${className}`}>
        {emptyText}
      </div>
    );
  }

  const lines = content.split('\n');

  return (
    <div className={`space-y-1.5 text-[12.5px] text-[#2C2C2E] leading-relaxed ${className}`}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }

        if (line.startsWith('### ')) {
          return (
            <h5 key={idx} className="text-[12.5px] font-semibold text-[#1D1D1F] pt-1.5">
              {renderInlineRichNodes(line.slice(4), `h3-${idx}`)}
            </h5>
          );
        }

        if (line.startsWith('## ')) {
          return (
            <h4
              key={idx}
              className="text-[13px] font-bold text-[#1D1D1F] pt-2 pb-0.5 border-b border-[#F2F2F7]"
            >
              {renderInlineRichNodes(line.slice(3), `h2-${idx}`)}
            </h4>
          );
        }

        if (line.startsWith('# ')) {
          return (
            <h3 key={idx} className="text-[13.5px] font-bold text-[#1D1D1F] pt-1">
              {renderInlineRichNodes(line.slice(2), `h1-${idx}`)}
            </h3>
          );
        }

        if (/^[-*]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-[#8E8E93] shrink-0" />
              <div className="min-w-0 flex-1">
                {renderInlineRichNodes(line.replace(/^[-*]\s+/, ''), `ul-${idx}`)}
              </div>
            </div>
          );
        }

        const numMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="font-mono text-[11.5px] font-semibold text-[#6E6E73] tabular-nums shrink-0 mt-[1px]">
                {numMatch[1]}
              </span>
              <div className="min-w-0 flex-1">
                {renderInlineRichNodes(numMatch[2], `ol-${idx}`)}
              </div>
            </div>
          );
        }

        return (
          <p key={idx} className="min-w-0 break-words">
            {renderInlineRichNodes(line, `p-${idx}`)}
          </p>
        );
      })}
    </div>
  );
};

/* ---------- WYSIWYG DOM <-> Markdown Helpers ---------- */

const CODE_CLASS =
  'px-1.5 py-0.5 mx-0.5 rounded-[5px] bg-[#F1F5F9] border border-[#E2E8F0] font-mono text-[0.9em] text-[#0F172A]';
const LINK_CLASS =
  'text-[#007AFF] underline decoration-[#007AFF]/60 underline-offset-2 font-medium cursor-text';

function appendInlineMarkdownNodes(
  doc: Document,
  parent: Node,
  text: string
): void {
  const tokenRegex =
    /(`[^`\n]+`)|(\[[^\]]+\]\([^)]+\))|(\*\*[^*\n]+\*\*)|(<u>[\s\S]*?<\/u>)|(~~[^~\n]+~~)|(\*[^*\n]+\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(doc.createTextNode(text.slice(lastIndex, match.index)));
    }

    const token = match[0];

    if (match[1]) {
      const codeEl = doc.createElement('code');
      codeEl.className = CODE_CLASS;
      codeEl.textContent = token.slice(1, -1);
      parent.appendChild(codeEl);
    } else if (match[2]) {
      const splitIdx = token.indexOf('](');
      const label = token.slice(1, splitIdx);
      const href = token.slice(splitIdx + 2, -1).trim();
      if (isSafeHref(href)) {
        const aEl = doc.createElement('a');
        aEl.setAttribute('href', href);
        aEl.setAttribute('target', '_blank');
        aEl.setAttribute('rel', 'noopener noreferrer');
        aEl.className = LINK_CLASS;
        appendInlineMarkdownNodes(doc, aEl, label);
        parent.appendChild(aEl);
      } else {
        parent.appendChild(doc.createTextNode(label));
      }
    } else if (match[3]) {
      const strongEl = doc.createElement('strong');
      strongEl.className = 'font-semibold text-[#1D1D1F]';
      appendInlineMarkdownNodes(doc, strongEl, token.slice(2, -2));
      parent.appendChild(strongEl);
    } else if (match[4]) {
      const uEl = doc.createElement('u');
      uEl.className = 'underline decoration-[#4F46E5]/75 underline-offset-[3px]';
      appendInlineMarkdownNodes(doc, uEl, token.slice(3, -4));
      parent.appendChild(uEl);
    } else if (match[5]) {
      const delEl = doc.createElement('del');
      delEl.className = 'line-through text-[#8E8E93]';
      appendInlineMarkdownNodes(doc, delEl, token.slice(2, -2));
      parent.appendChild(delEl);
    } else if (match[6]) {
      const emEl = doc.createElement('em');
      emEl.className = 'italic text-[#3A3A3C]';
      appendInlineMarkdownNodes(doc, emEl, token.slice(1, -1));
      parent.appendChild(emEl);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parent.appendChild(doc.createTextNode(text.slice(lastIndex)));
  }
}

function markdownToFragment(doc: Document, markdown: string): DocumentFragment {
  const frag = doc.createDocumentFragment();
  if (!markdown) return frag;

  const lines = markdown.split('\n');
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (/^[-*]\s+/.test(trimmed)) {
      const ul = doc.createElement('ul');
      ul.className = 'list-disc pl-5 my-0.5 space-y-0.5';
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        const li = doc.createElement('li');
        appendInlineMarkdownNodes(doc, li, lines[i].trim().replace(/^[-*]\s+/, ''));
        ul.appendChild(li);
        i += 1;
      }
      frag.appendChild(ul);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const ol = doc.createElement('ol');
      ol.className = 'list-decimal pl-5 my-0.5 space-y-0.5';
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const li = doc.createElement('li');
        appendInlineMarkdownNodes(doc, li, lines[i].trim().replace(/^\d+\.\s+/, ''));
        ol.appendChild(li);
        i += 1;
      }
      frag.appendChild(ol);
      continue;
    }

    if (trimmed.startsWith('### ')) {
      const h5 = doc.createElement('h5');
      h5.className = 'text-[13px] font-semibold text-[#1D1D1F] mt-1';
      appendInlineMarkdownNodes(doc, h5, trimmed.slice(4));
      frag.appendChild(h5);
      i += 1;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      const h4 = doc.createElement('h4');
      h4.className = 'text-[13.5px] font-bold text-[#1D1D1F] mt-1.5 pb-0.5';
      appendInlineMarkdownNodes(doc, h4, trimmed.slice(3));
      frag.appendChild(h4);
      i += 1;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      const h3 = doc.createElement('h3');
      h3.className = 'text-[14px] font-bold text-[#1D1D1F] mt-1';
      appendInlineMarkdownNodes(doc, h3, trimmed.slice(2));
      frag.appendChild(h3);
      i += 1;
      continue;
    }

    const p = doc.createElement('p');
    p.className = 'min-h-[1.45em]';
    if (!rawLine) {
      p.appendChild(doc.createElement('br'));
    } else {
      appendInlineMarkdownNodes(doc, p, rawLine);
    }
    frag.appendChild(p);
    i += 1;
  }

  return frag;
}

/**
 * Sanitizes rich HTML pasted from Feishu / Notion / Google Docs / Web
 * into clean, safe semantic DOM nodes matching the editor theme.
 */
function sanitizePastedHtmlToFragment(
  targetDoc: Document,
  html: string
): DocumentFragment {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const frag = targetDoc.createDocumentFragment();

  const convertNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? '';
      return text ? targetDoc.createTextNode(text) : null;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (['SCRIPT', 'STYLE', 'META', 'LINK', 'IFRAME', 'NOSCRIPT'].includes(tag)) {
      return null;
    }

    if (tag === 'BR') {
      return targetDoc.createElement('br');
    }

    const childFrag = targetDoc.createDocumentFragment();
    el.childNodes.forEach((child) => {
      const converted = convertNode(child);
      if (converted) childFrag.appendChild(converted);
    });

    if (tag === 'STRONG' || tag === 'B') {
      const out = targetDoc.createElement('strong');
      out.className = 'font-semibold text-[#1D1D1F]';
      out.appendChild(childFrag);
      return out;
    }
    if (tag === 'EM' || tag === 'I') {
      const out = targetDoc.createElement('em');
      out.className = 'italic text-[#3A3A3C]';
      out.appendChild(childFrag);
      return out;
    }
    if (tag === 'U') {
      const out = targetDoc.createElement('u');
      out.className = 'underline decoration-[#4F46E5]/75 underline-offset-[3px]';
      out.appendChild(childFrag);
      return out;
    }
    if (tag === 'DEL' || tag === 'S' || tag === 'STRIKE') {
      const out = targetDoc.createElement('del');
      out.className = 'line-through text-[#8E8E93]';
      out.appendChild(childFrag);
      return out;
    }
    if (tag === 'CODE') {
      const out = targetDoc.createElement('code');
      out.className = CODE_CLASS;
      out.textContent = el.textContent ?? '';
      return out;
    }
    if (tag === 'A') {
      const href = el.getAttribute('href') ?? '';
      if (isSafeHref(href)) {
        const out = targetDoc.createElement('a');
        out.setAttribute('href', href.trim());
        out.setAttribute('target', '_blank');
        out.setAttribute('rel', 'noopener noreferrer');
        out.className = LINK_CLASS;
        out.appendChild(childFrag);
        return out;
      }
      return childFrag;
    }
    if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      const out = targetDoc.createElement(tag === 'H1' ? 'h3' : tag === 'H2' ? 'h4' : 'h5');
      out.className =
        tag === 'H1'
          ? 'text-[14px] font-bold text-[#1D1D1F] mt-1'
          : tag === 'H2'
          ? 'text-[13.5px] font-bold text-[#1D1D1F] mt-1.5 pb-0.5'
          : 'text-[13px] font-semibold text-[#1D1D1F] mt-1';
      out.appendChild(childFrag);
      return out;
    }
    if (tag === 'UL') {
      const out = targetDoc.createElement('ul');
      out.className = 'list-disc pl-5 my-0.5 space-y-0.5';
      out.appendChild(childFrag);
      return out;
    }
    if (tag === 'OL') {
      const out = targetDoc.createElement('ol');
      out.className = 'list-decimal pl-5 my-0.5 space-y-0.5';
      out.appendChild(childFrag);
      return out;
    }
    if (tag === 'LI') {
      const out = targetDoc.createElement('li');
      out.appendChild(childFrag);
      return out;
    }
    if (tag === 'P' || tag === 'DIV' || tag === 'BLOCKQUOTE') {
      const out = targetDoc.createElement('p');
      out.className = 'min-h-[1.45em]';
      out.appendChild(childFrag);
      return out;
    }

    // Handle inline styled spans (common in Google Docs / Feishu / Word)
    if (tag === 'SPAN') {
      const style = el.style;
      let wrapped: Node = childFrag;
      const weight = style.fontWeight;
      const isBold = weight === 'bold' || (Number(weight) >= 600 && !Number.isNaN(Number(weight)));
      const isItalic = style.fontStyle === 'italic';
      const decor = `${style.textDecoration || ''} ${style.textDecorationLine || ''}`;
      const isUnderline = decor.includes('underline');
      const isStrike = decor.includes('line-through');

      if (isBold) {
        const s = targetDoc.createElement('strong');
        s.className = 'font-semibold text-[#1D1D1F]';
        s.appendChild(wrapped);
        wrapped = s;
      }
      if (isItalic) {
        const em = targetDoc.createElement('em');
        em.className = 'italic text-[#3A3A3C]';
        em.appendChild(wrapped);
        wrapped = em;
      }
      if (isUnderline) {
        const u = targetDoc.createElement('u');
        u.className = 'underline decoration-[#4F46E5]/75 underline-offset-[3px]';
        u.appendChild(wrapped);
        wrapped = u;
      }
      if (isStrike) {
        const del = targetDoc.createElement('del');
        del.className = 'line-through text-[#8E8E93]';
        del.appendChild(wrapped);
        wrapped = del;
      }
      return wrapped;
    }

    return childFrag;
  };

  parsed.body.childNodes.forEach((child) => {
    const converted = convertNode(child);
    if (converted) frag.appendChild(converted);
  });

  return frag;
}

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag === 'BR') return '';

  const inner = Array.from(el.childNodes).map(serializeInline).join('');

  if (tag === 'STRONG' || tag === 'B') {
    return inner ? `**${inner}**` : '';
  }
  if (tag === 'EM' || tag === 'I') {
    return inner ? `*${inner}*` : '';
  }
  if (tag === 'U') {
    return inner ? `<u>${inner}</u>` : '';
  }
  if (tag === 'DEL' || tag === 'S' || tag === 'STRIKE') {
    return inner ? `~~${inner}~~` : '';
  }
  if (tag === 'CODE') {
    const clean = inner.replace(/`/g, '');
    return clean ? `\`${clean}\`` : '';
  }
  if (tag === 'A') {
    const href = (el.getAttribute('href') ?? '').trim();
    if (inner && isSafeHref(href)) {
      return `[${inner}](${href})`;
    }
    return inner;
  }
  if (tag === 'SPAN') {
    const style = el.style;
    const weight = style.fontWeight;
    const isBold = weight === 'bold' || (Number(weight) >= 600 && !Number.isNaN(Number(weight)));
    const isItalic = style.fontStyle === 'italic';
    const decor = `${style.textDecoration || ''} ${style.textDecorationLine || ''}`;
    let res = inner;
    if (res && decor.includes('line-through')) res = `~~${res}~~`;
    if (res && decor.includes('underline')) res = `<u>${res}</u>`;
    if (res && isItalic) res = `*${res}*`;
    if (res && isBold) res = `**${res}**`;
    return res;
  }

  return inner;
}

function domToMarkdown(root: HTMLElement): string {
  const lines: string[] = [];

  const processBlock = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent ?? '').replace(/\u00a0/g, ' ');
      if (txt.trim()) lines.push(txt);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      lines.push(`# ${Array.from(el.childNodes).map(serializeInline).join('').trim()}`);
      return;
    }
    if (tag === 'H4') {
      lines.push(`## ${Array.from(el.childNodes).map(serializeInline).join('').trim()}`);
      return;
    }
    if (tag === 'H5' || tag === 'H6') {
      lines.push(`### ${Array.from(el.childNodes).map(serializeInline).join('').trim()}`);
      return;
    }
    if (tag === 'UL') {
      Array.from(el.children).forEach((li) => {
        if (li.tagName.toUpperCase() === 'LI') {
          lines.push(`- ${Array.from(li.childNodes).map(serializeInline).join('')}`);
        }
      });
      return;
    }
    if (tag === 'OL') {
      let n = 1;
      Array.from(el.children).forEach((li) => {
        if (li.tagName.toUpperCase() === 'LI') {
          lines.push(`${n}. ${Array.from(li.childNodes).map(serializeInline).join('')}`);
          n += 1;
        }
      });
      return;
    }
    if (tag === 'LI') {
      lines.push(`- ${Array.from(el.childNodes).map(serializeInline).join('')}`);
      return;
    }
    if (tag === 'P' || tag === 'DIV' || tag === 'BLOCKQUOTE') {
      // Handle nested block elements created by browser Enter/Paste
      const hasBlockChildren = Array.from(el.children).some((c) =>
        ['P', 'DIV', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(
          c.tagName.toUpperCase()
        )
      );
      if (hasBlockChildren) {
        Array.from(el.childNodes).forEach(processBlock);
      } else {
        const lineText = Array.from(el.childNodes).map(serializeInline).join('');
        lines.push(lineText);
      }
      return;
    }

    const inlineFallback = serializeInline(el);
    if (inlineFallback) lines.push(inlineFallback);
  };

  Array.from(root.childNodes).forEach(processBlock);

  // If browser left a single empty <p><br></p> after clearing all text
  const joined = lines.join('\n');
  return joined.replace(/^\n+|\n+$/g, '').trim() === '' ? '' : joined;
}

function findAncestorTag(node: Node | null, root: HTMLElement, tags: string[]): HTMLElement | null {
  let curr: Node | null = node;
  while (curr && curr !== root) {
    if (curr.nodeType === Node.ELEMENT_NODE) {
      const el = curr as HTMLElement;
      if (tags.includes(el.tagName.toUpperCase())) {
        return el;
      }
    }
    curr = curr.parentNode;
  }
  return null;
}

function unwrapElement(el: HTMLElement): void {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  parent.removeChild(el);
}

/* ---------- Component ---------- */

interface RichPromptEditorProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
  accent?: 'blue' | 'indigo';
  compact?: boolean;
  className?: string;
  textareaClassName?: string;
}

interface BubblePosition {
  left: number;
  top: number;
  placeBelow: boolean;
}

interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  code: boolean;
  link: boolean;
}

export const RichPromptEditor: React.FC<RichPromptEditorProps> = ({
  id,
  value,
  onChange,
  placeholder,
  rows = 6,
  accent = 'blue',
  compact = false,
  className = '',
  textareaClassName = '',
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastSyncedMarkdownRef = useRef<string | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const [bubblePos, setBubblePos] = useState<BubblePosition | null>(null);
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>({
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    code: false,
    link: false,
  });
  const [linkInputOpen, setLinkInputOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');

  const accentRing =
    accent === 'indigo'
      ? 'focus-within:border-[#4F46E5] focus-within:ring-2 focus-within:ring-[#4F46E5]/15'
      : 'focus-within:border-[#007AFF] focus-within:ring-2 focus-within:ring-[#007AFF]/20';
  const accentBtnActive =
    accent === 'indigo'
      ? 'bg-[#EEF2FF] text-[#4F46E5]'
      : 'bg-[#EFF6FF] text-[#007AFF]';
  const accentPrimaryBg =
    accent === 'indigo'
      ? 'bg-[#4F46E5] hover:bg-[#4338CA]'
      : 'bg-[#007AFF] hover:bg-[#0066D6]';

  // Sync external `value` changes (initial mount, template clear, snippet insert, rollback)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (lastSyncedMarkdownRef.current === value) return;

    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
    if (value) {
      el.appendChild(markdownToFragment(el.ownerDocument, value));
    }
    lastSyncedMarkdownRef.current = value;
  }, [value]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const md = domToMarkdown(el);
    lastSyncedMarkdownRef.current = md;
    onChange(md);
  }, [onChange]);

  const updateSelectionBubble = useCallback(() => {
    const el = editorRef.current;
    const wrapper = wrapperRef.current;
    if (!el || !wrapper) return;

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      if (!linkInputOpen) setBubblePos(null);
      return;
    }

    const range = sel.getRangeAt(0);
    if (
      !el.contains(range.commonAncestorContainer) ||
      range.toString().trim().length === 0
    ) {
      if (!linkInputOpen) setBubblePos(null);
      return;
    }

    const rect = range.getBoundingClientRect();
    const wrapRect = wrapper.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const bubbleWidth = linkInputOpen ? 290 : 254;
    const rawCenter = rect.left - wrapRect.left + rect.width / 2;
    const clampedLeft = Math.max(
      bubbleWidth / 2 + 4,
      Math.min(wrapRect.width - bubbleWidth / 2 - 4, rawCenter)
    );

    const relTop = rect.top - wrapRect.top;
    const placeBelow = relTop < 48;
    const top = placeBelow
      ? rect.bottom - wrapRect.top + 8
      : relTop - 42;

    savedRangeRef.current = range.cloneRange();
    setBubblePos({ left: clampedLeft, top, placeBelow });

    const anchor = range.commonAncestorContainer;
    setActiveFormats({
      bold:
        Boolean(findAncestorTag(anchor, el, ['STRONG', 'B'])) ||
        document.queryCommandState('bold'),
      italic:
        Boolean(findAncestorTag(anchor, el, ['EM', 'I'])) ||
        document.queryCommandState('italic'),
      underline:
        Boolean(findAncestorTag(anchor, el, ['U'])) ||
        document.queryCommandState('underline'),
      strike:
        Boolean(findAncestorTag(anchor, el, ['DEL', 'S', 'STRIKE'])) ||
        document.queryCommandState('strikeThrough'),
      code: Boolean(findAncestorTag(anchor, el, ['CODE'])),
      link: Boolean(findAncestorTag(anchor, el, ['A'])),
    });
  }, [linkInputOpen]);

  useEffect(() => {
    const onSelectionChange = () => {
      if (linkInputOpen) return;
      updateSelectionBubble();
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [updateSelectionBubble, linkInputOpen]);

  const restoreSavedRange = () => {
    const sel = window.getSelection();
    if (!sel || !savedRangeRef.current) return null;
    sel.removeAllRanges();
    sel.addRange(savedRangeRef.current);
    return savedRangeRef.current;
  };

  const applyExecCommand = (
    command: 'bold' | 'italic' | 'underline' | 'strikeThrough'
  ) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    restoreSavedRange();
    document.execCommand(command, false);
    emitChange();
    window.requestAnimationFrame(updateSelectionBubble);
  };

  const toggleInlineCode = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const range = restoreSavedRange() ?? window.getSelection()?.getRangeAt(0);
    if (!range) return;

    const existingCode = findAncestorTag(range.commonAncestorContainer, el, ['CODE']);
    if (existingCode) {
      const textContent = existingCode.textContent ?? '';
      const textNode = el.ownerDocument.createTextNode(textContent);
      existingCode.parentNode?.replaceChild(textNode, existingCode);
      const nextRange = el.ownerDocument.createRange();
      nextRange.selectNodeContents(textNode);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    } else if (!range.collapsed) {
      const selectedText = range.toString();
      const codeEl = el.ownerDocument.createElement('code');
      codeEl.className = CODE_CLASS;
      codeEl.textContent = selectedText;
      range.deleteContents();
      range.insertNode(codeEl);

      const nextRange = el.ownerDocument.createRange();
      nextRange.selectNodeContents(codeEl);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    }

    emitChange();
    window.requestAnimationFrame(updateSelectionBubble);
  };

  const handleOpenLinkInput = () => {
    const el = editorRef.current;
    if (!el) return;
    const range = savedRangeRef.current;
    const existingLink = range
      ? findAncestorTag(range.commonAncestorContainer, el, ['A'])
      : null;
    setLinkUrl(existingLink?.getAttribute('href') || 'https://');
    setLinkInputOpen(true);
  };

  const handleConfirmLink = () => {
    const el = editorRef.current;
    if (!el) return;
    const cleanUrl = linkUrl.trim();
    if (!cleanUrl || !isSafeHref(cleanUrl)) {
      setLinkInputOpen(false);
      return;
    }

    el.focus();
    const range = restoreSavedRange();
    if (!range) {
      setLinkInputOpen(false);
      return;
    }

    const existingLink = findAncestorTag(range.commonAncestorContainer, el, ['A']);
    if (existingLink) {
      existingLink.setAttribute('href', cleanUrl);
    } else if (!range.collapsed) {
      const frag = range.extractContents();
      const aEl = el.ownerDocument.createElement('a');
      aEl.setAttribute('href', cleanUrl);
      aEl.setAttribute('target', '_blank');
      aEl.setAttribute('rel', 'noopener noreferrer');
      aEl.className = LINK_CLASS;
      aEl.appendChild(frag);
      range.insertNode(aEl);

      const nextRange = el.ownerDocument.createRange();
      nextRange.selectNodeContents(aEl);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    }

    setLinkInputOpen(false);
    emitChange();
    window.requestAnimationFrame(updateSelectionBubble);
  };

  const handleRemoveLink = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const range = restoreSavedRange() ?? window.getSelection()?.getRangeAt(0);
    if (!range) return;

    const ancestorLink = findAncestorTag(range.commonAncestorContainer, el, ['A']);
    if (ancestorLink) {
      unwrapElement(ancestorLink);
    } else {
      const links = Array.from(el.querySelectorAll('a'));
      links.forEach((aEl) => {
        if (range.intersectsNode(aEl)) {
          unwrapElement(aEl);
        }
      });
    }

    setLinkInputOpen(false);
    emitChange();
    window.requestAnimationFrame(updateSelectionBubble);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const el = editorRef.current;
    if (!el) return;
    e.preventDefault();

    const html = e.clipboardData.getData('text/html');
    const plain = e.clipboardData.getData('text/plain');

    const hasSemanticHtml =
      Boolean(html) &&
      /<(strong|b|em|i|u|del|s|strike|code|a|h[1-6]|ul|ol|li)\b|font-weight\s*:|text-decoration|font-style\s*:/i.test(
        html
      );

    let fragment: DocumentFragment;
    if (hasSemanticHtml) {
      fragment = sanitizePastedHtmlToFragment(el.ownerDocument, html);
    } else {
      fragment = markdownToFragment(el.ownerDocument, plain);
    }

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      el.appendChild(fragment);
    } else {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const marker = el.ownerDocument.createTextNode('');
      fragment.appendChild(marker);
      range.insertNode(fragment);

      const afterRange = el.ownerDocument.createRange();
      afterRange.setStartAfter(marker);
      afterRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(afterRange);
      marker.parentNode?.removeChild(marker);
    }

    emitChange();
    window.requestAnimationFrame(updateSelectionBubble);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey) {
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        applyExecCommand('bold');
      } else if (key === 'i') {
        e.preventDefault();
        applyExecCommand('italic');
      } else if (key === 'u') {
        e.preventDefault();
        applyExecCommand('underline');
      } else if (key === 'e') {
        e.preventDefault();
        toggleInlineCode();
      }
    }
  };

  const minHeightPx = Math.max(88, rows * 22);
  const isEmpty = !value.trim();

  return (
    <div ref={wrapperRef} className={`relative flex flex-col ${className}`}>
      {/* Floating Bubble Toolbar — Appears ONLY when text is selected */}
      {bubblePos && (
        <div
          style={{
            left: `${bubblePos.left}px`,
            top: `${bubblePos.top}px`,
            transform: 'translateX(-50%)',
          }}
          className="absolute z-30 rounded-[10px] border border-[#E5E7EB] bg-white/98 backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.14)] px-1.5 py-1 flex flex-col gap-1.5"
        >
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              title="加粗 (⌘B)"
              aria-label="加粗"
              onMouseDown={(e) => {
                e.preventDefault();
                applyExecCommand('bold');
              }}
              className={`h-7 w-7 rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                activeFormats.bold
                  ? accentBtnActive
                  : 'text-[#3A3A3C] hover:bg-[#F3F4F6]'
              }`}
            >
              <Bold size={13.5} strokeWidth={2.3} />
            </button>

            <button
              type="button"
              title="斜体 (⌘I)"
              aria-label="斜体"
              onMouseDown={(e) => {
                e.preventDefault();
                applyExecCommand('italic');
              }}
              className={`h-7 w-7 rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                activeFormats.italic
                  ? accentBtnActive
                  : 'text-[#3A3A3C] hover:bg-[#F3F4F6]'
              }`}
            >
              <Italic size={13.5} strokeWidth={2.2} />
            </button>

            <button
              type="button"
              title="下划线 (⌘U)"
              aria-label="下划线"
              onMouseDown={(e) => {
                e.preventDefault();
                applyExecCommand('underline');
              }}
              className={`h-7 w-7 rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                activeFormats.underline
                  ? accentBtnActive
                  : 'text-[#3A3A3C] hover:bg-[#F3F4F6]'
              }`}
            >
              <Underline size={13.5} strokeWidth={2.2} />
            </button>

            <button
              type="button"
              title="删除线"
              aria-label="删除线"
              onMouseDown={(e) => {
                e.preventDefault();
                applyExecCommand('strikeThrough');
              }}
              className={`h-7 w-7 rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                activeFormats.strike
                  ? accentBtnActive
                  : 'text-[#3A3A3C] hover:bg-[#F3F4F6]'
              }`}
            >
              <Strikethrough size={13.5} strokeWidth={2.1} />
            </button>

            <span className="w-px h-4 bg-[#E5E7EB] mx-0.5" aria-hidden="true" />

            <button
              type="button"
              title="设置链接"
              aria-label="设置链接"
              onMouseDown={(e) => {
                e.preventDefault();
                handleOpenLinkInput();
              }}
              className={`h-7 w-7 rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                activeFormats.link || linkInputOpen
                  ? accentBtnActive
                  : 'text-[#3A3A3C] hover:bg-[#F3F4F6]'
              }`}
            >
              <Link2 size={13.5} strokeWidth={2.1} />
            </button>

            <button
              type="button"
              title="删除链接"
              aria-label="删除链接"
              onMouseDown={(e) => {
                e.preventDefault();
                handleRemoveLink();
              }}
              className="h-7 w-7 rounded-[6px] text-[#3A3A3C] hover:bg-[#FEF2F2] hover:text-[#DC2626] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Unlink size={13.5} strokeWidth={2.1} />
            </button>

            <button
              type="button"
              title="行内代码 (⌘E)"
              aria-label="行内代码"
              onMouseDown={(e) => {
                e.preventDefault();
                toggleInlineCode();
              }}
              className={`h-7 w-7 rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                activeFormats.code
                  ? accentBtnActive
                  : 'text-[#3A3A3C] hover:bg-[#F3F4F6]'
              }`}
            >
              <Code size={13.5} strokeWidth={2.1} />
            </button>
          </div>

          {linkInputOpen && (
            <div className="flex items-center gap-1.5 pt-1 border-t border-[#F2F2F7]">
              <input
                type="url"
                autoFocus
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleConfirmLink();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setLinkInputOpen(false);
                  }
                }}
                placeholder="https://..."
                className="flex-1 min-w-[170px] h-6.5 px-2 rounded-[6px] border border-[#D1D5DB] font-mono text-[11px] text-[#1D1D1F] focus:outline-none focus:border-[#007AFF]"
              />
              <button
                type="button"
                onClick={handleConfirmLink}
                className={`h-6.5 px-2 rounded-[6px] ${accentPrimaryBg} text-white text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer shrink-0`}
              >
                <Check size={11} />
                <span>确定</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Clean Single-Surface WYSIWYG Canvas */}
      <div
        className={`relative rounded-[10px] border border-[#E5E7EB] bg-[#FAFAFC] focus-within:bg-white ${accentRing} transition-all flex flex-col flex-1 min-h-0 ${textareaClassName}`}
      >
        {isEmpty && placeholder && (
          <div
            className={`pointer-events-none absolute inset-0 ${
              compact ? 'p-2.5 text-[12px]' : 'p-3.5 text-[13px]'
            } text-[#9CA3AF] leading-relaxed whitespace-pre-wrap overflow-hidden`}
          >
            {placeholder}
          </div>
        )}

        <div
          ref={editorRef}
          id={id}
          role="textbox"
          aria-multiline="true"
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          onMouseUp={updateSelectionBubble}
          onKeyUp={updateSelectionBubble}
          onBlur={() => {
            window.setTimeout(() => {
              if (!linkInputOpen) {
                const activeEl = document.activeElement;
                if (!wrapperRef.current?.contains(activeEl)) {
                  setBubblePos(null);
                }
              }
            }, 120);
          }}
          style={{ minHeight: `${minHeightPx}px` }}
          className={`w-full flex-1 overflow-y-auto outline-none ${
            compact ? 'p-2.5 text-[12.5px]' : 'p-3.5 text-[13px]'
          } text-[#1D1D1F] leading-relaxed break-words space-y-1`}
        />
      </div>
    </div>
  );
};

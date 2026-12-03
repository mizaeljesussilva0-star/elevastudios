import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import css from 'highlight.js/lib/languages/css';
import diff from 'highlight.js/lib/languages/diff';
import go from 'highlight.js/lib/languages/go';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import php from 'highlight.js/lib/languages/php';
import python from 'highlight.js/lib/languages/python';
import rust from 'highlight.js/lib/languages/rust';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import { Check, Code2, Copy, Eye, Play } from 'lucide-react';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);
hljs.registerLanguage('shell', bash);
hljs.registerLanguage('c', c);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('css', css);
hljs.registerLanguage('diff', diff);
hljs.registerLanguage('go', go);
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('js', javascript);
hljs.registerLanguage('jsx', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('markdown', markdown);
hljs.registerLanguage('md', markdown);
hljs.registerLanguage('php', php);
hljs.registerLanguage('python', python);
hljs.registerLanguage('py', python);
hljs.registerLanguage('rust', rust);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('ts', typescript);
hljs.registerLanguage('tsx', typescript);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('htm', xml);
hljs.registerLanguage('svg', xml);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('yml', yaml);
import type { CodeArtifact, TextHighlight } from '../types/study';
import {
  getHighlightColorConfig,
  splitTextByHighlights,
} from '../utils/highlightLogic';

interface MarkdownRendererProps {
  content: string;
  messageId: string;
  highlights?: TextHighlight[];
  onRemoveHighlight?: (highlightId: string) => void;
  onOpenArtifact?: (artifact: CodeArtifact) => void;
}

function decorateChildrenWithHighlights(
  children: React.ReactNode,
  highlights: TextHighlight[] | undefined,
  onRemoveHighlight?: (highlightId: string) => void
): React.ReactNode {
  if (!highlights || highlights.length === 0) return children;

  return React.Children.map(children, (child, childIdx) => {
    if (typeof child === 'string') {
      const segments = splitTextByHighlights(child, highlights);
      if (segments.length === 1 && !segments[0].highlight) {
        return child;
      }
      return segments.map((seg, segIdx) => {
        if (!seg.highlight) {
          return <React.Fragment key={`${childIdx}-${segIdx}`}>{seg.text}</React.Fragment>;
        }
        const cfg = getHighlightColorConfig(seg.highlight.color);
        return (
          <mark
            key={`${childIdx}-${segIdx}-${seg.highlight.id}`}
            data-highlight-id={seg.highlight.id}
            title={
              onRemoveHighlight
                ? `Destaque (${cfg.label} · ${cfg.meaning}) — clique para remover`
                : `Destaque (${cfg.label} · ${cfg.meaning})`
            }
            onClick={(e) => {
              if (!onRemoveHighlight) return;
              const selection = window.getSelection()?.toString() ?? '';
              if (selection.trim().length > 0) return;
              e.stopPropagation();
              onRemoveHighlight(seg.highlight!.id);
            }}
            className={`${cfg.markClass} ${onRemoveHighlight ? 'cursor-pointer transition-opacity hover:opacity-80' : ''}`}
          >
            {seg.text}
          </mark>
        );
      });
    }

    if (React.isValidElement<{ children?: React.ReactNode }>(child)) {
      const tagType = typeof child.type === 'string' ? child.type : '';
      // Avoid touching KaTeX spans or code elements
      if (
        tagType === 'code' ||
        tagType === 'pre' ||
        (typeof (child.props as { className?: string }).className === 'string' &&
          (child.props as { className?: string }).className?.includes('katex'))
      ) {
        return child;
      }
      if (child.props.children !== undefined) {
        return React.cloneElement(child, {
          children: decorateChildrenWithHighlights(
            child.props.children,
            highlights,
            onRemoveHighlight
          ),
        });
      }
    }

    return child;
  });
}

function buildSafeSvgDocument(svgCode: string): string {
  const sanitized = svgCode.replace(/<script[\s\S]*?<\/script>/gi, '');
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body {
    margin: 0;
    padding: 12px;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #ffffff;
    font-family: system-ui, -apple-system, sans-serif;
    overflow: hidden;
  }
  svg {
    max-width: 100%;
    max-height: 100%;
    height: auto;
    display: block;
  }
</style>
</head>
<body>${sanitized}</body>
</html>`;
}

function CodeBlock({
  language,
  code,
  artifactId,
  onOpenArtifact,
}: {
  language: string;
  code: string;
  artifactId: string;
  onOpenArtifact?: (artifact: CodeArtifact) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [svgViewMode, setSvgViewMode] = useState<'preview' | 'code'>('preview');

  const normalizedLang = (language || 'text').toLowerCase();
  const isSvg = normalizedLang === 'svg' || (normalizedLang === 'xml' && code.includes('<svg'));
  const isHtml = normalizedLang === 'html' || normalizedLang === 'htm';
  const isJs = normalizedLang === 'js' || normalizedLang === 'javascript';
  const isPreviewable = isSvg || isHtml || isJs;
  const lineCount = useMemo(() => Math.max(1, code.split('\n').length), [code]);

  const highlightedHtml = useMemo(() => {
    try {
      if (normalizedLang && hljs.getLanguage(normalizedLang)) {
        return hljs.highlight(code, { language: normalizedLang }).value;
      }
      if (normalizedLang === 'text' || normalizedLang === 'texto' || normalizedLang === 'plaintext') {
        return code
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      }
      return hljs.highlightAuto(code).value;
    } catch {
      return code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
  }, [code, normalizedLang]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const artifact: CodeArtifact = {
    id: artifactId,
    language: normalizedLang,
    title: isSvg
      ? 'Diagrama Didático SVG'
      : isHtml
        ? 'Protótipo Interativo HTML'
        : isJs
          ? 'Script JavaScript Ao Vivo'
          : `Código ${normalizedLang.toUpperCase()}`,
    code,
    isPreviewable,
  };

  return (
    <div className="my-3 w-full max-w-full min-w-0 overflow-hidden rounded-[18px] border border-slate-200 bg-slate-950 text-slate-100 dark:border-slate-800">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 text-[11px] text-slate-400">
        <div className="flex min-w-0 items-center gap-1.5 font-mono">
          <span className="truncate font-medium text-slate-200">{normalizedLang}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="tabular-nums shrink-0 text-slate-400">
            {lineCount} {lineCount === 1 ? 'linha' : 'linhas'}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isSvg && (
            <button
              type="button"
              onClick={() => setSvgViewMode((v) => (v === 'preview' ? 'code' : 'preview'))}
              className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              {svgViewMode === 'preview' ? (
                <>
                  <Code2 className="h-3 w-3" />
                  <span>Código</span>
                </>
              ) : (
                <>
                  <Eye className="h-3 w-3" />
                  <span>Diagrama</span>
                </>
              )}
            </button>
          )}
          {isPreviewable && onOpenArtifact && (
            <button
              type="button"
              onClick={() => onOpenArtifact(artifact)}
              className="accent-bg inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {isHtml || isJs ? <Play className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              <span>{isHtml || isJs ? 'Executar' : 'Ampliar'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
            aria-label={`Copiar bloco ${normalizedLang}`}
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>
      </div>

      {isSvg && svgViewMode === 'preview' ? (
        <div className="bg-white p-2.5 dark:bg-slate-100">
          <iframe
            title="Diagrama visual didático"
            sandbox=""
            srcDoc={buildSafeSvgDocument(code)}
            className="h-52 w-full rounded-xl border border-slate-200 bg-white"
          />
        </div>
      ) : (
        <pre className="max-w-full overflow-x-auto p-3 text-xs leading-relaxed">
          <code
            className={`hljs language-${normalizedLang}`}
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        </pre>
      )}
    </div>
  );
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  messageId,
  highlights,
  onRemoveHighlight,
  onOpenArtifact,
}) => {
  let blockIndex = 0;

  return (
    <div className="eleva-prose w-full min-w-0 max-w-full text-slate-800 dark:text-slate-100">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          p({ children }) {
            return (
              <p>
                {decorateChildrenWithHighlights(children, highlights, onRemoveHighlight)}
              </p>
            );
          },
          li({ children }) {
            return (
              <li>
                {decorateChildrenWithHighlights(children, highlights, onRemoveHighlight)}
              </li>
            );
          },
          h1({ children }) {
            return (
              <h1>
                {decorateChildrenWithHighlights(children, highlights, onRemoveHighlight)}
              </h1>
            );
          },
          h2({ children }) {
            return (
              <h2>
                {decorateChildrenWithHighlights(children, highlights, onRemoveHighlight)}
              </h2>
            );
          },
          h3({ children }) {
            return (
              <h3>
                {decorateChildrenWithHighlights(children, highlights, onRemoveHighlight)}
              </h3>
            );
          },
          blockquote({ children }) {
            return (
              <blockquote>
                {decorateChildrenWithHighlights(children, highlights, onRemoveHighlight)}
              </blockquote>
            );
          },
          table({ children }) {
            return (
              <div className="my-3 flex w-full max-w-full justify-center">
                <div className="w-full max-w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/60">
                  <table>{children}</table>
                </div>
              </div>
            );
          },
          th({ children }) {
            return (
              <th>
                {decorateChildrenWithHighlights(children, highlights, onRemoveHighlight)}
              </th>
            );
          },
          td({ children }) {
            return (
              <td>
                {decorateChildrenWithHighlights(children, highlights, onRemoveHighlight)}
              </td>
            );
          },
          a({ href, children }) {
            const safeHref =
              href && /^https?:\/\//i.test(href) ? href : undefined;
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="accent-text break-words font-medium underline decoration-current/35 underline-offset-2 hover:decoration-current"
              >
                {children}
              </a>
            );
          },
          code({ className, children, ...props }) {
            const match = /language-([a-zA-Z0-9_+-]+)/.exec(className || '');
            const raw = String(children ?? '').replace(/\n$/, '');
            const isBlock = Boolean(match) || raw.includes('\n');

            if (!isBlock) {
              return (
                <code
                  className="break-words rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            const idx = blockIndex++;
            return (
              <CodeBlock
                language={match ? match[1] : 'texto'}
                code={raw}
                artifactId={`${messageId}-code-${idx}`}
                onOpenArtifact={onOpenArtifact}
              />
            );
          },
          pre({ children }) {
            return <>{children}</>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

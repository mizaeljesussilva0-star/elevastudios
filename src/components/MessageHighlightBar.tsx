import React, { useState } from 'react';
import { Check, FilePlus2, Highlighter, Trash2, X } from 'lucide-react';
import type { HighlightColorId, TextHighlight } from '../types/study';
import {
  HIGHLIGHT_COLORS,
  getHighlightColorConfig,
} from '../utils/highlightLogic';

interface MessageHighlightBarProps {
  isOpen: boolean;
  activeColor: HighlightColorId;
  selectedText: string;
  highlights: TextHighlight[];
  hideTrigger?: boolean;
  onToggleOpen: () => void;
  onSelectColor: (color: HighlightColorId) => void;
  onApplyHighlight: (color: HighlightColorId) => void;
  onRemoveHighlight: (highlightId: string) => void;
  onClearAllHighlights: () => void;
  onAppendHighlightsToNotes?: () => void;
}

export const MessageHighlightBar: React.FC<MessageHighlightBarProps> = ({
  isOpen,
  activeColor,
  selectedText,
  highlights,
  hideTrigger = false,
  onToggleOpen,
  onSelectColor,
  onApplyHighlight,
  onRemoveHighlight,
  onClearAllHighlights,
  onAppendHighlightsToNotes,
}) => {
  const [savedToNotes, setSavedToNotes] = useState(false);
  const hasSelection = selectedText.trim().length >= 2;
  const showBar = isOpen || hasSelection;
  const activeConfig = getHighlightColorConfig(activeColor);

  const handleSaveToNotes = () => {
    if (!onAppendHighlightsToNotes) return;
    onAppendHighlightsToNotes();
    setSavedToNotes(true);
    setTimeout(() => setSavedToNotes(false), 1800);
  };

  if (hideTrigger && !showBar) {
    return null;
  }

  return (
    <div className="space-y-2">
      {/* Compact Trigger Row when standalone */}
      {!hideTrigger && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleOpen}
            aria-expanded={showBar}
            aria-label="Marca-texto: destacar informações com cores"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              showBar
                ? 'accent-bg-soft accent-border'
                : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Highlighter className="h-3 w-3 shrink-0" />
            <span>Marca-texto</span>
            {highlights.length > 0 && (
              <span className="tabular-nums opacity-75">· {highlights.length}</span>
            )}
          </button>
        </div>
      )}

      {/* Expandable Color Palette & Selection Action */}
      {showBar && (
        <div className="rounded-2xl border border-slate-200/90 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {hasSelection ? 'Marcar trecho em:' : 'Cor ativa:'}
              </span>
              <div className="flex items-center gap-1.5" role="group" aria-label="Cores do marca-texto">
                {HIGHLIGHT_COLORS.map((c) => {
                  const isSelected = activeColor === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectColor(c.id);
                        if (hasSelection) {
                          onApplyHighlight(c.id);
                        }
                      }}
                      title={
                        hasSelection
                          ? `Destacar em ${c.label} (${c.meaning})`
                          : `${c.label} · ${c.meaning}`
                      }
                      aria-label={
                        hasSelection
                          ? `Destacar trecho selecionado em ${c.label} (${c.meaning})`
                          : `Cor ${c.label}: ${c.meaning}`
                      }
                      aria-pressed={isSelected}
                      className={`h-6 w-6 rounded-full border-2 transition-transform ${c.swatchClass} ${
                        isSelected
                          ? 'scale-110 ring-2 ring-slate-900/70 ring-offset-1 dark:ring-white/80 dark:ring-offset-slate-900'
                          : 'opacity-85 hover:scale-105 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {activeConfig.label} · {activeConfig.meaning}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {hasSelection ? (
                <button
                  type="button"
                  onClick={() => onApplyHighlight(activeColor)}
                  className="accent-bg inline-flex items-center gap-1 rounded-xl px-3 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  <Highlighter className="h-3 w-3" />
                  <span>Destacar seleção</span>
                </button>
              ) : (
                <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                  Selecione um trecho abaixo e toque na cor.
                </span>
              )}

              {highlights.length > 0 && onAppendHighlightsToNotes && (
                <button
                  type="button"
                  onClick={handleSaveToNotes}
                  className="accent-text inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-semibold hover:bg-slate-200/60 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  {savedToNotes ? (
                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <FilePlus2 className="h-3 w-3" />
                  )}
                  <span>{savedToNotes ? 'Salvo nas notas' : 'Enviar p/ Anotações'}</span>
                </button>
              )}

              {highlights.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAllHighlights}
                  className="inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Limpar</span>
                </button>
              )}
            </div>
          </div>

          {/* Saved Highlights Strip for 1-tap inspection/removal */}
          {highlights.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-2 dark:border-slate-800">
              {highlights.map((hl) => {
                const cfg = getHighlightColorConfig(hl.color);
                return (
                  <button
                    key={hl.id}
                    type="button"
                    onClick={() => onRemoveHighlight(hl.id)}
                    aria-label={`Remover destaque ${hl.text}`}
                    title={`${cfg.label} (${cfg.meaning}) — clique para remover`}
                    className={`inline-flex max-w-full items-center gap-1 rounded-lg px-2 py-0.5 text-[10.5px] font-medium transition-opacity hover:opacity-80 ${cfg.markClass}`}
                  >
                    <span className="max-w-[180px] truncate">{hl.text}</span>
                    <X className="h-2.5 w-2.5 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

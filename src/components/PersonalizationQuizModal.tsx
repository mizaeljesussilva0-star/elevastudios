import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import type { GenderStyle } from '../types/study';

export interface PersonalizationResult {
  genderStyle: GenderStyle;
  studyGoal: string;
  preferredFormat: string;
  learningPace: string;
  themePreference: 'light' | 'dark';
}

interface PersonalizationQuizModalProps {
  isOpen: boolean;
  initialValues: PersonalizationResult;
  onPreviewStyle?: (style: GenderStyle, theme: 'light' | 'dark') => void;
  onComplete: (result: PersonalizationResult) => void;
  onSkip: () => void;
}

export const PersonalizationQuizModal: React.FC<PersonalizationQuizModalProps> = ({
  isOpen,
  initialValues,
  onPreviewStyle,
  onComplete,
  onSkip,
}) => {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<PersonalizationResult>(initialValues);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setStep(0);
      setAnswers(initialValues);
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, initialValues]);

  if (!isOpen || typeof document === 'undefined') return null;

  const totalSteps = 5;

  const handleSelectStyle = (style: GenderStyle) => {
    const next = { ...answers, genderStyle: style };
    setAnswers(next);
    onPreviewStyle?.(style, next.themePreference);
  };

  const handleSelectTheme = (themePreference: 'light' | 'dark') => {
    const next = { ...answers, themePreference };
    setAnswers(next);
    onPreviewStyle?.(next.genderStyle, themePreference);
  };

  const styleOptions: Array<{
    id: GenderStyle;
    title: string;
    subtitle: string;
    swatch: string;
  }> = [
    {
      id: 'masculino',
      title: 'Estilo Masculino',
      subtitle: 'Azul cobalto intenso, grafite frio e foco técnico',
      swatch: 'bg-[#1D4ED8]',
    },
    {
      id: 'feminino',
      title: 'Estilo Feminino',
      subtitle: 'Rosa berry elegante, pérola suave e brilho acolhedor',
      swatch: 'bg-[#DB2777]',
    },
    {
      id: 'neutro',
      title: 'Estilo Neutro',
      subtitle: 'Azul clássico limpo e equilibrado para qualquer momento',
      swatch: 'bg-[#2563EB]',
    },
  ];

  const goalOptions = [
    'ENEM, vestibulares e provas escolares',
    'Faculdade, artigos e estudos avançados',
    'Programação, tecnologia e projetos reais',
    'Aprender de tudo e crescer na vida',
  ];

  const formatOptions = [
    'Analogias simples e exemplos do cotidiano',
    'Vídeos do Brasil + imagens de referência',
    'Código limpo e resolução passo a passo',
    'Resumos diretos com checklists de revisão',
  ];

  const paceOptions = [
    'Passo a passo bem detalhado (do zero)',
    'Equilibrado: intuição rápida + profundidade',
    'Direto ao ponto e ritmo avançado',
  ];

  const themeOptions: Array<{ id: 'light' | 'dark'; title: string; subtitle: string }> = [
    {
      id: 'light',
      title: 'Tema Claro',
      subtitle: 'Superfícies claras e nítidas para estudar durante o dia',
    },
    {
      id: 'dark',
      title: 'Tema Escuro',
      subtitle: 'Conforto visual noturno com alto contraste suave',
    },
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quiz rápido de personalização do Eleva"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl accent-bg">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Personalizar seu Eleva
              </h2>
              <p className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                Etapa {step + 1} de {totalSteps}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Fechar personalização"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1 w-full bg-slate-100 dark:bg-slate-800">
          <div
            className="accent-bg h-full transition-all duration-300"
            style={{ width: `${((step + 1) / totalSteps) * 100}%` }}
          />
        </div>

        {/* Body */}
        <div className="space-y-3 p-5">
          {step === 0 && (
            <>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                1. Qual estilo visual combina mais com você?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Escolha entre o visual Masculino, Feminino ou Neutro. Você pode trocar depois.
              </p>
              <div className="space-y-2 pt-1">
                {styleOptions.map((opt) => {
                  const selected = answers.genderStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectStyle(opt.id)}
                      className={`flex w-full items-center gap-3 rounded-[20px] border p-3 text-left transition-colors ${
                        selected
                          ? 'accent-bg-soft accent-border'
                          : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className={`h-6 w-6 shrink-0 rounded-full ${opt.swatch}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold">{opt.title}</p>
                        <p className="text-[11px] opacity-80">{opt.subtitle}</p>
                      </div>
                      {selected && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                2. Qual é o seu principal objetivo agora?
              </h3>
              <div className="space-y-2 pt-1">
                {goalOptions.map((goal) => {
                  const selected = answers.studyGoal === goal;
                  return (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, studyGoal: goal }))}
                      className={`flex w-full items-center justify-between gap-3 rounded-[20px] border px-3.5 py-3 text-left text-xs font-semibold transition-colors ${
                        selected
                          ? 'accent-bg-soft accent-border'
                          : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{goal}</span>
                      {selected && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                3. Como você sente que aprende mais rápido?
              </h3>
              <div className="space-y-2 pt-1">
                {formatOptions.map((fmt) => {
                  const selected = answers.preferredFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, preferredFormat: fmt }))}
                      className={`flex w-full items-center justify-between gap-3 rounded-[20px] border px-3.5 py-3 text-left text-xs font-semibold transition-colors ${
                        selected
                          ? 'accent-bg-soft accent-border'
                          : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{fmt}</span>
                      {selected && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                4. Qual ritmo de explicação você prefere?
              </h3>
              <div className="space-y-2 pt-1">
                {paceOptions.map((pace) => {
                  const selected = answers.learningPace === pace;
                  return (
                    <button
                      key={pace}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, learningPace: pace }))}
                      className={`flex w-full items-center justify-between gap-3 rounded-[20px] border px-3.5 py-3 text-left text-xs font-semibold transition-colors ${
                        selected
                          ? 'accent-bg-soft accent-border'
                          : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{pace}</span>
                      {selected && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                5. Prefere estudar no tema claro ou escuro?
              </h3>
              <div className="space-y-2 pt-1">
                {themeOptions.map((opt) => {
                  const selected = answers.themePreference === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectTheme(opt.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-[20px] border p-3.5 text-left transition-colors ${
                        selected
                          ? 'accent-bg-soft accent-border'
                          : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold">{opt.title}</p>
                        <p className="text-[11px] opacity-80">{opt.subtitle}</p>
                      </div>
                      {selected && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Voltar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSkip}
              className="rounded-full px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Pular por agora
            </button>
          )}

          {step < totalSteps - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
              className="accent-bg inline-flex items-center gap-1 rounded-full px-4 py-2 text-xs font-semibold transition-colors"
            >
              <span>Próxima</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onComplete(answers)}
              className="accent-bg inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Concluir estilo</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

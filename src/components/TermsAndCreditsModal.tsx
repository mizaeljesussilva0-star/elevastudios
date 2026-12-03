import React from 'react';
import { createPortal } from 'react-dom';
import { Award, CheckCircle2, ShieldCheck, X } from 'lucide-react';

interface TermsAndCreditsModalProps {
  isOpen: boolean;
  mustAccept: boolean;
  onAccept: () => void;
  onClose: () => void;
}

export const TermsAndCreditsModal: React.FC<TermsAndCreditsModalProps> = ({
  isOpen,
  mustAccept,
  onAccept,
  onClose,
}) => {
  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Termos de Uso e Créditos do Eleva"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="accent-bg flex h-7 w-7 items-center justify-center rounded-full">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Termos de Uso & Créditos
            </h2>
          </div>
          {!mustAccept && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Termos e Créditos"
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="max-h-[68vh] space-y-4 overflow-y-auto p-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <section className="space-y-1.5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              1. Propósito Educacional Gratuito
            </h3>
            <p>
              O <strong>Eleva</strong> é um assistente de estudos focado em aprendizado humano,
              resolução de problemas, programação, análise de documentos, fotos, links e busca
              de vídeos educacionais em português do Brasil.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              2. Privacidade, Google Login e Seus Cadernos
            </h3>
            <p>
              Quando você entra com sua conta Google via Firebase Authentication, apenas seu nome,
              e-mail, foto de perfil, preferências de estilo e cadernos salvos ficam armazenados
              de forma privada na sua conta. Suas conversas e arquivos nunca são compartilhados
              com outros estudantes.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              3. Uso Responsável e Verificação de Fontes
            </h3>
            <p>
              Envie apenas conteúdos que você tenha direito de estudar e utilize as fontes
              verificadas exibidas nas respostas para conferir dados críticos em pesquisas
              acadêmicas ou profissionais.
            </p>
          </section>

          {/* Credits Box with required English attribution */}
          <section className="rounded-[20px] border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-2">
              <Award className="accent-text h-4 w-4 shrink-0" />
              <span className="font-display text-xs font-bold text-slate-900 dark:text-slate-100">
                Créditos do Projeto
              </span>
            </div>
            <p className="mt-1.5 font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              Created by @MIZAELEKAUANY
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Eleva — Plataforma de Estudos com Vídeos PT-BR, Imagens Educativas e IA Gratuita.
            </p>
          </section>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
          {mustAccept ? (
            <button
              type="button"
              onClick={onAccept}
              className="accent-bg inline-flex w-full items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold transition-colors sm:w-auto"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Aceitar termos e continuar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="accent-bg inline-flex items-center justify-center rounded-full px-5 py-2 text-xs font-semibold transition-colors"
            >
              Fechar
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

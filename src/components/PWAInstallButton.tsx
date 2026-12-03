import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Instalar</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        aria-label="Como instalar no celular"
      >
        <Smartphone className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">App</span>
      </button>

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Instalar Eleva no celular"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-md rounded-[28px] border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Instalar Eleva no Celular
              </h3>
              {isIOS ? (
                <ol className="mt-2.5 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <li>Abra este link no Safari do iPhone ou iPad.</li>
                  <li>
                    Toque no botão <strong>Compartilhar</strong> na barra inferior.
                  </li>
                  <li>
                    Selecione <strong>Adicionar à Tela de Início</strong>.
                  </li>
                </ol>
              ) : (
                <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <p>
                    No Android (Chrome/Edge), toque no menu do navegador e escolha{' '}
                    <strong>Instalar aplicativo</strong> (ou{' '}
                    <strong>Adicionar à tela inicial</strong>) para rodar em tela cheia como aplicativo nativo.
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Dica: se preferir um arquivo <strong>.APK</strong> instalável, você pode gerar gratuitamente pelo serviço oficial <strong>PWABuilder</strong> usando a URL pública deste aplicativo — assim sua chave API continua protegida no servidor.
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-4 w-full rounded-full bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Entendi
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 shadow-md dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>Modo offline — cadernos salvos disponíveis</span>
    </div>
  );
};

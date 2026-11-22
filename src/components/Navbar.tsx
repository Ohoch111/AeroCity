import React from 'react';
import { Wind, Sparkles, ShieldCheck, Key, Building2 } from 'lucide-react';

interface NavbarProps {
  activePresetName?: string;
  blockCount?: number;
  comfortScore: number;
  hasApiKey: boolean;
  onOpenOptimizer: () => void;
  onOpenSettings: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePresetName,
  blockCount = 0,
  comfortScore,
  hasApiKey,
  onOpenOptimizer,
  onOpenSettings,
}) => {
  const getComfortStatus = (score: number) => {
    if (score >= 70) return { label: 'Комфортно (Класс A)', color: 'text-emerald-400', border: 'border-emerald-500/30' };
    if (score >= 45) return { label: 'Умеренно (Класс B)', color: 'text-amber-400', border: 'border-amber-500/30' };
    return { label: 'Ветровой стресс (Класс C/D)', color: 'text-rose-400', border: 'border-rose-500/30' };
  };

  const status = getComfortStatus(comfortScore);

  return (
    <header className="bg-slate-900/95 border-b border-slate-800 px-4 py-3 sticky top-0 z-40 backdrop-blur-md">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 via-indigo-500 to-cyan-300 flex items-center justify-center shadow-lg shadow-sky-500/20">
            <Wind className="w-6 h-6 text-slate-950 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-white via-sky-100 to-sky-400 bg-clip-text text-transparent">
                AeroAstana
              </h1>
              <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                2D Конструктор ЖК & CFD
              </span>
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <span>Астана • Интерактивное аэродинамическое проектирование застройки</span>
            </p>
          </div>
        </div>

        {/* Center Complex & Comfort Badge */}
        <div className="hidden md:flex items-center gap-3 bg-slate-950/80 px-3.5 py-1.5 rounded-xl border border-slate-800 text-xs">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-slate-400">Проект:</span>
            <span className="font-semibold text-sky-300 max-w-[180px] truncate">
              {activePresetName || 'Индивидуальный ЖК'}
            </span>
            <span className="text-[11px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded ml-1">
              {blockCount} {blockCount === 1 ? 'объект' : blockCount >= 2 && blockCount <= 4 ? 'объекта' : 'объектов'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-2 pl-3 border-l border-slate-800">
            <ShieldCheck className={`w-3.5 h-3.5 ${status.color}`} />
            <span className="text-slate-400">Комфорт:</span>
            <span className={`font-bold ${status.color}`}>
              {comfortScore}%
            </span>
            <span className="text-[10px] text-slate-400 hidden lg:inline">
              ({status.label})
            </span>
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-2.5">
          {/* Settings / API Key Button */}
          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 text-xs text-slate-300 hover:text-white transition-all shadow-sm"
            title="Настройки API-ключа Google Gemini для ИИ-аудита"
          >
            <Key className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">API Ключ</span>
            <span
              className={`w-2 h-2 rounded-full ${
                hasApiKey ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50' : 'bg-slate-500'
              }`}
              title={hasApiKey ? 'Gemini API подключен' : 'Ключ не введен'}
            />
          </button>

          {/* AI Optimize Button */}
          <button
            onClick={onOpenOptimizer}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-cyan-400 text-white font-semibold text-xs tracking-wide shadow-lg shadow-sky-500/20 hover:shadow-sky-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            <Sparkles className="w-4 h-4 animate-pulse text-amber-200" />
            <span>ИИ-Оптимизатор</span>
          </button>
        </div>
      </div>
    </header>
  );
};

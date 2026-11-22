import React from 'react';
import { Sparkles, X, Check, ShieldCheck, ArrowRight, Trees, Compass, Layers, AlertCircle } from 'lucide-react';
import { OptimizationResult } from '../types';

interface AiOptimizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  optimizationResult: OptimizationResult | null;
  onApplyOptimization: (result: OptimizationResult) => void;
}

export const AiOptimizerModal: React.FC<AiOptimizerModalProps> = ({
  isOpen,
  onClose,
  optimizationResult,
  onApplyOptimization,
}) => {
  if (!isOpen || !optimizationResult) return null;

  const { title, summary, suggestions, metricsBefore, metricsAfter } = optimizationResult;

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'greenery':
        return <Trees className="w-4 h-4 text-emerald-400" />;
      case 'orientation':
        return <Compass className="w-4 h-4 text-sky-400" />;
      default:
        return <Layers className="w-4 h-4 text-indigo-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-sky-950 via-slate-900 to-indigo-950 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-500/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-sky-300 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">{title}</h2>
              <span className="text-xs text-sky-400 font-medium">Аэродинамический расчет и защита от ветра</span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* AI Summary Card */}
          <div className="bg-sky-500/10 border border-sky-500/20 rounded-2xl p-4 text-xs text-slate-300 leading-relaxed flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-sky-200 block mb-1">
                Заключение ИИ-модели микроклимата:
              </span>
              <p>{summary}</p>
            </div>
          </div>

          {/* Before & After Quantitative Comparison Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Сравнение аэродинамических показателей «До» и «После»:
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {/* Comfort Score */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 block mb-1">Индекс комфорта</span>
                <div className="flex items-center justify-center gap-1.5">
                  <span className="text-slate-400 line-through text-xs">{metricsBefore.comfortScore}%</span>
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-400 font-bold text-base">{metricsAfter.comfortScore}%</span>
                </div>
                <span className="text-[10px] text-emerald-400 font-medium">
                  +{metricsAfter.comfortScore - metricsBefore.comfortScore}%
                </span>
              </div>

              {/* Courtyard Avg Speed */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 block mb-1">Скорость во дворе</span>
                <div className="flex items-center justify-center gap-1.5">
                  <span className="text-slate-400 line-through text-xs">{metricsBefore.avgCourtyardVelocity}</span>
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-400 font-bold text-base">{metricsAfter.avgCourtyardVelocity} м/с</span>
                </div>
                <span className="text-[10px] text-emerald-400 font-medium">
                  {Math.round(((metricsAfter.avgCourtyardVelocity - metricsBefore.avgCourtyardVelocity) / metricsBefore.avgCourtyardVelocity) * 100)}%
                </span>
              </div>

              {/* Max Corridor Speed */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 block mb-1">Пик в коридорах</span>
                <div className="flex items-center justify-center gap-1.5">
                  <span className="text-slate-400 line-through text-xs">{metricsBefore.maxVelocity}</span>
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span className="text-sky-300 font-bold text-base">{metricsAfter.maxVelocity} м/с</span>
                </div>
                <span className="text-[10px] text-emerald-400 font-medium">
                  {Math.round(((metricsAfter.maxVelocity - metricsBefore.maxVelocity) / metricsBefore.maxVelocity) * 100)}%
                </span>
              </div>

              {/* High Risk Area */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 block mb-1">Зона сдувания (&gt;12м/с)</span>
                <div className="flex items-center justify-center gap-1.5">
                  <span className="text-slate-400 line-through text-xs">{metricsBefore.highRiskAreaPercentage}%</span>
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-400 font-bold text-base">{metricsAfter.highRiskAreaPercentage}%</span>
                </div>
                <span className="text-[10px] text-emerald-400 font-medium">
                  -{metricsBefore.highRiskAreaPercentage - metricsAfter.highRiskAreaPercentage}%
                </span>
              </div>
            </div>
          </div>

          {/* Suggestions List */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Предложенные инженерно-планировочные меры:
            </h3>

            <div className="space-y-2">
              {suggestions.map((sug, idx) => (
                <div
                  key={sug.id || idx}
                  className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                      {getCategoryIcon(sug.category)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-white">{sug.title}</h4>
                        <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                          Снижение ветра: {sug.speedReductionEstimate}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        {sug.description}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                    <Check className="w-3.5 h-3.5" />
                    <span>Готово</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-950 px-6 py-4 border-t border-slate-800 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all"
          >
            Закрыть
          </button>

          <button
            onClick={() => onApplyOptimization(optimizationResult)}
            className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white shadow-lg shadow-sky-500/25 flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Sparkles className="w-4 h-4 text-amber-200" />
            <span>Применить план в симуляции</span>
          </button>
        </div>
      </div>
    </div>
  );
};

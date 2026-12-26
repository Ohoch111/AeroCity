import React from 'react';
import { WindMetrics } from '../types';
import { ShieldCheck, AlertTriangle, Gauge, ArrowUpRight, Award } from 'lucide-react';

interface MetricsPanelProps {
  metrics: WindMetrics | null;
}

export const MetricsPanel: React.FC<MetricsPanelProps> = ({ metrics }) => {
  if (!metrics) {
    return (
      <div className="signal-panel p-4 animate-pulse text-xs tabular-telemetry text-slate-400">
        РАСЧЁТ АЭРОДИНАМИКИ...
      </div>
    );
  }

  const {
    inflowSpeed,
    maxVelocity,
    avgCourtyardVelocity,
    venturiAccelerationFactor,
    comfortScore,
    pedestrianComfort,
    highRiskAreaPercentage,
  } = metrics;

  return (
    <div className="signal-panel p-4 space-y-4">
      <div className="flex items-center justify-between border-b-2 border-black pb-2.5">
        <div className="flex items-center gap-2">
          <Gauge className="w-4 h-4 text-[#153EE8]" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-100 tabular-telemetry">
            Аэродинамический аудит
          </h3>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-bold bg-[#FFD447] border border-black tabular-telemetry">
          <Award className="w-3.5 h-3.5 text-black" />
          <span className="text-slate-400">ИНДЕКС:</span>
          <span className={comfortScore > 75 ? 'text-emerald-400' : comfortScore > 50 ? 'text-amber-400' : 'text-rose-400'}>
            {comfortScore}/100
          </span>
        </div>
      </div>

      {/* Grid of Key Numerical Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {/* Venturi Acceleration */}
        <div className="bg-[#E6E1D4] p-2.5 border border-black">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">Эффект Вентури</span>
          <div className="flex items-baseline gap-1">
            <span className={`text-lg font-bold tabular-telemetry ${venturiAccelerationFactor > 1.3 ? 'text-rose-400' : 'text-emerald-400'}`}>
              ×{venturiAccelerationFactor}
            </span>
            <ArrowUpRight className={`w-3.5 h-3.5 ${venturiAccelerationFactor > 1.3 ? 'text-rose-400' : 'text-emerald-400'}`} />
          </div>
          <span className="text-[10px] text-slate-500 leading-tight block mt-0.5">
            {venturiAccelerationFactor > 1.3 ? 'Ускорение в арках' : 'Ламинарный поток'}
          </span>
        </div>

        {/* Max Velocity */}
        <div className="bg-slate-950/70 p-3 border border-slate-800">
          <span className="text-[11px] text-slate-400 block mb-1">Пик скорости в коридорах</span>
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-bold text-sky-300">{maxVelocity}</span>
            <span className="text-xs text-slate-400">м/с</span>
          </div>
          <span className="text-[10px] text-slate-500">
            Базовый ветер: {inflowSpeed} м/с
          </span>
        </div>

        {/* Courtyard Average */}
        <div className="bg-slate-950/70 p-3 border border-slate-800 col-span-2 sm:col-span-1">
          <span className="text-[11px] text-slate-400 block mb-1">Средняя скорость во дворе</span>
          <div className="flex items-baseline gap-1">
            <span className={`text-xl font-bold ${avgCourtyardVelocity < 6 ? 'text-emerald-400' : 'text-amber-400'}`}>
              {avgCourtyardVelocity}
            </span>
            <span className="text-xs text-slate-400">м/с</span>
          </div>
          <span className="text-[10px] text-slate-500">
            {avgCourtyardVelocity < 6 ? 'Защищенный двор' : 'Продуваемое пространство'}
          </span>
        </div>
      </div>

      {/* Lawson Pedestrian Comfort Bar */}
      <div className="space-y-2 pt-1">
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-300 font-medium flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
            Зонирование по комфорту (Критерий Лоусона):
          </span>
          <span className="text-[11px] text-slate-400">
            Опасная зона: <strong className="text-rose-400">{highRiskAreaPercentage}%</strong>
          </span>
        </div>

        {/* Multi-segment Progress Bar */}
        <div
          className="w-full h-3 bg-slate-950 flex overflow-hidden border border-slate-800"
          role="img"
          aria-label={`Комфорт: ${pedestrianComfort.calmPercent}% штиль, ${pedestrianComfort.pleasantPercent}% прогулки, ${pedestrianComfort.breezyPercent}% ветрено, ${pedestrianComfort.uncomfortablePercent}% дискомфорт, ${pedestrianComfort.dangerousPercent}% опасный ветер`}
        >
          <div
            style={{ width: `${pedestrianComfort.calmPercent}%` }}
            className="bg-emerald-500 transition-all duration-300"
            title={`Штиль / Отдых: ${pedestrianComfort.calmPercent}%`}
          />
          <div
            style={{ width: `${pedestrianComfort.pleasantPercent}%` }}
            className="bg-yellow-500 transition-all duration-300"
            title={`Приятная прогулка: ${pedestrianComfort.pleasantPercent}%`}
          />
          <div
            style={{ width: `${pedestrianComfort.breezyPercent}%` }}
            className="bg-orange-500 transition-all duration-300"
            title={`Ветрено: ${pedestrianComfort.breezyPercent}%`}
          />
          <div
            style={{ width: `${pedestrianComfort.dangerousPercent}%` }}
            className="bg-rose-500 transition-all duration-300"
            title={`Опасный сквозняк: ${pedestrianComfort.dangerousPercent}%`}
          />
        </div>

        {/* Legend */}
        <div className="grid grid-cols-2 gap-1 text-[11px] pt-1">
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Скамейки/кафе (&lt;4 м/с): {pedestrianComfort.calmPercent}%</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-yellow-500" />
            <span>Прогулки (4-8 м/с): {pedestrianComfort.pleasantPercent}%</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-orange-500" />
            <span>Дискомфорт (8-12 м/с): {pedestrianComfort.breezyPercent}%</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>Сдувающий ветер (&gt;12 м/с): {pedestrianComfort.dangerousPercent}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

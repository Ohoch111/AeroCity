import React, { useState } from 'react';
import { Compass, Play, Pause, RotateCcw, Activity, ShieldAlert, Layers } from 'lucide-react';
import { DisplayMode, SimulationConfig } from '../types';

interface WindControlsProps {
  config: SimulationConfig;
  onChangeConfig: (newConfig: Partial<SimulationConfig>) => void;
  isPaused: boolean;
  onTogglePause: () => void;
  onReset: () => void;
}

export const WindControls: React.FC<WindControlsProps> = ({
  config,
  onChangeConfig,
  isPaused,
  onTogglePause,
  onReset,
}) => {
  const [isDraggingCompass, setIsDraggingCompass] = useState(false);

  const cardinalPoints = [
    { label: 'С', deg: 0 },
    { label: 'СВ', deg: 45, isAstanaPrevailing: true },
    { label: 'В', deg: 90 },
    { label: 'ЮВ', deg: 135 },
    { label: 'Ю', deg: 180 },
    { label: 'ЮЗ', deg: 225, isAstanaPrevailing: true },
    { label: 'З', deg: 270 },
    { label: 'СЗ', deg: 315 },
  ];

  const handleCompassPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;

    // Angle in degrees clockwise from 12 o'clock (North)
    let angle = Math.round((Math.atan2(dx, -dy) * 180) / Math.PI);
    if (angle < 0) angle += 360;

    onChangeConfig({ windDirection: angle });
  };

  const getCompassDescription = (deg: number) => {
    if (deg >= 337.5 || deg < 22.5) return 'Северный (С)';
    if (deg >= 22.5 && deg < 67.5) return 'Северо-восточный (СВ) — частый в Астане';
    if (deg >= 67.5 && deg < 112.5) return 'Восточный (В)';
    if (deg >= 112.5 && deg < 157.5) return 'Юго-восточный (ЮВ)';
    if (deg >= 157.5 && deg < 202.5) return 'Южный (Ю)';
    if (deg >= 202.5 && deg < 247.5) return 'Юго-западный (ЮЗ) — доминирующий буран';
    if (deg >= 247.5 && deg < 292.5) return 'Западный (З)';
    return 'Северо-западный (СЗ)';
  };

  return (
    <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-4 shadow-xl space-y-4">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">Параметры ветра (Астана)</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onTogglePause}
            className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 font-medium transition-all ${
              isPaused
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
            title={isPaused ? 'Запустить' : 'Пауза'}
          >
            {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}
          </button>
          <button
            onClick={onReset}
            className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 transition-all text-xs"
            title="Сбросить гидродинамический поток"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        {/* Interactive Compass Dial */}
        <div className="flex flex-col items-center">
          <span className="text-xs text-slate-400 mb-2 font-medium">
            Направление: <strong className="text-sky-300">{config.windDirection}°</strong>
          </span>

          <div
            className="relative w-36 h-36 rounded-full bg-slate-950 border-2 border-slate-700 flex items-center justify-center cursor-pointer select-none shadow-inner"
            onPointerDown={e => {
              setIsDraggingCompass(true);
              handleCompassPointer(e);
            }}
            onPointerMove={e => {
              if (isDraggingCompass) handleCompassPointer(e);
            }}
            onPointerUp={() => setIsDraggingCompass(false)}
          >
            {/* Cardinal labels around circle */}
            {cardinalPoints.map(cp => {
              const rad = ((cp.deg - 90) * Math.PI) / 180;
              const r = 54;
              const x = 72 + r * Math.cos(rad);
              const y = 72 + r * Math.sin(rad);

              return (
                <button
                  key={cp.label}
                  onClick={e => {
                    e.stopPropagation();
                    onChangeConfig({ windDirection: cp.deg });
                  }}
                  style={{ left: `${x}px`, top: `${y}px` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 text-[10px] font-bold px-1 rounded transition-all ${
                    Math.abs(config.windDirection - cp.deg) < 15
                      ? 'text-sky-400 scale-125'
                      : cp.isAstanaPrevailing
                      ? 'text-amber-400 hover:text-amber-300'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                  title={`${cp.label} (${cp.deg}°)`}
                >
                  {cp.label}
                </button>
              );
            })}

            {/* Rotating Wind Arrow */}
            <div
              className="absolute w-full h-full pointer-events-none transition-transform duration-75 flex items-center justify-center"
              style={{ transform: `rotate(${config.windDirection}deg)` }}
            >
              <div className="w-1.5 h-14 bg-gradient-to-t from-transparent via-sky-500 to-sky-400 rounded-full relative -top-3">
                <div className="w-0 h-0 border-x-6 border-x-transparent border-b-10 border-b-sky-400 absolute -top-2 left-1/2 -translate-x-1/2" />
              </div>
            </div>

            {/* Center Hub */}
            <div className="w-4 h-4 rounded-full bg-slate-800 border-2 border-sky-400 shadow-sm z-10" />
          </div>

          <span className="text-[11px] text-slate-400 mt-2 text-center">
            {getCompassDescription(config.windDirection)}
          </span>
        </div>

        {/* Speed Slider & Weather Presets */}
        <div className="space-y-3">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400 font-medium">Скорость ветра:</span>
            <span className="text-base font-bold text-sky-400">{config.windSpeed} м/с</span>
          </div>

          <input
            type="range"
            min="2"
            max="30"
            step="1"
            value={config.windSpeed}
            onChange={e => onChangeConfig({ windSpeed: parseInt(e.target.value, 10) })}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
          />

          {/* Quick Astana Weather Presets */}
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
            <button
              onClick={() => onChangeConfig({ windSpeed: 4 })}
              className={`px-2 py-1.5 rounded-lg border transition-all text-left ${
                config.windSpeed === 4 ? 'bg-sky-500/20 border-sky-500 text-sky-300' : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              🌱 Бриз (4 м/с)
            </button>
            <button
              onClick={() => onChangeConfig({ windSpeed: 10 })}
              className={`px-2 py-1.5 rounded-lg border transition-all text-left ${
                config.windSpeed === 10 ? 'bg-sky-500/20 border-sky-500 text-sky-300' : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              🍃 Умеренный (10 м/с)
            </button>
            <button
              onClick={() => onChangeConfig({ windSpeed: 16, windDirection: 225 })}
              className={`px-2 py-1.5 rounded-lg border transition-all text-left ${
                config.windSpeed === 16 ? 'bg-amber-500/20 border-amber-500 text-amber-300' : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              💨 Степной ветер (16 м/с)
            </button>
            <button
              onClick={() => onChangeConfig({ windSpeed: 24, windDirection: 225 })}
              className={`px-2 py-1.5 rounded-lg border transition-all text-left ${
                config.windSpeed === 24 ? 'bg-rose-500/20 border-rose-500 text-rose-300' : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              ❄️ Буран / Шторм (24 м/с)
            </button>
          </div>
        </div>
      </div>

      {/* Visual Modes Switcher */}
      <div className="pt-2 border-t border-slate-800">
        <span className="text-xs text-slate-400 block mb-2 font-medium">Режим визуализации CFD:</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <button
            onClick={() => onChangeConfig({ displayMode: 'heatmap' })}
            className={`px-2.5 py-2 rounded-xl border flex items-center justify-center gap-1.5 font-medium transition-all ${
              config.displayMode === 'heatmap'
                ? 'bg-sky-500/20 border-sky-400 text-sky-300 shadow-sm'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Градиент CFD
          </button>

          <button
            onClick={() => onChangeConfig({ displayMode: 'comfort' })}
            className={`px-2.5 py-2 rounded-xl border flex items-center justify-center gap-1.5 font-medium transition-all ${
              config.displayMode === 'comfort'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-sm'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Комфорт (Lawson)
          </button>

          <button
            onClick={() => onChangeConfig({ displayMode: 'pressure' })}
            className={`px-2.5 py-2 rounded-xl border flex items-center justify-center gap-1.5 font-medium transition-all ${
              config.displayMode === 'pressure'
                ? 'bg-purple-500/20 border-purple-400 text-purple-300 shadow-sm'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Давление (P)
          </button>

          <button
            onClick={() => onChangeConfig({ showParticles: !config.showParticles })}
            className={`px-2.5 py-2 rounded-xl border flex items-center justify-center gap-1.5 font-medium transition-all ${
              config.showParticles
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-sm'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping inline-block" />
            Частицы дыма
          </button>
        </div>
      </div>
    </div>
  );
};

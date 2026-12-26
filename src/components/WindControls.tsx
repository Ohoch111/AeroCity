import React, { useState } from 'react';
import { Compass, Play, Pause, RotateCcw, Activity, ShieldAlert, Wind } from 'lucide-react';
import { SimulationConfig } from '../types';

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
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const angle = (Math.round((Math.atan2(dx, -dy) * 180) / Math.PI) + 360) % 360;
    onChangeConfig({ windDirection: angle });
  };

  const handleCompassKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const keyDirections: Record<string, number> = {
      ArrowUp: 0,
      ArrowRight: 90,
      ArrowDown: 180,
      ArrowLeft: 270,
    };
    if (keyDirections[e.key] !== undefined) {
      e.preventDefault();
      onChangeConfig({ windDirection: keyDirections[e.key] });
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      const step = e.key === 'PageUp' ? 15 : -15;
      onChangeConfig({ windDirection: (config.windDirection + step + 360) % 360 });
    }
  };

  const getCompassDescription = (deg: number) => {
    if (deg >= 337.5 || deg < 22.5) return 'Северный (С)';
    if (deg < 67.5) return 'Северо-восточный (СВ) — частый в Астане';
    if (deg < 112.5) return 'Восточный (В)';
    if (deg < 157.5) return 'Юго-восточный (ЮВ)';
    if (deg < 202.5) return 'Южный (Ю)';
    if (deg < 247.5) return 'Юго-западный (ЮЗ) — доминирующий буран';
    if (deg < 292.5) return 'Западный (З)';
    return 'Северо-западный (СЗ)';
  };

  const presets = [
    { label: 'Бриз', speed: 4, direction: undefined, tone: 'signal-blue' },
    { label: 'Умеренный', speed: 10, direction: undefined, tone: 'signal-blue' },
    { label: 'Степной ветер', speed: 16, direction: 225, tone: 'signal-yellow' },
    { label: 'Буран / шторм', speed: 24, direction: 225, tone: 'signal-red' },
  ];

  return (
    <section className="signal-panel p-4 space-y-4" aria-labelledby="wind-controls-title">
      <div className="flex items-center justify-between border-b-2 border-black pb-2.5">
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-[#153EE8]" aria-hidden="true" />
          <div>
            <p className="signal-eyebrow">Условия среды / 01</p>
            <h2 id="wind-controls-title" className="text-sm font-bold text-slate-100">
              Параметры ветра
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onTogglePause}
            className={`signal-icon-button ${isPaused ? 'is-warning' : ''}`}
            aria-label={isPaused ? 'Запустить симуляцию' : 'Поставить симуляцию на паузу'}
            title={isPaused ? 'Запустить' : 'Пауза'}
          >
            {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button
            onClick={onReset}
            className="signal-icon-button"
            aria-label="Сбросить параметры ветра"
            title="Сбросить параметры ветра"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <div className="flex flex-col items-center">
          <span className="text-xs text-slate-400 mb-2 font-bold uppercase tracking-wide">
            Направление: <strong className="text-[#153EE8]">{config.windDirection}°</strong>
          </span>
          <div
            className="signal-compass relative w-36 h-36 border-2 flex items-center justify-center cursor-crosshair select-none"
            role="group"
            aria-label={`Направление ветра ${config.windDirection} градусов, ${getCompassDescription(config.windDirection)}`}
            tabIndex={0}
            onKeyDown={handleCompassKeyDown}
            onPointerDown={e => {
              setIsDraggingCompass(true);
              e.currentTarget.setPointerCapture(e.pointerId);
              handleCompassPointer(e);
            }}
            onPointerMove={e => {
              if (isDraggingCompass) handleCompassPointer(e);
            }}
            onPointerUp={e => {
              setIsDraggingCompass(false);
              e.currentTarget.releasePointerCapture(e.pointerId);
            }}
            onPointerCancel={() => setIsDraggingCompass(false)}
          >
            <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[10px] font-black" aria-hidden="true">N</span>
            {cardinalPoints.map(cp => {
              const rad = ((cp.deg - 90) * Math.PI) / 180;
              const r = 54;
              const x = 72 + r * Math.cos(rad);
              const y = 72 + r * Math.sin(rad);
              const isActive = Math.abs(config.windDirection - cp.deg) < 15;

              return (
                <button
                  key={cp.label}
                  type="button"
                  onPointerDown={e => e.stopPropagation()}
                  onClick={e => {
                    e.stopPropagation();
                    onChangeConfig({ windDirection: cp.deg });
                  }}
                  style={{ left: `${x}px`, top: `${y}px` }}
                  className={`signal-compass-point absolute -translate-x-1/2 -translate-y-1/2 text-[10px] font-bold ${
                    isActive ? 'is-active' : cp.isAstanaPrevailing ? 'is-prevailing' : ''
                  }`}
                  aria-label={`Установить направление ${cp.label}, ${cp.deg} градусов`}
                  aria-pressed={isActive}
                  title={`${cp.label} (${cp.deg}°)`}
                >
                  {cp.label}
                </button>
              );
            })}

            <div
              className="absolute w-full h-full pointer-events-none flex items-center justify-center transition-transform duration-100"
              style={{ transform: `rotate(${config.windDirection}deg)` }}
              aria-hidden="true"
            >
              <div className="signal-wind-arrow relative -top-3">
                <span className="signal-wind-arrow-head" />
              </div>
            </div>
            <div className="signal-compass-hub z-10" aria-hidden="true" />
          </div>
          <span className="text-[11px] text-slate-400 mt-2 text-center">
            {getCompassDescription(config.windDirection)}
          </span>
          <span className="signal-hint mt-1">Стрелка показывает, куда дует ветер</span>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center text-xs">
            <label htmlFor="wind-speed" className="text-slate-400 font-bold uppercase tracking-wide">
              Скорость ветра
            </label>
            <span className="text-base font-bold text-[#153EE8] tabular-telemetry">
              {config.windSpeed} м/с
            </span>
          </div>
          <input
            id="wind-speed"
            type="range"
            min="2"
            max="30"
            step="1"
            value={config.windSpeed}
            onChange={e => onChangeConfig({ windSpeed: parseInt(e.target.value, 10) })}
            className="w-full h-2 bg-slate-800 appearance-none cursor-pointer"
          />
          <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
            {presets.map(preset => {
              const active =
                config.windSpeed === preset.speed &&
                (preset.direction === undefined || config.windDirection === preset.direction);
              return (
                <button
                  key={preset.label}
                  onClick={() =>
                    onChangeConfig({
                      windSpeed: preset.speed,
                      ...(preset.direction !== undefined ? { windDirection: preset.direction } : {}),
                    })
                  }
                  className={`signal-preset ${preset.tone} ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                >
                  <span className="tabular-telemetry">{String(preset.speed).padStart(2, '0')} м/с</span>
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t-2 border-black">
        <span className="signal-eyebrow block mb-2">Слои данных</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <button
            onClick={() => onChangeConfig({ displayMode: 'heatmap' })}
            className={`signal-mode-button ${config.displayMode === 'heatmap' ? 'is-active' : ''}`}
            aria-pressed={config.displayMode === 'heatmap'}
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
            Скорость потока
          </button>

          <button
            onClick={() => onChangeConfig({ displayMode: 'comfort' })}
            className={`signal-mode-button ${config.displayMode === 'comfort' ? 'is-active is-safe' : ''}`}
            aria-pressed={config.displayMode === 'comfort'}
          >
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            Комфорт пешеходов
          </button>

          <button
            onClick={() => onChangeConfig({ showParticles: !config.showParticles })}
            className={`signal-mode-button ${config.showParticles ? 'is-active' : ''}`}
            aria-pressed={config.showParticles}
          >
            <Wind className="w-4 h-4" aria-hidden="true" />
            Частицы потока
          </button>
        </div>
      </div>
    </section>
  );
};

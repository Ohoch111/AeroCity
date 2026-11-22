import React, { useState, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { WindControls } from './components/WindControls';
import { SimulationCanvas } from './components/SimulationCanvas';
import { MetricsPanel } from './components/MetricsPanel';
import { ComplexBuilder } from './components/ComplexBuilder';
import { PresetSelector } from './components/PresetSelector';
import { AiOptimizerModal } from './components/AiOptimizerModal';
import { SettingsModal } from './components/SettingsModal';
import { ASTANA_PRESETS } from './data/astanaPresets';
import { AstanaPreset, Building, ComplexPresetTemplate, OptimizationResult, SimulationConfig, WindMetrics } from './types';
import { optimizeBuildingLayout } from './services/aiOptimizer';
import { hasApiKey, analyzeWithGemini } from './services/geminiService';
import { CheckCircle2, Info } from 'lucide-react';

export const App: React.FC = () => {
  const [activePreset, setActivePreset] = useState<AstanaPreset | null>(ASTANA_PRESETS[0]);
  const [buildings, setBuildings] = useState<Building[]>(ASTANA_PRESETS[0].buildings);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);

  const [simulationConfig, setSimulationConfig] = useState<SimulationConfig>({
    windSpeed: 14,
    windDirection: 225, // South-West (prevailing Astana wind)
    gridWidth: 128,
    gridHeight: 128,
    viscosity: 0.0001,
    iterations: 24,
    displayMode: 'heatmap',
    showParticles: true,
    showStreamlines: true,
    showVectors: false,
    particleCount: 2200,
    simulationSpeed: 1,
  });

  const [isPaused, setIsPaused] = useState(false);
  const [metrics, setMetrics] = useState<WindMetrics | null>(null);

  // Optimizer & Settings State
  const [isOptimizerOpen, setIsOptimizerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Update buildings from ComplexBuilder — simulation reacts automatically
  const handleUpdateBuildings = useCallback((newBuildings: Building[]) => {
    setBuildings(newBuildings);
  }, []);

  // Load an Astana preset (from quick presets strip)
  const handleSelectPreset = (preset: AstanaPreset) => {
    setActivePreset(preset);
    setBuildings(preset.buildings);
    setSelectedBuildingId(null);
    setSimulationConfig(prev => ({
      ...prev,
      windSpeed: preset.defaultWind.speed,
      windDirection: preset.defaultWind.direction,
    }));
    showToast(`Загружен комплекс: ${preset.name}`);
  };

  // Load a ComplexPresetTemplate from the builder palette
  const handleSelectComplexPreset = useCallback((template: ComplexPresetTemplate) => {
    setActivePreset(null);
    setBuildings(template.buildings);
    setSelectedBuildingId(null);
    setSimulationConfig(prev => ({
      ...prev,
      windSpeed: template.defaultWind.speed,
      windDirection: template.defaultWind.direction,
    }));
    showToast(`Шаблон «${template.nameRu}» загружен`);
  }, []);

  // Run AI optimizer
  const handleOpenOptimizer = async () => {
    if (!metrics) return;
    const baseResult = optimizeBuildingLayout(buildings, simulationConfig, metrics);
    setOptimizationResult(baseResult);
    setIsOptimizerOpen(true);

    // If user has a Gemini API key configured, run live Gemini analysis
    if (hasApiKey()) {
      showToast('Генерация расширенного градостроительного аудита Gemini AI...');
      const geminiData = await analyzeWithGemini(buildings, simulationConfig, metrics);
      if (geminiData) {
        setOptimizationResult(prev => {
          if (!prev) return baseResult;
          return {
            ...prev,
            title: 'Анализ Gemini AI: Ветрозащита ЖК Астаны',
            summary: geminiData.summary || prev.summary,
            suggestions:
              geminiData.suggestions && geminiData.suggestions.length > 0
                ? geminiData.suggestions
                : prev.suggestions,
          };
        });
        showToast('Аудит от Gemini 2.0 успешно загружен!');
      }
    }
  };

  const handleApplyOptimization = (result: OptimizationResult) => {
    setBuildings(result.modifiedBuildings);
    setSelectedBuildingId(null);
    setIsOptimizerOpen(false);
    showToast('ИИ-Оптимизация застройки успешно применена!');
  };

  const activeName =
    activePreset?.name ||
    (buildings.length > 0 ? 'Индивидуальный ЖК' : undefined);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-sky-500 selection:text-white">
      {/* Top Navbar — no tabs, just brand, comfort score, optimizer button */}
      <Navbar
        activePresetName={activeName}
        blockCount={buildings.length}
        comfortScore={metrics?.comfortScore ?? 65}
        hasApiKey={hasApiKey()}
        onOpenOptimizer={handleOpenOptimizer}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 right-4 z-50 bg-sky-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 animate-bounce">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-screen-2xl w-full mx-auto p-4 sm:p-6 space-y-5 overflow-hidden">
        {/* Quick Presets Strip */}
        <PresetSelector
          activePresetId={activePreset?.id}
          onSelectPreset={handleSelectPreset}
        />

        {/* Primary 3-Column Layout:
            Left/Center (8 cols): ComplexBuilder (canvas + palette)
            Right (4 cols): WindControls + MetricsPanel
        */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">

          {/* ======= LEFT/CENTER: 2D ЖК Constructor + Live Navier-Stokes Canvas ======= */}
          <div className="xl:col-span-8 space-y-4">
            <ComplexBuilder
              buildings={buildings}
              onUpdateBuildings={handleUpdateBuildings}
              selectedBuildingId={selectedBuildingId}
              onSelectBuilding={setSelectedBuildingId}
              onSelectPreset={handleSelectComplexPreset}
            >
              {/* The FluidSolver simulation canvas lives INSIDE the builder as a background layer */}
              <SimulationCanvas
                buildings={buildings}
                config={simulationConfig}
                isPaused={isPaused}
                onUpdateMetrics={setMetrics}
                embedded={true}
              />
            </ComplexBuilder>

            {/* Info banner */}
            <div className="bg-slate-900/80 rounded-2xl border border-slate-800/80 p-4 flex items-start gap-3 text-xs text-slate-400">
              <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-semibold text-slate-200 block mb-0.5">
                  Как работает конструктор:
                </span>
                Перетащите блок из каталога на холст или нажмите «+ Добавить». Выберите любое здание, чтобы вращать, менять высоту и цвет. Navier-Stokes симуляция обновляется мгновенно при каждом изменении геометрии. Запустите «ИИ-Оптимизатор» для автоматического аудита ветровых тоннелей.
              </div>
            </div>
          </div>

          {/* ======= RIGHT PANEL: Wind Controls + Aerodynamic Audit ======= */}
          <div className="xl:col-span-4 space-y-4">
            <WindControls
              config={simulationConfig}
              onChangeConfig={newCfg => setSimulationConfig(prev => ({ ...prev, ...newCfg }))}
              isPaused={isPaused}
              onTogglePause={() => setIsPaused(prev => !prev)}
              onReset={() => {
                setSimulationConfig(prev => ({ ...prev, windSpeed: 14, windDirection: 225 }));
                showToast('Поток сброшен к стандартным параметрам');
              }}
            />

            <MetricsPanel
              metrics={metrics}
              onOpenOptimizer={handleOpenOptimizer}
            />
          </div>
        </div>
      </main>

      {/* AI Optimizer Modal */}
      <AiOptimizerModal
        isOpen={isOptimizerOpen}
        onClose={() => setIsOptimizerOpen(false)}
        optimizationResult={optimizationResult}
        onApplyOptimization={handleApplyOptimization}
      />

      {/* API Key Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onKeySaved={() => {
          showToast(hasApiKey() ? 'API-ключ Gemini сохранен!' : 'API-ключ очищен');
        }}
      />
    </div>
  );
};

import React, { useState, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { WindControls } from './components/WindControls';
import { SimulationCanvas } from './components/SimulationCanvas';
import { MetricsPanel } from './components/MetricsPanel';
import { ComplexBuilder } from './components/ComplexBuilder';
import { ASTANA_PRESETS } from './data/astanaPresets';
import { Building, ComplexPresetTemplate, SimulationConfig, WindMetrics } from './types';
import { CheckCircle2 } from 'lucide-react';

export const App: React.FC = () => {
  const [buildings, setBuildings] = useState<Building[]>(ASTANA_PRESETS[0].buildings);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);

  const [simulationConfig, setSimulationConfig] = useState<SimulationConfig>({
    windSpeed: 14,
    windDirection: 225, // South-West (prevailing Astana wind)
    gridWidth: 64,
    gridHeight: 64,
    viscosity: 0.0001,
    iterations: 10,
    displayMode: 'heatmap',
    showParticles: true,
    showStreamlines: false,
    showVectors: false,
    particleCount: 800,
    simulationSpeed: 1,
  });

  const [isPaused, setIsPaused] = useState(false);
  const [metrics, setMetrics] = useState<WindMetrics | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Update buildings from ComplexBuilder — simulation reacts automatically
  const handleUpdateBuildings = useCallback((newBuildings: Building[]) => {
    setBuildings(newBuildings);
  }, []);

  const handleSelectComplexPreset = useCallback((template: ComplexPresetTemplate) => {
    setBuildings(template.buildings);
    setSelectedBuildingId(null);
    setSimulationConfig(prev => ({
      ...prev,
      windSpeed: template.defaultWind.speed,
      windDirection: template.defaultWind.direction,
    }));
    showToast(`Шаблон «${template.nameRu}» загружен`);
  }, []);

  return (
    <div className="signal-app min-h-screen flex flex-col">
      {/* Top Navbar */}
      <Navbar />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="signal-toast fixed top-20 right-4 z-50 text-xs font-bold px-3.5 py-2 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#153EE8] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Container */}
      <main className="signal-main flex-1 w-full mx-auto space-y-5">
        {/* Primary 2-Column Layout:
            Left/Center (8 cols): ComplexBuilder (canvas + palette)
            Right (4 cols): WindControls + MetricsPanel
        */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* ======= LEFT/CENTER: 2D ЖК Constructor + Live Flow Canvas ======= */}
          <div className="xl:col-span-8">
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

            <MetricsPanel metrics={metrics} />
          </div>
        </div>
      </main>
    </div>
  );
};
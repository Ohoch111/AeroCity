import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FluidSolver } from '../simulation/FluidSolver';
import { Building, SimulationConfig, WindMetrics } from '../types';
import { Trees, Plus, MousePointer, Trash2, Eye } from 'lucide-react';

interface SimulationCanvasProps {
  buildings: Building[];
  config: SimulationConfig;
  isPaused: boolean;
  onUpdateMetrics: (metrics: WindMetrics) => void;
  onAddTreeAt?: (x: number, y: number) => void;
  onAddBuildingAt?: (x: number, y: number) => void;
  onRemoveBuilding?: (id: string) => void;
  embedded?: boolean;
  zoom?: number;
  pan?: { x: number; y: number };
}

export const SimulationCanvas: React.FC<SimulationCanvasProps> = ({
  buildings,
  config,
  isPaused,
  onUpdateMetrics,
  onAddTreeAt,
  onAddBuildingAt,
  onRemoveBuilding,
  embedded = false,
  zoom = 1.0,
  pan = { x: 0, y: 0 },
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const solverRef = useRef<FluidSolver | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const [activeTool, setActiveTool] = useState<'inspect' | 'add_tree' | 'add_building' | 'delete'>('inspect');
  const [probeData, setProbeData] = useState<{
    visible: boolean;
    x: number;
    y: number;
    speed: number;
    u: number;
    v: number;
    pressure: number;
    isSolid: boolean;
    isTree: boolean;
  }>({
    visible: false,
    x: 0,
    y: 0,
    speed: 0,
    u: 0,
    v: 0,
    pressure: 0,
    isSolid: false,
    isTree: false,
  });

  // Calculate buildings transformed by current camera zoom and pan so wind simulation fills full canvas
  const transformedBuildings = React.useMemo(() => {
    if (zoom === 1.0 && (!pan || (pan.x === 0 && pan.y === 0))) {
      return buildings;
    }
    const container = canvasRef.current?.parentElement;
    const w = container ? container.clientWidth : 650;
    const h = container ? container.clientHeight : 650;

    return buildings.map(b => ({
      ...b,
      points: b.points.map(p => ({
        x: 0.5 + (p.x - 0.5) * zoom + (pan ? pan.x / w : 0),
        y: 0.5 + (p.y - 0.5) * zoom + (pan ? pan.y / h : 0),
      })),
    }));
  }, [buildings, zoom, pan]);

  // Initialize Fluid Solver
  useEffect(() => {
    const solver = new FluidSolver(config.gridWidth, config.gridHeight);
    solver.updateObstacles(transformedBuildings);
    solverRef.current = solver;

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  // Update obstacles when buildings change or view transforms
  useEffect(() => {
    if (solverRef.current) {
      solverRef.current.updateObstacles(transformedBuildings);
    }
  }, [transformedBuildings]);

  // Main animation / simulation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameCount = 0;

    const renderLoop = () => {
      const solver = solverRef.current;
      if (solver) {
        if (!isPaused) {
          solver.step(config, 0.22);
        }

        solver.renderToCanvas(ctx, canvas.width, canvas.height, config, transformedBuildings);

        frameCount++;
        // Update aerodynamic metrics every 15 frames (~4 times per second)
        if (frameCount % 15 === 0) {
          const metrics = solver.computeMetrics(config.windSpeed);
          onUpdateMetrics(metrics);
        }
      }

      animFrameRef.current = requestAnimationFrame(renderLoop);
    };

    animFrameRef.current = requestAnimationFrame(renderLoop);

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [config, isPaused, buildings, transformedBuildings]);

  // Handle canvas mouse move for probe
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const solver = solverRef.current;
    if (!canvas || !solver) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const normX = mouseX / rect.width;
    const normY = mouseY / rect.height;

    const p = solver.probe(normX, normY);
    setProbeData({
      visible: true,
      x: mouseX,
      y: mouseY,
      speed: p.speed,
      u: p.u,
      v: p.v,
      pressure: p.pressure,
      isSolid: p.isSolid,
      isTree: p.isTree,
    });
  };

  const handleMouseLeave = () => {
    setProbeData(prev => ({ ...prev, visible: false }));
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (embedded) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;

    if (activeTool === 'add_tree') {
      onAddTreeAt?.(normX, normY);
    } else if (activeTool === 'add_building') {
      onAddBuildingAt?.(normX, normY);
    } else if (activeTool === 'delete') {
      // Find building near click
      const found = buildings.find(b => {
        return b.points.some(pt => Math.hypot(pt.x - normX, pt.y - normY) < 0.08);
      });
      if (found) {
        onRemoveBuilding?.(found.id);
      }
    }
  };

  const getComfortDescription = (speed: number) => {
    if (speed < 4) return { text: 'Комфортно для отдыха / скамеек', color: 'text-emerald-400', badge: 'bg-emerald-500/20' };
    if (speed < 8) return { text: 'Приятная прогулочная зона', color: 'text-yellow-400', badge: 'bg-yellow-500/20' };
    if (speed < 12) return { text: 'Заметный ветер, дискомфорт', color: 'text-orange-400', badge: 'bg-orange-500/20' };
    return { text: 'Опасный ветровой тоннель (Вентури)', color: 'text-rose-400', badge: 'bg-rose-500/20' };
  };

  return (
    <div className={`relative bg-slate-950 ${embedded ? 'w-full h-full' : 'rounded-2xl border border-slate-800 shadow-2xl'} overflow-hidden flex flex-col w-full h-full`}>
      {/* Top Toolbar (only shown if not embedded in builder) */}
      {!embedded && (
        <div className="bg-slate-900/90 border-b border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400 mr-1 font-medium">Инструменты:</span>
            <button
              onClick={() => setActiveTool('inspect')}
              className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                activeTool === 'inspect'
                  ? 'bg-sky-500 text-white font-semibold'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <MousePointer className="w-3.5 h-3.5" />
              Зонд / Осмотр
            </button>

            <button
              onClick={() => onAddTreeAt && onAddTreeAt(0.5, 0.5)}
              className="px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 bg-slate-800 text-slate-300 hover:bg-slate-700 transition-all"
            >
              <Trees className="w-3.5 h-3.5 text-emerald-400" />
              + Ветрозащита
            </button>
          </div>
        </div>
      )}

      {/* Canvas Area */}
      <div className={`relative ${embedded ? 'w-full h-full' : 'aspect-square w-full max-w-[650px] mx-auto p-2'} select-none bg-slate-950 flex items-center justify-center`}>
        <canvas
          ref={canvasRef}
          width={800}
          height={800}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onClick={handleCanvasClick}
          className="w-full h-full block cursor-crosshair"
        />

        {/* Dynamic Probe Floating Tooltip */}
        {probeData.visible && (
          <div
            className="absolute pointer-events-none z-30 bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-xl p-2.5 shadow-2xl text-xs space-y-1 transform -translate-x-1/2 -translate-y-full -mt-3 min-w-[190px]"
            style={{ left: `${probeData.x}px`, top: `${probeData.y}px` }}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-1">
              <span className="font-semibold text-slate-200">
                {probeData.isSolid ? '🏢 Контур здания' : probeData.isTree ? '🌲 Лесополоса' : '💨 Ветровой поток'}
              </span>
              <span className="font-bold text-sky-400 text-sm">{probeData.speed} м/с</span>
            </div>

            {!probeData.isSolid && (
              <>
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Вектор (Vx, Vy):</span>
                  <span>{probeData.u}, {probeData.v}</span>
                </div>
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Давление P:</span>
                  <span>{probeData.pressure} Па</span>
                </div>
                <div className={`mt-1 text-[11px] font-medium px-1.5 py-0.5 rounded ${getComfortDescription(probeData.speed).badge} ${getComfortDescription(probeData.speed).color}`}>
                  {getComfortDescription(probeData.speed).text}
                </div>
              </>
            )}
          </div>
        )}

        {/* Bottom Legend Compact Bar */}
        <div className="absolute bottom-3 left-3 bg-slate-900/90 backdrop-blur-md rounded-xl px-3 py-1.5 border border-slate-800 flex items-center gap-3 text-xs z-10 pointer-events-none">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-400 font-medium">Аэродинамика:</span>
            <div className="w-24 h-2 rounded-full bg-gradient-to-r from-emerald-500 via-sky-400 via-amber-400 to-rose-500 border border-slate-700" />
            <span className="text-[10px] text-slate-300 font-mono font-bold">{config.windSpeed} м/с</span>
          </div>

          <div className="flex items-center gap-2.5 text-[10px]">
            <span className="flex items-center gap-1 text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              Штиль во дворе (&lt;4)
            </span>
            <span className="flex items-center gap-1 text-rose-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" />
              Вентури (&gt;15)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

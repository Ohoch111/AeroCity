import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Building,
  BuildingBlockTemplate,
  ComplexPresetTemplate,
  Point,
} from '../types';
import {
  BUILDING_BLOCK_CATALOG,
  COMPLEX_PRESET_TEMPLATES,
  getPolygonCenter,
  rotatePoints,
  translatePoints,
  clampPointsToDomain,
  duplicateBuilding,
  instantiateBlock,
} from '../data/buildingBlocksCatalog';
import { BlockPalette } from './BlockPalette';
import {
  RotateCw,
  RotateCcw,
  Copy,
  Trash2,
  Sliders,
  Sparkles,
  Layers,
  X,
  Compass,
  Move,
  Check,
  Palette,
  AlertTriangle,
  Info,
  Maximize,
  RefreshCw,
} from 'lucide-react';

export interface ComplexBuilderProps {
  buildings: Building[];
  onUpdateBuildings: (buildings: Building[]) => void;
  selectedBuildingId: string | null;
  onSelectBuilding: (id: string | null) => void;
  children?: React.ReactNode;
  onSelectPreset?: (template: ComplexPresetTemplate) => void;
  className?: string;
}

// Preset architectural color palette popular in modern Astana developments
const ASTANA_COLOR_SWATCHES = [
  { name: 'Жемчужный', hex: '#e2e8f0', border: '#cbd5e1' },
  { name: 'Травертин', hex: '#fef08a', border: '#facc15' },
  { name: 'Серый гранит', hex: '#64748b', border: '#94a3b8' },
  { name: 'Темный графит', hex: '#334155', border: '#475569' },
  { name: 'Ночной кобальт', hex: '#0f172a', border: '#1e293b' },
  { name: 'Астана-Скай', hex: '#38bdf8', border: '#0284c7' },
  { name: 'Хвойный зеленый', hex: '#22c55e', border: '#16a34a' },
  { name: 'Терракотовый', hex: '#f87171', border: '#ef4444' },
];

export const ComplexBuilder: React.FC<ComplexBuilderProps> = ({
  buildings,
  onUpdateBuildings,
  selectedBuildingId,
  onSelectBuilding,
  children,
  onSelectPreset,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Dragging and Rotating States
  const [isDragging, setIsDragging] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [hoveredBuildingId, setHoveredBuildingId] = useState<string | null>(null);

  // References for drag calculations to avoid stale state in mouse event listeners
  const dragStartRef = useRef<{
    startMouseX: number;
    startMouseY: number;
    initialPoints: Point[];
    buildingId: string;
  } | null>(null);

  const rotateStartRef = useRef<{
    centerX: number;
    centerY: number;
    startAngleRad: number;
    initialPoints: Point[];
    initialRotation: number;
    buildingId: string;
  } | null>(null);

  // Find currently selected building
  const selectedBuilding = useMemo(() => {
    return buildings.find(b => b.id === selectedBuildingId) || null;
  }, [buildings, selectedBuildingId]);

  // Bounding box & center calculations for selected building
  const selectedBBox = useMemo(() => {
    if (!selectedBuilding || !selectedBuilding.points || selectedBuilding.points.length === 0) {
      return null;
    }
    const xs = selectedBuilding.points.map(p => p.x);
    const ys = selectedBuilding.points.map(p => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const center = getPolygonCenter(selectedBuilding.points);

    return { minX, maxX, minY, maxY, center };
  }, [selectedBuilding]);

  // ==========================================
  // MOUSE DRAG & ROTATE HANDLERS
  // ==========================================

  // Start dragging a building
  const handleMouseDownBuilding = (e: React.MouseEvent, building: Building) => {
    e.stopPropagation();
    onSelectBuilding(building.id);

    dragStartRef.current = {
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      initialPoints: building.points.map(p => ({ ...p })),
      buildingId: building.id,
    };
    setIsDragging(true);
  };

  // Start rotating via rotation handle knob
  const handleMouseDownRotateHandle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!selectedBuilding || !selectedBBox || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const centerPxX = rect.left + selectedBBox.center.x * rect.width;
    const centerPxY = rect.top + selectedBBox.center.y * rect.height;

    const startAngleRad = Math.atan2(e.clientY - centerPxY, e.clientX - centerPxX);

    rotateStartRef.current = {
      centerX: selectedBBox.center.x,
      centerY: selectedBBox.center.y,
      startAngleRad,
      initialPoints: selectedBuilding.points.map(p => ({ ...p })),
      initialRotation: selectedBuilding.rotation || 0,
      buildingId: selectedBuilding.id,
    };
    setIsRotating(true);
  };

  // Global mousemove and mouseup listeners
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();

      // Handling block drag
      if (dragStartRef.current) {
        const { startMouseX, startMouseY, initialPoints, buildingId } = dragStartRef.current;
        const dx = (e.clientX - startMouseX) / rect.width;
        const dy = (e.clientY - startMouseY) / rect.height;

        const newPoints = clampPointsToDomain(translatePoints(initialPoints, dx, dy));

        onUpdateBuildings(
          buildings.map(b => (b.id === buildingId ? { ...b, points: newPoints } : b))
        );
      }

      // Handling rotation handle drag
      if (rotateStartRef.current) {
        const { centerX, centerY, startAngleRad, initialPoints, initialRotation, buildingId } =
          rotateStartRef.current;

        const centerPxX = rect.left + centerX * rect.width;
        const centerPxY = rect.top + centerY * rect.height;

        const currentAngleRad = Math.atan2(e.clientY - centerPxY, e.clientX - centerPxX);
        const deltaAngleDeg = Math.round(((currentAngleRad - startAngleRad) * 180) / Math.PI);

        // Snap to 5-degree increments
        const snappedDelta = Math.round(deltaAngleDeg / 5) * 5;
        const center = { x: centerX, y: centerY };
        const newPoints = clampPointsToDomain(rotatePoints(initialPoints, snappedDelta, center));
        const newRot = (((initialRotation + snappedDelta) % 360) + 360) % 360;

        onUpdateBuildings(
          buildings.map(b =>
            b.id === buildingId ? { ...b, points: newPoints, rotation: newRot } : b
          )
        );
      }
    };

    const handleMouseUp = () => {
      if (dragStartRef.current) {
        dragStartRef.current = null;
        setIsDragging(false);
      }
      if (rotateStartRef.current) {
        rotateStartRef.current = null;
        setIsRotating(false);
      }
    };

    if (isDragging || isRotating) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isRotating, buildings, onUpdateBuildings]);

  // ==========================================
  // BUTTON ACTIONS: ROTATE, DUPLICATE, DELETE
  // ==========================================

  const handleRotateBy = (deltaDeg: number) => {
    if (!selectedBuilding) return;
    const center = getPolygonCenter(selectedBuilding.points);
    const newPoints = clampPointsToDomain(rotatePoints(selectedBuilding.points, deltaDeg, center));
    const newRot = (((selectedBuilding.rotation || 0) + deltaDeg) % 360 + 360) % 360;

    onUpdateBuildings(
      buildings.map(b =>
        b.id === selectedBuilding.id ? { ...b, points: newPoints, rotation: newRot } : b
      )
    );
  };

  const handleDuplicate = () => {
    if (!selectedBuilding) return;
    const dup = duplicateBuilding(selectedBuilding, { x: 0.03, y: 0.03 });
    onUpdateBuildings([...buildings, dup]);
    onSelectBuilding(dup.id);
  };

  const handleDelete = () => {
    if (!selectedBuildingId) return;
    onUpdateBuildings(buildings.filter(b => b.id !== selectedBuildingId));
    onSelectBuilding(null);
  };

  const handleFloorsChange = (floors: number) => {
    if (!selectedBuilding) return;
    const height = floors * 3;
    onUpdateBuildings(
      buildings.map(b =>
        b.id === selectedBuilding.id ? { ...b, floors, height } : b
      )
    );
  };

  const handleColorChange = (color: string) => {
    if (!selectedBuilding) return;
    onUpdateBuildings(
      buildings.map(b => (b.id === selectedBuilding.id ? { ...b, color } : b))
    );
  };

  const handleClearCanvas = () => {
    if (buildings.length === 0) return;
    if (window.confirm('Очистить весь холст? Все размещённые корпуса будут удалены.')) {
      onUpdateBuildings([]);
      onSelectBuilding(null);
    }
  };

  const handleSelectTemplate = (template: ComplexPresetTemplate) => {
    onUpdateBuildings(template.buildings);
    onSelectBuilding(null);
    if (onSelectPreset) {
      onSelectPreset(template);
    }
  };

  const handleAddBlockFromPalette = (template: BuildingBlockTemplate) => {
    // Spawn near center with slight random offset
    const jitterX = (Math.random() - 0.5) * 0.12;
    const jitterY = (Math.random() - 0.5) * 0.12;
    const newBuilding = instantiateBlock(template, { x: 0.5 + jitterX, y: 0.5 + jitterY });
    onUpdateBuildings([...buildings, newBuilding]);
    onSelectBuilding(newBuilding.id);
  };

  // Drag and Drop from BlockPalette onto Canvas
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    let templateId = '';
    const jsonStr = e.dataTransfer.getData('application/json');
    if (jsonStr) {
      try {
        const parsed = JSON.parse(jsonStr);
        templateId = parsed.templateId;
      } catch {
        templateId = '';
      }
    }
    if (!templateId) {
      templateId = e.dataTransfer.getData('text/plain');
    }

    const template = BUILDING_BLOCK_CATALOG.find(t => t.id === templateId);
    if (template && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const dropX = Math.min(0.95, Math.max(0.05, (e.clientX - rect.left) / rect.width));
      const dropY = Math.min(0.95, Math.max(0.05, (e.clientY - rect.top) / rect.height));

      const newBuilding = instantiateBlock(template, { x: dropX, y: dropY });
      onUpdateBuildings([...buildings, newBuilding]);
      onSelectBuilding(newBuilding.id);
    }
  };

  // Calculation of total complex stats
  const complexStats = useMemo(() => {
    const totalBlocks = buildings.length;
    const maxFloors = buildings.reduce((max, b) => Math.max(max, b.floors || 0), 0);
    const residentialCount = buildings.filter(b => b.type === 'residential').length;
    const greenCount = buildings.filter(b => b.type === 'windbreak_trees').length;
    return { totalBlocks, maxFloors, residentialCount, greenCount };
  }, [buildings]);

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      {/* ==========================================
          TOP BAR: 1-Click Templates & Quick Actions
          ========================================== */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 shadow-lg flex flex-wrap items-center justify-between gap-3">
        {/* Templates Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Типовые ЖК:
          </span>
          {COMPLEX_PRESET_TEMPLATES.map(preset => (
            <button
              key={preset.id}
              onClick={() => handleSelectTemplate(preset)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 hover:border-sky-500/50 transition-all flex items-center gap-1.5 shadow-sm"
              title={`${preset.nameRu}: ${preset.description}`}
            >
              <span>{preset.name}</span>
            </button>
          ))}
        </div>

        {/* Clear & Stats */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400 px-2 py-0.5 rounded bg-slate-950 border border-slate-800 hidden sm:inline-block">
            Корпусов: <strong className="text-slate-200">{complexStats.totalBlocks}</strong>
            {complexStats.maxFloors > 0 && ` • До ${complexStats.maxFloors} эт.`}
          </span>
          <button
            onClick={handleClearCanvas}
            disabled={buildings.length === 0}
            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 border border-rose-500/30 transition-all flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Очистить все здания на холсте"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Очистить холст
          </button>
        </div>
      </div>

      {/* ==========================================
          CANVAS AREA WITH INTERACTIVE SVG OVERLAY
          ========================================== */}
      <div
        ref={containerRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={e => {
          // Only deselect when clicking on empty background, not when clicking buildings or handles
          if (
            e.target === containerRef.current ||
            (e.target as HTMLElement).tagName === 'CANVAS' ||
            (e.target as SVGElement).tagName === 'svg'
          ) {
            onSelectBuilding(null);
          }
        }}
        className={`relative aspect-square w-full max-w-[650px] mx-auto select-none rounded-2xl border transition-all overflow-hidden bg-slate-950 flex items-center justify-center shadow-2xl ${
          isDragOver
            ? 'border-sky-400 ring-4 ring-sky-500/20 bg-sky-950/20'
            : 'border-slate-800 hover:border-slate-700'
        }`}
      >
        {/* Child Simulation Canvas (FluidSolver / Navier-Stokes) */}
        {children ? (
          children
        ) : (
          /* Standalone Blueprint Background if no child provided */
          <div className="w-full h-full relative flex items-center justify-center bg-slate-950">
            <svg className="w-full h-full absolute inset-0 opacity-20">
              <defs>
                <pattern id="builder-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#38bdf8" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#builder-grid)" />
            </svg>
            <div className="text-center text-xs text-slate-500 z-0 pointer-events-none">
              Перетащите блок из каталога ниже
            </div>
          </div>
        )}

        {/* Drop zone indicator outline */}
        {isDragOver && (
          <div className="absolute inset-2 border-2 border-dashed border-sky-400 rounded-xl pointer-events-none z-30 flex items-center justify-center bg-sky-500/10">
            <span className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold shadow-lg flex items-center gap-1.5">
              Отпустите мышь для размещения корпуса
            </span>
          </div>
        )}

        {/* ==========================================
            SVG INTERACTION OVERLAY (1000 x 1000 space)
            ========================================== */}
        <svg
          viewBox="0 0 1000 1000"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          {/* Architectural North Arrow Indicator */}
          <g transform="translate(950, 45)" className="pointer-events-none">
            <circle r="18" fill="#0f172a" fillOpacity="0.75" stroke="#334155" strokeWidth="1.5" />
            <polygon points="0,-12 -5,4 0,0 5,4" fill="#38bdf8" />
            <polygon points="0,0 -5,4 0,12 5,4" fill="#64748b" />
            <text x="0" y="-14" textAnchor="middle" fill="#38bdf8" fontSize="9" fontWeight="bold">С</text>
          </g>

          {/* Render all buildings for interaction */}
          {buildings.map(b => {
            if (!b.points || b.points.length < 3) return null;

            const isSelected = selectedBuildingId === b.id;
            const isHovered = hoveredBuildingId === b.id;
            const isTree = b.type === 'windbreak_trees';
            const isAmenity = b.type === 'amenity';

            const ptsString = b.points
              .map(p => `${(p.x * 1000).toFixed(1)},${(p.y * 1000).toFixed(1)}`)
              .join(' ');

            const center = getPolygonCenter(b.points);
            const cx = center.x * 1000;
            const cy = center.y * 1000;

            return (
              <g
                key={b.id}
                className="pointer-events-auto cursor-pointer"
                onClick={e => {
                  e.stopPropagation();
                  onSelectBuilding(b.id);
                }}
              >
                {/* 1. Crisp 2D Architectural Drop Shadow (Offset Blueprint Shadow) */}
                {!isTree && (
                  <polygon
                    points={ptsString}
                    transform="translate(4, 5)"
                    fill="rgba(0, 0, 0, 0.45)"
                    className="pointer-events-none"
                  />
                )}

                {/* 2. Main 2D Building Footprint Polygon */}
                <polygon
                  points={ptsString}
                  fill={
                    isTree
                      ? 'rgba(34, 197, 94, 0.35)'
                      : isAmenity
                      ? 'rgba(249, 115, 22, 0.35)'
                      : b.color || '#e2e8f0'
                  }
                  fillOpacity={
                    isSelected
                      ? 1
                      : isHovered
                      ? 0.95
                      : isTree
                      ? 0.45
                      : isAmenity
                      ? 0.65
                      : 0.9
                  }
                  stroke={
                    isSelected
                      ? '#38bdf8'
                      : isHovered
                      ? '#60a5fa'
                      : isTree
                      ? '#22c55e'
                      : isAmenity
                      ? '#f97316'
                      : '#1e293b'
                  }
                  strokeWidth={isSelected ? 3.5 : isHovered ? 2.5 : 2}
                  strokeDasharray={isTree ? '5,4' : undefined}
                  className="transition-all"
                  style={{
                    cursor: isDragging && isSelected ? 'grabbing' : 'grab',
                  }}
                  onMouseDown={e => handleMouseDownBuilding(e, b)}
                  onClick={e => {
                    e.stopPropagation();
                    onSelectBuilding(b.id);
                  }}
                  onMouseEnter={() => setHoveredBuildingId(b.id)}
                  onMouseLeave={() => setHoveredBuildingId(null)}
                />

                {/* 3. Architectural 2D Inner Inset Bevel (Only for buildings) */}
                {!isTree && !isAmenity && (
                  <polygon
                    points={ptsString}
                    transform={`translate(${cx * 0.04}, ${cy * 0.04}) scale(0.92)`}
                    transform-origin={`${cx} ${cy}`}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.25)"
                    strokeWidth="1"
                    className="pointer-events-none"
                  />
                )}

                {/* 4. Compact 2D Architectural Badge (Floor Count / Type Pill - Zero overlapping!) */}
                <g
                  transform={`translate(${cx}, ${cy})`}
                  className="pointer-events-none"
                >
                  <rect
                    x="-22"
                    y="-9"
                    width="44"
                    height="18"
                    rx="4"
                    fill={isSelected ? '#0284c7' : '#0f172a'}
                    fillOpacity="0.88"
                    stroke={isSelected ? '#38bdf8' : '#334155'}
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {isTree
                      ? '🌲 ВП'
                      : isAmenity
                      ? '⚽ ЗО'
                      : `${b.floors || Math.round((b.height || 36) / 3)} эт`}
                  </text>
                </g>

                {/* 5. Full Hover Name Tooltip (Only on hover or selection) */}
                {(isHovered || isSelected) && (
                  <g
                    transform={`translate(${cx}, ${cy - 24})`}
                    className="pointer-events-none animate-fade-in"
                  >
                    <rect
                      x={-(Math.max(b.name.length * 3.8 + 16, 40))}
                      y="-11"
                      width={Math.max(b.name.length * 7.6 + 32, 80)}
                      height="22"
                      rx="6"
                      fill="#0f172a"
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                      className="shadow-xl"
                    />
                    <text
                      x="0"
                      y="4"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      {b.name}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Render Active Selection Handles & Rotation Knob */}
          {selectedBuilding && selectedBBox && (
            <g className="pointer-events-none">
              {/* Bounding box dashed outline */}
              <rect
                x={selectedBBox.minX * 1000 - 8}
                y={selectedBBox.minY * 1000 - 8}
                width={(selectedBBox.maxX - selectedBBox.minX) * 1000 + 16}
                height={(selectedBBox.maxY - selectedBBox.minY) * 1000 + 16}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeDasharray="6,4"
                rx="6"
              />

              {/* Polygon Vertex Dots */}
              {selectedBuilding.points.map((pt, idx) => (
                <circle
                  key={idx}
                  cx={pt.x * 1000}
                  cy={pt.y * 1000}
                  r="4"
                  fill="#ffffff"
                  stroke="#0284c7"
                  strokeWidth="2"
                />
              ))}

              {/* Center Anchor Point */}
              <circle
                cx={selectedBBox.center.x * 1000}
                cy={selectedBBox.center.y * 1000}
                r="4.5"
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="1.5"
              />

              {/* Rotation Arm Line */}
              <line
                x1={selectedBBox.center.x * 1000}
                y1={selectedBBox.minY * 1000 - 8}
                x2={selectedBBox.center.x * 1000}
                y2={selectedBBox.minY * 1000 - 45}
                stroke="#38bdf8"
                strokeWidth="2"
                strokeDasharray="3,3"
              />

              {/* Interactive Rotation Knob */}
              <g
                transform={`translate(${selectedBBox.center.x * 1000}, ${
                  selectedBBox.minY * 1000 - 45
                })`}
                className="pointer-events-auto"
                style={{ cursor: isRotating ? 'grabbing' : 'grab' }}
                onMouseDown={handleMouseDownRotateHandle}
              >
                <circle
                  r="14"
                  fill="#0284c7"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                  className="hover:fill-sky-400 transition-colors drop-shadow-md"
                />
                {/* Circular rotate arrows icon inside knob */}
                <path
                  d="M -5 -3 A 6 6 0 1 1 5 -3 M 5 -7 L 5 -2 L 1 -3"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              {/* Angle Badge while rotating */}
              {(isRotating || selectedBuilding.rotation) && (
                <g
                  transform={`translate(${selectedBBox.center.x * 1000}, ${
                    selectedBBox.minY * 1000 - 72
                  })`}
                >
                  <rect
                    x="-24"
                    y="-10"
                    width="48"
                    height="20"
                    rx="4"
                    fill="#0f172a"
                    stroke="#38bdf8"
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#38bdf8"
                    fontSize="11"
                    fontWeight="bold"
                  >
                    {Math.round(selectedBuilding.rotation || 0)}°
                  </text>
                </g>
              )}
            </g>
          )}
        </svg>

        {/* Selected Building Quick Badge in Canvas Corner */}
        {selectedBuilding && (
          <div className="absolute top-3 left-3 bg-slate-900/90 border border-slate-700/80 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-200 z-30 pointer-events-none flex items-center gap-1.5 shadow-lg">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse" />
            <span className="truncate max-w-[200px]">{selectedBuilding.name}</span>
          </div>
        )}
      </div>

      {/* ==========================================
          SELECTED BLOCK INSPECTOR & MANIPULATION TOOLS
          ========================================== */}
      {selectedBuilding ? (
        <div
          onClick={e => e.stopPropagation()}
          className="bg-slate-900/95 border border-sky-500/40 rounded-2xl p-4 shadow-xl flex flex-col gap-3.5 transition-all"
        >
          {/* Top row: Name & Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-sky-500/20 text-sky-400 rounded-lg">
                <Sliders className="w-4 h-4" />
              </span>
              <div>
                <h4 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                  {selectedBuilding.name}
                </h4>
                <p className="text-[10px] text-slate-400">
                  Тип: {selectedBuilding.type} • Угол поворота:{' '}
                  {Math.round(selectedBuilding.rotation || 0)}°
                </p>
              </div>
            </div>

            {/* Quick Action Buttons: Duplicate, Delete, Deselect */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleDuplicate}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1 transition-all border border-slate-700/60"
                title="Дублировать выбранный корпус"
              >
                <Copy className="w-3.5 h-3.5 text-sky-400" />
                Копия
              </button>
              <button
                onClick={handleDelete}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 hover:text-rose-200 text-xs font-medium flex items-center gap-1 transition-all border border-rose-500/40"
                title="Удалить выбранный корпус"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Удалить
              </button>
              <button
                onClick={() => onSelectBuilding(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-all border border-slate-700/60"
                title="Снять выделение"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Middle Row: Rotation Snaps & Floors / Height Slider */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Rotation Controls: -45°, +45°, 90°, 180° */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold text-slate-400 flex items-center justify-between">
                <span>Вращение здания</span>
                <span className="text-sky-400 font-mono">
                  {Math.round(selectedBuilding.rotation || 0)}°
                </span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleRotateBy(-45)}
                  className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 border border-slate-700/80 transition-all"
                  title="Повернуть против часовой стрелки на 45°"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
                  -45°
                </button>
                <button
                  onClick={() => handleRotateBy(45)}
                  className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 border border-slate-700/80 transition-all"
                  title="Повернуть по часовой стрелке на 45°"
                >
                  <RotateCw className="w-3.5 h-3.5 text-sky-400" />
                  +45°
                </button>
                <button
                  onClick={() => handleRotateBy(90)}
                  className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 border border-slate-700/80 transition-all"
                  title="Повернуть на 90°"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-sky-400" />
                  90°
                </button>
                <button
                  onClick={() => handleRotateBy(180)}
                  className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 border border-slate-700/80 transition-all"
                  title="Развернуть на 180°"
                >
                  180°
                </button>
              </div>
            </div>

            {/* Height / Floors Slider */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                <span>Этажность / Высота здания</span>
                <span className="text-emerald-400 font-mono">
                  {selectedBuilding.floors || Math.round((selectedBuilding.height || 36) / 3)} эт. (
                  {(selectedBuilding.floors ||
                    Math.round((selectedBuilding.height || 36) / 3)) * 3}{' '}
                  м)
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-slate-500 font-mono">1 эт</span>
                <input
                  type="range"
                  min="1"
                  max="45"
                  step="1"
                  value={
                    selectedBuilding.floors ||
                    Math.round((selectedBuilding.height || 36) / 3)
                  }
                  onChange={e => handleFloorsChange(Number(e.target.value))}
                  className="flex-1 h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                />
                <span className="text-[10px] text-slate-500 font-mono">45 эт</span>
              </div>
            </div>
          </div>

          {/* Bottom Row: Color Swatches */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
              <Palette className="w-3.5 h-3.5 text-slate-400" />
              Цвет фасада:
            </span>
            <div className="flex items-center gap-2">
              {ASTANA_COLOR_SWATCHES.map(swatch => {
                const isActive = (selectedBuilding.color || '').toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    onClick={() => handleColorChange(swatch.hex)}
                    style={{ backgroundColor: swatch.hex }}
                    className={`w-5 h-5 rounded-full border transition-all flex items-center justify-center ${
                      isActive
                        ? 'ring-2 ring-sky-400 scale-125 border-white'
                        : 'border-slate-600 hover:scale-110'
                    }`}
                    title={swatch.name}
                  >
                    {isActive && <Check className="w-3 h-3 text-slate-900 stroke-[3]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Empty selection tip banner */
        <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Move className="w-3.5 h-3.5 text-sky-400" />
            <span>
              Кликните на здание на холсте для вращения и настройки, или перетащите блок из каталога.
            </span>
          </div>
          <span className="text-[11px] text-slate-500 hidden md:inline">
            Shift + Drag для точного поворота
          </span>
        </div>
      )}

      {/* ==========================================
          BLOCK PALETTE (Toolbar with Categories & Drag-and-Drop)
          ========================================== */}
      <BlockPalette
        onAddBlock={handleAddBlockFromPalette}
        onSelectTemplate={handleSelectTemplate}
      />
    </div>
  );
};

import React, { useState, useMemo } from 'react';
import {
  BuildingBlockTemplate,
  BlockCategory,
  ComplexPresetTemplate,
  Point,
} from '../types';
import {
  BLOCK_CATEGORIES,
  BUILDING_BLOCK_CATALOG,
  COMPLEX_PRESET_TEMPLATES,
  getSvgPolygonString,
} from '../data/buildingBlocksCatalog';
import {
  Square,
  CornerDownRight,
  Maximize2,
  Building2,
  Circle,
  DoorOpen,
  Trees,
  Gamepad2,
  Plus,
  GripVertical,
  Compass,
  Wind,
  Layers,
  AlertTriangle,
  Info,
  Sparkles,
  Search,
} from 'lucide-react';

export interface BlockPaletteProps {
  onAddBlock: (template: BuildingBlockTemplate) => void;
  onSelectTemplate?: (template: ComplexPresetTemplate) => void;
  className?: string;
}

// Icon mapping helper
const getCategoryIcon = (iconName: string) => {
  switch (iconName) {
    case 'Square':
      return <Square className="w-3.5 h-3.5" />;
    case 'CornerDownRight':
      return <CornerDownRight className="w-3.5 h-3.5" />;
    case 'Maximize2':
      return <Maximize2 className="w-3.5 h-3.5" />;
    case 'Building2':
      return <Building2 className="w-3.5 h-3.5" />;
    case 'Circle':
      return <Circle className="w-3.5 h-3.5" />;
    case 'DoorOpen':
      return <DoorOpen className="w-3.5 h-3.5" />;
    case 'Trees':
      return <Trees className="w-3.5 h-3.5" />;
    case 'Gamepad2':
      return <Gamepad2 className="w-3.5 h-3.5" />;
    default:
      return <Layers className="w-3.5 h-3.5" />;
  }
};

/**
 * Render a normalized SVG polygon centered and fitted within an 80x80 viewBox
 */
const BlockSvgPreview: React.FC<{
  points: Point[];
  color: string;
  type: string;
  size?: number;
}> = ({ points, color, type, size = 64 }) => {
  const normalizedPoints = useMemo(() => {
    if (!points || points.length === 0) return '';
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const spanX = maxX - minX || 0.1;
    const spanY = maxY - minY || 0.1;
    const maxSpan = Math.max(spanX, spanY);

    // Fit inside 70% of the viewBox [15, 85]
    const scale = 70 / maxSpan;
    const offsetX = 50 - ((minX + maxX) / 2) * scale;
    const offsetY = 50 - ((minY + maxY) / 2) * scale;

    return points
      .map(p => `${(p.x * scale + offsetX).toFixed(1)},${(p.y * scale + offsetY).toFixed(1)}`)
      .join(' ');
  }, [points]);

  const isTree = type === 'windbreak_trees';
  const isDeflector = type === 'deflector';
  const isAmenity = type === 'amenity';

  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center bg-slate-950/80 rounded-lg border border-slate-800/80 overflow-hidden shrink-0 group-hover:border-sky-500/50 transition-colors"
    >
      {/* Subtle blueprint grid */}
      <svg className="absolute inset-0 w-full h-full opacity-15 pointer-events-none">
        <defs>
          <pattern id="palette-grid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#38bdf8" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#palette-grid)" />
      </svg>

      <svg viewBox="0 0 100 100" className="w-full h-full p-1 z-10">
        <polygon
          points={normalizedPoints}
          fill={color}
          fillOpacity={isTree ? 0.6 : isAmenity ? 0.75 : 0.85}
          stroke={isTree ? '#4ade80' : isDeflector ? '#38bdf8' : '#cbd5e1'}
          strokeWidth={isTree ? 2 : 2.5}
          strokeDasharray={isTree ? '4,3' : undefined}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

export const BlockPalette: React.FC<BlockPaletteProps> = ({
  onAddBlock,
  onSelectTemplate,
  className = '',
}) => {
  const [activeTab, setActiveTab] = useState<'blocks' | 'templates'>('blocks');
  const [selectedCategory, setSelectedCategory] = useState<BlockCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Filtered blocks based on category and search query
  const filteredBlocks = useMemo(() => {
    return BUILDING_BLOCK_CATALOG.filter(b => {
      const matchesCategory =
        selectedCategory === 'all' || b.category === selectedCategory;
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        b.name.toLowerCase().includes(query) ||
        (b.nameRu && b.nameRu.toLowerCase().includes(query)) ||
        b.description.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const handleDragStart = (e: React.DragEvent, template: BuildingBlockTemplate) => {
    e.dataTransfer.setData('text/plain', template.id);
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({ type: 'astana-building-block', templateId: template.id })
    );
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div
      className={`bg-slate-900/95 border border-slate-800 rounded-2xl shadow-xl flex flex-col overflow-hidden ${className}`}
    >
      {/* Header with Switcher: Blocks Catalog vs Astana Templates */}
      <div className="p-3 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 p-0.5 bg-slate-900 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('blocks')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'blocks'
                ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Блоки ЖК ({BUILDING_BLOCK_CATALOG.length})
          </button>
          <button
            onClick={() => setActiveTab('templates')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'templates'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            Шаблоны Астаны ({COMPLEX_PRESET_TEMPLATES.length})
          </button>
        </div>

        {/* Quick Search */}
        {activeTab === 'blocks' && (
          <div className="relative max-w-[200px] w-full">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Поиск блоков..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-2 py-1 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
        )}
      </div>

      {activeTab === 'blocks' ? (
        <>
          {/* Categories Horizontal Scroll / Pills */}
          <div className="px-3 py-2 bg-slate-950/40 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                selectedCategory === 'all'
                  ? 'bg-slate-700 text-white font-semibold'
                  : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
              }`}
            >
              Все блоки
            </button>
            {BLOCK_CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-sky-500 text-white font-semibold shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
                }`}
                title={cat.descriptionRu}
              >
                {getCategoryIcon(cat.icon)}
                {cat.labelRu}
              </button>
            ))}
          </div>

          {/* Cards Grid */}
          <div className="p-3 overflow-y-auto max-h-[380px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredBlocks.map(template => {
              const floors =
                template.defaultFloors ||
                Math.round(template.defaultHeight / 3);
              const isTree = template.type === 'windbreak_trees';
              const isAmenity = template.type === 'amenity';
              const isDeflector = template.type === 'deflector';

              let heightBadge = `${floors} эт. (${template.defaultHeight}м)`;
              if (isTree) heightBadge = `Лесополоса • ${template.defaultHeight}м`;
              else if (isDeflector) heightBadge = `Экран • ${template.defaultHeight}м`;
              else if (isAmenity) heightBadge = `Зона двора • ${template.defaultHeight}м`;

              return (
                <div
                  key={template.id}
                  draggable
                  onDragStart={e => handleDragStart(e, template)}
                  className="group relative bg-slate-950/60 hover:bg-slate-800/60 border border-slate-800/90 hover:border-sky-500/50 rounded-xl p-2.5 flex items-center gap-2.5 transition-all cursor-grab active:cursor-grabbing select-none"
                >
                  <BlockSvgPreview
                    points={template.defaultPoints}
                    color={template.color}
                    type={template.type}
                    size={58}
                  />

                  <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <h4
                          className="text-xs font-bold text-slate-200 truncate group-hover:text-sky-300 transition-colors"
                          title={template.name}
                        >
                          {template.name}
                        </h4>
                        <span className="text-[10px] text-slate-500 opacity-60 group-hover:opacity-100 flex items-center">
                          <GripVertical className="w-3 h-3" />
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5" title={template.description}>
                        {template.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2">
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                        {heightBadge}
                      </span>
                      <button
                        onClick={() => onAddBlock(template)}
                        className="px-2 py-0.5 rounded-md bg-sky-500/20 hover:bg-sky-500 text-sky-300 hover:text-white text-[11px] font-semibold flex items-center gap-1 transition-all"
                        title="Добавить блок на холст (или перетащите мышью)"
                      >
                        <Plus className="w-3 h-3" />
                        Добавить
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredBlocks.length === 0 && (
              <div className="col-span-full py-8 text-center text-xs text-slate-500">
                Блоки не найдены. Попробуйте изменить фильтр или запрос поиска.
              </div>
            )}
          </div>
        </>
      ) : (
        /* Templates Tab: 1-click Astana Complex Presets */
        <div className="p-3 overflow-y-auto max-h-[380px] grid grid-cols-1 md:grid-cols-2 gap-3">
          {COMPLEX_PRESET_TEMPLATES.map(preset => {
            const riskColors = {
              critical: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
              high: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
              medium: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
            };

            const riskLabels = {
              critical: 'Критический ветровой риск',
              high: 'Высокий риск продувания',
              medium: 'Умеренная ветрозащита',
            };

            return (
              <div
                key={preset.id}
                className="bg-slate-950/70 hover:bg-slate-800/50 border border-slate-800/90 hover:border-indigo-500/50 rounded-xl p-3 flex flex-col justify-between transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-200">
                        {preset.name}
                      </h4>
                      {preset.district && (
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {preset.district}
                        </p>
                      )}
                    </div>
                    <span
                      className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${
                        riskColors[preset.windRisk]
                      }`}
                    >
                      {riskLabels[preset.windRisk]}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 mt-2 line-clamp-2">
                    {preset.description}
                  </p>

                  <div className="mt-2 p-2 bg-slate-900/90 rounded-lg border border-slate-800/60 flex items-start gap-1.5 text-[10px] text-slate-300">
                    <Wind className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{preset.aerodynamicNotes}</span>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-800/70 flex items-center justify-between text-xs">
                  <span className="text-[10px] text-slate-400">
                    {preset.buildings.length} объектов • Ветер {preset.defaultWind.speed} м/с ({preset.defaultWind.direction}°)
                  </span>
                  <button
                    onClick={() => onSelectTemplate && onSelectTemplate(preset)}
                    className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-all shadow-sm shadow-indigo-600/30"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Загрузить ЖК
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Palette Footer Help Note */}
      <div className="px-3 py-2 bg-slate-950 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-sky-400" />
          Перетащите любой блок мышью на холст или нажмите «Добавить»
        </span>
        <span className="text-slate-400 text-[10px]">
          Астана: нормы СП РК 2.04-01-2017
        </span>
      </div>
    </div>
  );
};

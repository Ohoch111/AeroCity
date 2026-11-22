import React from 'react';
import { ASTANA_PRESETS } from '../data/astanaPresets';
import { AstanaPreset } from '../types';
import { Building2, Wind } from 'lucide-react';

interface PresetSelectorProps {
  activePresetId?: string;
  onSelectPreset: (preset: AstanaPreset) => void;
}

export const PresetSelector: React.FC<PresetSelectorProps> = ({ activePresetId, onSelectPreset }) => {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
      <span className="text-xs text-slate-400 font-medium shrink-0 flex items-center gap-1.5 mr-1">
        <Building2 className="w-3.5 h-3.5 text-sky-400" />
        Быстрый выбор ЖК:
      </span>

      {ASTANA_PRESETS.map(preset => {
        const isSelected = activePresetId === preset.id;
        return (
          <button
            key={preset.id}
            onClick={() => onSelectPreset(preset)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all border flex items-center gap-1.5 shrink-0 ${
              isSelected
                ? 'bg-sky-500/20 border-sky-400 text-sky-300 shadow-sm'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <span>{preset.name}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                preset.windRisk === 'critical' ? 'bg-rose-500' : 'bg-amber-400'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
};

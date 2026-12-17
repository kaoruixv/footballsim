import React, { useState } from 'react';
import { X, Upload, Calendar } from 'lucide-react';
import { SCENARIO_PRESETS } from '../data/scenarios';
import { ScenarioPreset } from '../types';
import { createCustomYearState } from '../engine/worldBuilder';

interface ScenarioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectScenario: (preset: ScenarioPreset) => void;
  onStartCustomYear: (year: number, all211Immediate: boolean) => void;
  onImportJson: (file: File) => void;
}

const QUICK_YEARS = [1904, 1910, 1930, 1957, 1966, 1986, 1998, 2004, 2014, 2018, 2022, 2024, 2026];

export const ScenarioModal: React.FC<ScenarioModalProps> = ({
  isOpen,
  onClose,
  onSelectScenario,
  onStartCustomYear,
  onImportJson,
}) => {
  const [customYear, setCustomYear] = useState<number>(1974);
  const [all211Immediate, setAll211Immediate] = useState<boolean>(false);

  if (!isOpen) return null;

  const clampedYear = Math.max(1904, Math.min(2027, customYear || 1974));
  const effectiveAll211 = clampedYear >= 1993 && all211Immediate;
  const previewState = createCustomYearState(clampedYear, { all211Immediate: effectiveAll211 });
  const previewCount = Object.values(previewState.nations).filter((n) => n.active).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-[#2a3147] bg-[#181c2b] p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between border-b border-[#2a3147] pb-3">
          <div>
            <h2 className="text-lg font-extrabold text-white">
              Choose Any Starting Year or Scenario
            </h2>
            <p className="text-xs text-[#8c95b2]">
              Start in any FIFA-era year (1904–2027) with historically accurate associations &amp;
              borders, or pick a curated preset.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1.5 text-[#8c95b2] hover:bg-[#20263a] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 rounded-md border border-[#7c5cff]/40 bg-[#141724] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#9b82ff]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                Custom Start Year (FIFA Era: 1904–2027)
              </h3>
            </div>
            <span className="rounded bg-[#20263a] px-2 py-0.5 font-mono-num text-xs font-bold text-emerald-300">
              {previewCount} active nations in {clampedYear}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              type="number"
              min={1904}
              max={2027}
              value={customYear}
              onChange={(e) => setCustomYear(Number(e.target.value))}
              className="w-24 rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 font-mono-num text-sm font-bold text-white focus:border-[#7c5cff] focus:outline-none"
            />
            <input
              type="range"
              min={1904}
              max={2027}
              value={clampedYear}
              onChange={(e) => setCustomYear(Number(e.target.value))}
              className="min-w-[160px] flex-1 accent-[#7c5cff]"
            />
            <button
              onClick={() => {
                onStartCustomYear(clampedYear, effectiveAll211);
                onClose();
              }}
              className="rounded-md bg-[#7c5cff] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#8d70ff]"
            >
              Launch {clampedYear}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {QUICK_YEARS.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setCustomYear(y)}
                  className={`rounded px-2 py-1 font-mono-num text-[11px] font-semibold transition ${
                    customYear === y
                      ? 'bg-[#7c5cff] text-white'
                      : 'bg-[#181c2b] text-[#8c95b2] hover:text-white'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>

            {clampedYear >= 1993 ? (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#c3cbe0]">
                <input
                  type="checkbox"
                  checked={all211Immediate}
                  onChange={(e) => setAll211Immediate(e.target.checked)}
                  className="accent-[#7c5cff]"
                />
                Use All 211 Modern Nations Immediately
              </label>
            ) : (
              <span className="text-[11px] text-[#8c95b2]">
                Historical borders enforced before 1993
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => {
                onSelectScenario(preset);
                onClose();
              }}
              className="group flex flex-col items-start rounded-md border border-[#2a3147] bg-[#141724] p-3.5 text-left transition hover:border-[#7c5cff]"
            >
              <div className="flex w-full items-center justify-between">
                <span className="rounded bg-[#20263a] px-2 py-0.5 font-mono-num text-xs font-bold text-[#c5b8ff]">
                  {preset.startYear}
                </span>
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                  {preset.badge}
                </span>
              </div>
              <h3 className="mt-2 text-sm font-bold text-white group-hover:text-[#c5b8ff]">
                {preset.name}
              </h3>
              <p className="mt-0.5 text-xs font-medium text-[#c3cbe0]">{preset.subtitle}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#8c95b2]">
                {preset.description}
              </p>
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#2a3147] pt-3">
          <p className="text-xs text-[#8c95b2]">Have a saved Chronicle Pitch JSON file?</p>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-md border border-[#2a3147] bg-[#20263a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2a3147]">
            <Upload className="h-3.5 w-3.5" />
            Import Save (.json)
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportJson(file);
                  onClose();
                }
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
};

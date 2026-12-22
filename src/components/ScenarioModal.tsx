import {Modal} from './Modal';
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

  const clampedYear = Math.max(1904, Math.min(2027, Math.trunc(customYear) || 1974));
  const effectiveAll211 = clampedYear >= 1993 && all211Immediate;
  const previewState = createCustomYearState(clampedYear, { all211Immediate: effectiveAll211 });
  const previewCount = Object.values(previewState.nations).filter((n) => n.active).length;

  return (
    <Modal title="Scenarios" onClose={onClose}>
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-line bg-surface p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between border-b border-line pb-3">
          <div>
            <h2 className="text-lg font-extrabold text-heading">
              Choose Any Starting Year or Scenario
            </h2>
            <p className="text-xs text-muted">
              Start in any FIFA-era year (1904–2027) with historically accurate associations &amp;
              borders, or pick a curated preset.
            </p>
          </div>
          <button
            aria-label="Close scenarios" onClick={onClose}
            className="rounded p-1.5 text-muted hover:bg-raised hover:text-heading"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 rounded-md border border-accent/40 bg-inset p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-accent-ink" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-heading">
                Custom Start Year (FIFA Era: 1904–2027)
              </h3>
            </div>
            <span className="rounded bg-raised px-2 py-0.5 font-mono-num text-xs font-bold text-emerald-ink">
              {previewCount} active nations in {clampedYear}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              type="number" aria-label="Scenario year"
              min={1904}
              max={2027}
              value={customYear}
              onChange={(e) => setCustomYear(Number(e.target.value))}
              className="w-24 rounded-md border border-line bg-canvas px-3 py-1.5 font-mono-num text-sm font-bold text-heading focus:border-accent focus:outline-none"
            />
            <input
              type="range" aria-label="Scenario year slider"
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
              className="rounded-md bg-accent px-4 py-2 text-xs font-bold text-white transition hover:bg-accent-hover"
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
                      ? 'bg-accent text-white'
                      : 'bg-surface text-muted hover:text-heading'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>

            {clampedYear >= 1993 ? (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={all211Immediate}
                  onChange={(e) => setAll211Immediate(e.target.checked)}
                  className="accent-[#7c5cff]"
                />
                Use All 211 Modern Nations Immediately
              </label>
            ) : (
              <span className="text-[11px] text-muted">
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
              className="group flex flex-col items-start rounded-md border border-line bg-inset p-3.5 text-left transition hover:border-accent"
            >
              <div className="flex w-full items-center justify-between">
                <span className="rounded bg-raised px-2 py-0.5 font-mono-num text-xs font-bold text-accent-ink">
                  {preset.startYear}
                </span>
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-ink">
                  {preset.badge}
                </span>
              </div>
              <h3 className="mt-2 text-sm font-bold text-heading group-hover:text-accent-ink">
                {preset.name}
              </h3>
              <p className="mt-0.5 text-xs font-medium text-ink">{preset.subtitle}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                {preset.description}
              </p>
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <p className="text-xs text-muted">Have a saved Chronicle Pitch JSON file?</p>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-raised px-3 py-1.5 text-xs font-semibold text-heading hover:bg-raised">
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
    </Modal>
  );
};

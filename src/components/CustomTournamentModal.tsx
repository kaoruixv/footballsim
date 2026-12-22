import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Globe2,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import {
  Confederation,
  CustomTournamentTemplate,
  Nation,
  TournamentSize,
} from '../types';
import { NationFlag } from './NationFlag';

export const CUSTOM_TEMPLATES_STORAGE_KEY = 'chronicle_pitch_custom_templates_v1';

const ALL_CONFS: Confederation[] = [
  'UEFA',
  'CONMEBOL',
  'CONCACAF',
  'CAF',
  'AFC',
  'OFC',
];

const CUSTOM_SIZES: TournamentSize[] = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128];

export const STARTER_CUSTOM_TEMPLATES: CustomTournamentTemplate[] = [
  {
    id: 'starter_wc_96',
    name: '96-Team Expanded World Cup',
    shortLabel: 'WC96',
    teamCount: 96,
    finalsFormat: 'STANDARD_GROUPS',
    groupSize: 4,
    eligibilityMode: 'ALL_FIFA',
    hasQualifications: true,
    hostMode: 'AUTO_VOTE',
    cycleYears: 4,
    firstYear: 2026,
    enabled: true,
  },
  {
    id: 'starter_ko_128',
    name: '128-Team Global Knockout Cup',
    shortLabel: 'GKO',
    teamCount: 128,
    finalsFormat: 'STRAIGHT_KNOCKOUT',
    eligibilityMode: 'ALL_FIFA',
    hasQualifications: true,
    hostMode: 'AUTO_VOTE',
    cycleYears: 4,
    firstYear: 2026,
    enabled: true,
  },
  {
    id: 'starter_panam_24',
    name: 'Pan-American Championship',
    shortLabel: 'PANAM',
    teamCount: 24,
    finalsFormat: 'STANDARD_GROUPS',
    groupSize: 4,
    eligibilityMode: 'CONFEDERATIONS',
    allowedConfederations: ['CONMEBOL', 'CONCACAF'],
    hasQualifications: true,
    hostMode: 'AUTO_VOTE',
    cycleYears: 4,
    firstYear: 2026,
    enabled: true,
  },
  {
    id: 'starter_afro_asian_32',
    name: 'Afro-Asian Nations Championship',
    shortLabel: 'AFAS',
    teamCount: 32,
    finalsFormat: 'STANDARD_GROUPS',
    groupSize: 4,
    eligibilityMode: 'CONFEDERATIONS',
    allowedConfederations: ['CAF', 'AFC'],
    hasQualifications: true,
    hostMode: 'AUTO_VOTE',
    cycleYears: 4,
    firstYear: 2026,
    enabled: true,
  },
];

export function loadGlobalCustomTemplates(): CustomTournamentTemplate[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGlobalCustomTemplates(templates: CustomTournamentTemplate[]): void {
  try {
    localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
  } catch {
    // ignore quota errors
  }
}

interface CustomTournamentModalProps {
  open: boolean;
  currentYear: number;
  nations: Record<string, Nation>;
  savedTemplates: CustomTournamentTemplate[];
  initialCustomNationIds?: string[];
  onClose: () => void;
  onLaunchTemplate: (template: CustomTournamentTemplate) => void;
  onSaveTemplate: (template: CustomTournamentTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
  onToggleTemplateEnabled: (templateId: string) => void;
}

export const CustomTournamentModal: React.FC<CustomTournamentModalProps> = ({
  open,
  currentYear,
  nations,
  savedTemplates,
  initialCustomNationIds,
  onClose,
  onLaunchTemplate,
  onSaveTemplate,
  onDeleteTemplate,
  onToggleTemplateEnabled,
}) => {
  const [tab, setTab] = useState<'BUILDER' | 'LIBRARY'>('BUILDER');
  const [name, setName] = useState('Global Super Cup');
  const [shortLabel, setShortLabel] = useState('GSC');
  const [teamCount, setTeamCount] = useState<TournamentSize>(96);
  const [finalsFormat, setFinalsFormat] = useState<'STANDARD_GROUPS' | 'STRAIGHT_KNOCKOUT' | 'SWISS_LEAGUE'>('STANDARD_GROUPS');
  const [groupSize, setGroupSize] = useState<3 | 4 | 6 | 8>(4);
  const [eligibilityMode, setEligibilityMode] = useState<'ALL_FIFA' | 'CONFEDERATIONS' | 'CUSTOM_NATIONS'>('ALL_FIFA');
  const [allowedConfs, setAllowedConfs] = useState<Confederation[]>(['UEFA', 'CONMEBOL']);
  const [customNationIds, setCustomNationIds] = useState<string[]>([]);
  const [nationSearch, setNationSearch] = useState('');
  const [affectRatings, setAffectRatings] = useState(false);
  const [hasQualifications, setHasQualifications] = useState(true);
  const [useCustomConfSlots, setUseCustomConfSlots] = useState(false);
  const [confSlots, setConfSlots] = useState<Partial<Record<Confederation, number>>>({});
  const [hostMode, setHostMode] = useState<'AUTO_VOTE' | 'MANUAL'>('AUTO_VOTE');
  const [manualHostId, setManualHostId] = useState('');
  const [cycleYears, setCycleYears] = useState<number | null>(4);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialCustomNationIds && initialCustomNationIds.length > 0) {
      setEligibilityMode('CUSTOM_NATIONS');
      setCustomNationIds(initialCustomNationIds);
      setTab('BUILDER');
    }
  }, [open, initialCustomNationIds]);

  const activeNations = useMemo(
    () =>
      Object.values(nations)
        .filter((n) => n.active && n.id !== 'great_britain')
        .sort((a, b) => b.elo - a.elo),
    [nations]
  );

  const filteredNations = useMemo(() => {
    const q = nationSearch.trim().toLowerCase();
    if (!q) return activeNations.slice(0, 60);
    return activeNations
      .filter((n) => n.name.toLowerCase().includes(q) || n.code.toLowerCase().includes(q))
      .slice(0, 60);
  }, [activeNations, nationSearch]);

  const poolCount = useMemo(() => {
    if (eligibilityMode === 'ALL_FIFA') return activeNations.length;
    if (eligibilityMode === 'CONFEDERATIONS') {
      const set = new Set(allowedConfs);
      return activeNations.filter((n) => set.has(n.confederation)).length;
    }
    return customNationIds.length;
  }, [eligibilityMode, activeNations, allowedConfs, customNationIds]);

  const validGroupSizes = useMemo(() => {
    return ([3, 4, 6, 8] as const).filter((gs) => teamCount >= gs * 2 && teamCount % gs === 0);
  }, [teamCount]);

  if (!open) return null;

  const buildDraftTemplate = (): CustomTournamentTemplate => ({
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Custom Tournament',
    shortLabel: (shortLabel.trim().toUpperCase() || 'CUST').slice(0, 6),
    teamCount,
    finalsFormat,
    groupSize: finalsFormat === 'STANDARD_GROUPS' ? (validGroupSizes.includes(groupSize) ? groupSize : validGroupSizes[0] ?? 4) : undefined,
    eligibilityMode,
    allowedConfederations: eligibilityMode === 'CONFEDERATIONS' ? allowedConfs : undefined,
    customNationIds: eligibilityMode === 'CUSTOM_NATIONS' ? customNationIds : undefined,
    affectRatings,
    hasQualifications,
    confederationSlots: useCustomConfSlots ? confSlots : undefined,
    hostMode,
    manualHostIds: hostMode === 'MANUAL' && manualHostId ? [manualHostId] : undefined,
    cycleYears,
    firstYear: currentYear,
    enabled: true,
  });

  const loadIntoBuilder = (tpl: CustomTournamentTemplate) => {
    setName(tpl.name);
    setShortLabel(tpl.shortLabel);
    setTeamCount(tpl.teamCount);
    setFinalsFormat(tpl.finalsFormat);
    setGroupSize(tpl.groupSize ?? 4);
    setEligibilityMode(tpl.eligibilityMode);
    setAllowedConfs(tpl.allowedConfederations ?? ['UEFA', 'CONMEBOL']);
    setCustomNationIds(tpl.customNationIds ?? []);
    setAffectRatings(tpl.affectRatings === true);
    setHasQualifications(tpl.hasQualifications);
    setUseCustomConfSlots(Boolean(tpl.confederationSlots));
    setConfSlots(tpl.confederationSlots ?? {});
    setHostMode(tpl.hostMode);
    setManualHostId(tpl.manualHostIds?.[0] ?? '');
    setCycleYears(tpl.cycleYears);
    setTab('BUILDER');
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(savedTemplates, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chronicle_pitch_templates_${currentYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File) => {
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt);
      const arr: CustomTournamentTemplate[] = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of arr) {
        if (item && item.name && item.teamCount) {
          onSaveTemplate({
            ...item,
            id: item.id || `imported_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            firstYear: item.firstYear || currentYear,
            enabled: item.enabled ?? true,
          });
        }
      }
      setImportError(null);
    } catch {
      setImportError('Invalid template JSON file.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#2a3147] bg-[#141724] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2a3147] bg-[#181c2b] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7c5cff]/20 text-[#b49eff]">
              <Trophy className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Custom Tournament &amp; Template Builder (Up to 128 Teams)
              </h2>
              <p className="text-[11px] text-[#8c95b2]">
                Design 4–128 team cups, custom confederation qualifiers, Swiss leagues, or recurring calendar competitions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#8c95b2] hover:bg-[#23293d] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[#23293d] bg-[#121521] px-5 py-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('BUILDER')}
              className={`rounded px-3 py-1 text-xs font-bold transition ${
                tab === 'BUILDER' ? 'bg-[#7c5cff] text-white' : 'text-[#8c95b2] hover:text-white'
              }`}
            >
              Template Builder
            </button>
            <button
              type="button"
              onClick={() => setTab('LIBRARY')}
              className={`rounded px-3 py-1 text-xs font-bold transition ${
                tab === 'LIBRARY' ? 'bg-[#7c5cff] text-white' : 'text-[#8c95b2] hover:text-white'
              }`}
            >
              Saved &amp; Starter Templates ({savedTemplates.length + STARTER_CUSTOM_TEMPLATES.length})
            </button>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1 rounded border border-[#2a3147] bg-[#181c2b] px-2.5 py-1 font-semibold text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white"
            >
              <Download className="h-3 w-3" />
              Export JSON
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#2a3147] bg-[#181c2b] px-2.5 py-1 font-semibold text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white">
              <Upload className="h-3 w-3" />
              Import JSON
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportJson(f);
                }}
              />
            </label>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {importError && (
            <div className="mb-3 rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {importError}
            </div>
          )}

          {tab === 'BUILDER' ? (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-4">
                <div className="md:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold text-[#8c95b2]">
                    Tournament Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 text-xs font-semibold text-white focus:border-[#7c5cff] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#8c95b2]">
                    Short Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={shortLabel}
                    onChange={(e) => setShortLabel(e.target.value.toUpperCase())}
                    className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 font-mono-num text-xs font-bold uppercase text-white focus:border-[#7c5cff] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#8c95b2]">
                    Finals Team Count
                  </label>
                  <select
                    value={teamCount}
                    onChange={(e) => setTeamCount(Number(e.target.value) as TournamentSize)}
                    className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] px-2.5 py-1.5 font-mono-num text-xs font-bold text-white focus:border-[#7c5cff] focus:outline-none"
                  >
                    {CUSTOM_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz} Teams
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#8c95b2]">
                    Finals Format
                  </label>
                  <select
                    value={finalsFormat}
                    onChange={(e) =>
                      setFinalsFormat(
                        e.target.value as 'STANDARD_GROUPS' | 'STRAIGHT_KNOCKOUT' | 'SWISS_LEAGUE'
                      )
                    }
                    className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <option value="STANDARD_GROUPS">Group Stage + Knockouts</option>
                    <option value="STRAIGHT_KNOCKOUT">Straight Knockout (Up to R128)</option>
                    <option value="SWISS_LEAGUE">Swiss League Phase + Knockouts</option>
                  </select>
                </div>

                {finalsFormat === 'STANDARD_GROUPS' && (
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#8c95b2]">
                      Teams per Group
                    </label>
                    <select
                      value={validGroupSizes.includes(groupSize) ? groupSize : validGroupSizes[0] ?? 4}
                      onChange={(e) => setGroupSize(Number(e.target.value) as 3 | 4 | 6 | 8)}
                      className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] px-2.5 py-1.5 text-xs font-semibold text-white"
                    >
                      {(validGroupSizes.length > 0 ? validGroupSizes : [4]).map((gs) => (
                        <option key={gs} value={gs}>
                          {gs} per Group ({Math.round(teamCount / gs)} Groups)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#8c95b2]">
                    Calendar Recurrence
                  </label>
                  <select
                    value={cycleYears === null ? 'ONCE' : String(cycleYears)}
                    onChange={(e) =>
                      setCycleYears(e.target.value === 'ONCE' ? null : Number(e.target.value))
                    }
                    className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <option value="ONCE">One-Off Cup (Launch Only)</option>
                    <option value="2">Every 2 Years (from {currentYear})</option>
                    <option value="3">Every 3 Years (from {currentYear})</option>
                    <option value="4">Every 4 Years (from {currentYear})</option>
                  </select>
                </div>
              </div>

              <div className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Globe2 className="h-3.5 w-3.5 text-sky-400" />
                    Participant Pool ({poolCount} Eligible Active Nations)
                  </div>
                  <div className="flex gap-1.5">
                    {(
                      [
                        ['ALL_FIFA', 'All FIFA'],
                        ['CONFEDERATIONS', 'Confederations'],
                        ['CUSTOM_NATIONS', 'Custom Nations'],
                      ] as const
                    ).map(([mode, lbl]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setEligibilityMode(mode)}
                        className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                          eligibilityMode === mode
                            ? 'bg-[#7c5cff] text-white'
                            : 'bg-[#141724] text-[#8c95b2] hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {eligibilityMode === 'CONFEDERATIONS' && (
                  <div className="flex flex-wrap gap-2">
                    {ALL_CONFS.map((c) => {
                      const on = allowedConfs.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            setAllowedConfs((prev) =>
                              on ? prev.filter((x) => x !== c) : [...prev, c]
                            )
                          }
                          className={`rounded border px-3 py-1 text-xs font-bold transition ${
                            on
                              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                              : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                )}

                {eligibilityMode === 'CUSTOM_NATIONS' && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#707999]" />
                        <input
                          type="text"
                          placeholder="Search active nations..."
                          value={nationSearch}
                          onChange={(e) => setNationSearch(e.target.value)}
                          className="w-full rounded border border-[#2a3147] bg-[#0f1119] py-1.5 pl-8 pr-3 text-xs text-white"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setCustomNationIds(activeNations.slice(0, teamCount).map((n) => n.id))}
                        className="rounded border border-[#2a3147] bg-[#141724] px-2.5 py-1.5 text-[11px] font-semibold text-[#c3cbe0] hover:text-white"
                      >
                        Top {teamCount}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomNationIds([])}
                        className="rounded border border-[#2a3147] bg-[#141724] px-2.5 py-1.5 text-[11px] font-semibold text-[#8c95b2] hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="flex max-h-36 flex-wrap gap-1 overflow-y-auto rounded border border-[#23293d] bg-[#0f1119] p-2">
                      {filteredNations.map((n) => {
                        const sel = customNationIds.includes(n.id);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() =>
                              setCustomNationIds((prev) =>
                                sel ? prev.filter((id) => id !== n.id) : [...prev, n.id]
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] ${
                              sel
                                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                                : 'border-[#2a3147] bg-[#141724] text-[#8c95b2] hover:text-white'
                            }`}
                          >
                            <NationFlag nation={n} year={currentYear} size="xs" />
                            <span>{n.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-3.5 space-y-2.5">
                  <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
                    <span>Run Qualification Campaign (if pool &gt; Finals size)</span>
                    <input
                      type="checkbox"
                      checked={hasQualifications}
                      onChange={(e) => setHasQualifications(e.target.checked)}
                      className="h-4 w-4 accent-[#7c5cff]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold text-white">
                    Count results toward national Elo, prestige and title totals
                    <input type="checkbox" checked={affectRatings} onChange={e=>setAffectRatings(e.target.checked)} />
                  </label>
                  {hasQualifications && eligibilityMode !== 'CUSTOM_NATIONS' && (
                    <div className="space-y-2 border-t border-[#23293d] pt-2">
                      <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#c3cbe0]">
                        <input
                          type="checkbox"
                          checked={useCustomConfSlots}
                          onChange={(e) => setUseCustomConfSlots(e.target.checked)}
                          className="accent-[#7c5cff]"
                        />
                        Manual Confederation Direct Slots (auto-balanced if unchecked)
                      </label>
                      {useCustomConfSlots && (
                        <div className="grid grid-cols-3 gap-1.5">
                          {ALL_CONFS.map((c) => (
                            <div key={c} className="flex items-center justify-between rounded border border-[#2a3147] bg-[#0f1119] px-2 py-1 text-[10px]">
                              <span className="font-bold text-[#8c95b2]">{c}</span>
                              <input
                                type="number"
                                min={0}
                                max={64}
                                value={confSlots[c] ?? 0}
                                onChange={(e) =>
                                  setConfSlots((prev) => ({
                                    ...prev,
                                    [c]: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                className="w-10 bg-transparent text-right font-mono-num font-bold text-white focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-white">Host Selection</div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setHostMode('AUTO_VOTE')}
                      className={`flex-1 rounded border py-1.5 text-[11px] font-bold ${
                        hostMode === 'AUTO_VOTE'
                          ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-white'
                          : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
                      }`}
                    >
                      Automatic Congress Vote
                    </button>
                    <button
                      type="button"
                      onClick={() => setHostMode('MANUAL')}
                      className={`flex-1 rounded border py-1.5 text-[11px] font-bold ${
                        hostMode === 'MANUAL'
                          ? 'border-[#7c5cff] bg-[#7c5cff]/20 text-white'
                          : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
                      }`}
                    >
                      Manual Host
                    </button>
                  </div>
                  {hostMode === 'MANUAL' && (
                    <select
                      value={manualHostId}
                      onChange={(e) => setManualHostId(e.target.value)}
                      className="w-full rounded border border-[#2a3147] bg-[#0f1119] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">Select Host Nation...</option>
                      {activeNations.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name} ({n.confederation})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#8c95b2]">
                  Your Saved Templates ({savedTemplates.length})
                </div>
                {savedTemplates.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#2a3147] bg-[#181c2b]/40 p-4 text-center text-xs text-[#707999]">
                    No saved templates yet. Build one or load a starter template below!
                  </div>
                ) : (
                  <div className="grid gap-2.5 md:grid-cols-2">
                    {savedTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="flex flex-col justify-between rounded-lg border border-[#2a3147] bg-[#181c2b] p-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white">{tpl.name}</span>
                            <span className="rounded bg-[#7c5cff]/20 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#c7b8ff]">
                              {tpl.teamCount}T
                            </span>
                          </div>
                          <div className="mt-1 text-[10px] text-[#8c95b2]">
                            {tpl.finalsFormat.replace(/_/g, ' ')} ·{' '}
                            {tpl.cycleYears ? `Every ${tpl.cycleYears}y` : 'One-Off'} ·{' '}
                            {tpl.hasQualifications ? 'Qualifiers ON' : 'Direct Finals'}
                          </div>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onLaunchTemplate(tpl);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            Launch
                          </button>
                          <button
                            type="button"
                            onClick={() => loadIntoBuilder(tpl)}
                            className="rounded border border-[#2a3147] bg-[#141724] px-2 py-1 text-[11px] font-semibold text-[#c3cbe0] hover:text-white"
                          >
                            Edit
                          </button>
                          {tpl.cycleYears !== null && (
                            <button
                              type="button"
                              onClick={() => onToggleTemplateEnabled(tpl.id)}
                              className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                                tpl.enabled
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                                  : 'border-[#2a3147] bg-[#141724] text-[#707999]'
                              }`}
                            >
                              {tpl.enabled ? 'Calendar ON' : 'Calendar OFF'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteTemplate(tpl.id)}
                            className="ml-auto rounded p-1 text-[#707999] hover:bg-rose-500/15 hover:text-rose-300"
                            title="Delete Template"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Starter Templates (96T / 128T &amp; Regional Cups)
                </div>
                <div className="grid gap-2.5 md:grid-cols-2">
                  {STARTER_CUSTOM_TEMPLATES.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="flex flex-col justify-between rounded-lg border border-[#2a3147] bg-[#181c2b] p-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{tpl.name}</span>
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-300">
                            {tpl.teamCount}T
                          </span>
                        </div>
                        <div className="mt-1 text-[10px] text-[#8c95b2]">
                          {tpl.finalsFormat.replace(/_/g, ' ')} · {tpl.eligibilityMode.replace(/_/g, ' ')}
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onLaunchTemplate({ ...tpl, firstYear: currentYear });
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          Launch Now
                        </button>
                        <button
                          type="button"
                          onClick={() => loadIntoBuilder({ ...tpl, firstYear: currentYear })}
                          className="rounded border border-[#2a3147] bg-[#141724] px-2.5 py-1 text-[11px] font-semibold text-[#c3cbe0] hover:text-white"
                        >
                          Customize
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {tab === 'BUILDER' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2a3147] bg-[#181c2b] px-5 py-3">
            <span className="text-[11px] text-[#8c95b2]">
              {poolCount < 4
                ? 'Select at least 4 active nations.'
                : `${Math.min(teamCount, poolCount)} Finals teams · ${
                    hasQualifications && poolCount > teamCount ? 'With Qualifiers' : 'Direct Finals'
                  }`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={poolCount < 4}
                onClick={() => {
                  const tpl = buildDraftTemplate();
                  onSaveTemplate(tpl);
                  setTab('LIBRARY');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2a3147] bg-[#141724] px-3 py-1.5 text-xs font-bold text-[#c3cbe0] hover:border-[#7c5cff] hover:text-white disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Save to Calendar &amp; Library
              </button>
              <button
                type="button"
                disabled={poolCount < 4}
                onClick={() => {
                  const tpl = buildDraftTemplate();
                  onLaunchTemplate(tpl);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
              >
                <Calendar className="h-3.5 w-3.5" />
                Launch Now ({currentYear})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

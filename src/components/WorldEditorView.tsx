import React, { useState } from 'react';
import {
  Globe2,
  GitMerge,
  PlusCircle,
  Zap,
  Search,
  Power,
  Play,
  Sparkles,
  Users,
  Unlock,
} from 'lucide-react';
import { Confederation, GeopoliticalEvent, Nation, TimelineState } from '../types';
import { getEffectiveConfederation } from '../engine/simulator';
import { emptyTitles } from '../data/nations';
import { NationFlag } from './NationFlag';

interface WorldEditorViewProps {
  state: TimelineState;
  onToggleEvent: (eventId: string) => void;
  onTriggerEventNow: (eventId: string) => void;
  onToggleNationActive: (nationId: string) => void;
  onUpdateNationElo: (nationId: string, elo: number) => void;
  onMergeNations: (
    targetIds: string[],
    name: string,
    code: string,
    colors: [string, string],
    confederation: Confederation
  ) => void;
  onCreateCustomNation: (nation: {
    name: string;
    code: string;
    colors: [string, string];
    confederation: Confederation;
    elo: number;
    attackBias: number;
    defenseBias: number;
  }) => void;
  onTriggerQuickWhatIf: (
    type: 'ELO_SHIFT' | 'BAN_NATION',
    targetId: string,
    title: string,
    description: string,
    eloDelta?: number
  ) => void;
  onInspectNation: (nationId: string) => void;
  onToggleAutoJoinFifa: () => void;
  onToggleWw2Effect: () => void;
  onActivateAll211: () => void;
  onUnbanNation: (nationId: string) => void;
}

export const WorldEditorView: React.FC<WorldEditorViewProps> = ({
  state,
  onToggleEvent,
  onTriggerEventNow,
  onToggleNationActive,
  onUpdateNationElo,
  onMergeNations,
  onCreateCustomNation,
  onTriggerQuickWhatIf,
  onInspectNation,
  onToggleAutoJoinFifa,
  onToggleWw2Effect,
  onActivateAll211,
  onUnbanNation,
}) => {
  const [search, setSearch] = useState('');
  const [confFilter, setConfFilter] = useState<Confederation | 'ALL' | 'HIST'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'FUTURE'>('ALL');

  const [mergeSelected, setMergeSelected] = useState<string[]>([]);
  const [mergeName, setMergeName] = useState('');
  const [mergeCode, setMergeCode] = useState('');
  const [mergeColor1, setMergeColor1] = useState('#7c5cff');
  const [mergeColor2, setMergeColor2] = useState('#141724');
  const [mergeConf, setMergeConf] = useState<Confederation>('UEFA');

  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newColor1, setNewColor1] = useState('#10b981');
  const [newColor2, setNewColor2] = useState('#0f172a');
  const [newConf, setNewConf] = useState<Confederation>('UEFA');
  const [newElo, setNewElo] = useState(1820);

  const [whatIfTarget, setWhatIfTarget] = useState('');
  const [whatIfKind, setWhatIfKind] = useState<'GOLDEN' | 'COLLAPSE' | 'BAN'>('GOLDEN');
  const [whatIfNote, setWhatIfNote] = useState('');
  const [confirmEventId, setConfirmEventId] = useState<string | null>(null);

  const getEventPrecondition = (ev: (typeof state.events)[number]): { canTrigger: boolean; reason?: string } => {
    if (ev.triggered) return { canTrigger: false };
    if (
      (ev.type === 'DISSOLVE' || ev.type === 'MERGE' || ev.type === 'ELO_SHIFT' || ev.type === 'BAN_NATION' || ev.type === 'UNBAN_NATION') &&
      ev.targetIds &&
      ev.targetIds.length > 0
    ) {
      const anyTargetActive = ev.targetIds.some((id) => state.nations[id]?.active);
      if (!anyTargetActive) {
        const missingName = state.nations[ev.targetIds[0]]?.name ?? ev.targetIds[0];
        return { canTrigger: false, reason: `Requires active ${missingName}` };
      }
    }
    return { canTrigger: true };
  };

  const allNations = Object.values(state.nations).sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return b.elo - a.elo;
  });

  const activeNations = allNations.filter((n) => n.active);
  const fifaCount = allNations.filter((n) => !n.isHistorical).length;

  const filteredNations = allNations.filter((n) => {
    const matchesSearch =
      n.name.toLowerCase().includes(search.toLowerCase()) ||
      n.code.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (confFilter === 'HIST' && !n.isHistorical) return false;
    if (
      confFilter !== 'ALL' &&
      confFilter !== 'HIST' &&
      getEffectiveConfederation(n, state.currentYear) !== confFilter
    ) {
      return false;
    }
    if (statusFilter === 'ACTIVE' && !n.active) return false;
    if (statusFilter === 'FUTURE' && (n.active || n.isHistorical)) return false;
    return true;
  });

  const toggleMergeSelect = (id: string) => {
    setMergeSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleMergeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mergeSelected.length < 2 || !mergeName.trim()) return;
    onMergeNations(
      mergeSelected,
      mergeName.trim(),
      (mergeCode.trim() || mergeName.trim().slice(0, 3)).toUpperCase(),
      [mergeColor1, mergeColor2],
      mergeConf
    );
    setMergeSelected([]);
    setMergeName('');
    setMergeCode('');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateCustomNation({
      name: newName.trim(),
      code: (newCode.trim() || newName.trim().slice(0, 3)).toUpperCase(),
      colors: [newColor1, newColor2],
      confederation: newConf,
      elo: Math.max(1150, Math.min(2150, newElo)),
      attackBias: 4,
      defenseBias: 4,
    });
    setNewName('');
    setNewCode('');
  };

  const handleQuickWhatIf = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = whatIfTarget || activeNations[0]?.id;
    if (!targetId) return;
    const nat = state.nations[targetId];
    if (!nat) return;

    if (whatIfKind === 'GOLDEN') {
      onTriggerQuickWhatIf(
        'ELO_SHIFT',
        targetId,
        `Golden Generation: ${nat.name}`,
        whatIfNote.trim() ||
          `A once-in-a-century wave of world-class talent transforms ${nat.name} (+110 Elo).`,
        110
      );
    } else if (whatIfKind === 'COLLAPSE') {
      onTriggerQuickWhatIf(
        'ELO_SHIFT',
        targetId,
        `Footballing Crisis in ${nat.name}`,
        whatIfNote.trim() ||
          `Domestic turmoil and generational decline hit ${nat.name} (-100 Elo).`,
        -100
      );
    } else {
      onTriggerQuickWhatIf(
        'BAN_NATION',
        targetId,
        `${nat.name} Banned / Boycotts International Play`,
        whatIfNote.trim() ||
          `${nat.name} are suspended from international tournaments for 4 years.`
      );
    }
    setWhatIfNote('');
  };

  const previewMergeNation: Nation = {
    id: 'custom_preview_merge',
    name: mergeName || 'Superstate',
    code: (mergeCode || mergeName.slice(0, 3) || 'UNI').toUpperCase(),
    flag: '',
    colors: [mergeColor1, mergeColor2],
    confederation: mergeConf,
    elo: 1800,
    attackBias: 0,
    defenseBias: 0,
    active: true,
    fifaJoinYear: state.currentYear,
    namePool: 'BRITISH',
    titles: emptyTitles(),
  };

  const previewNewNation: Nation = {
    ...previewMergeNation,
    id: 'custom_preview_new',
    name: newName || 'New Nation',
    code: (newCode || newName.slice(0, 3) || 'NEW').toUpperCase(),
    colors: [newColor1, newColor2],
    confederation: newConf,
  };

  return (
    <div className="space-y-4 p-4 lg:p-5">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
        <div>
          <h2 className="text-sm font-bold text-white">
            FIFA Affiliation Engine ({activeNations.length} Active / {fifaCount} FIFA Members +{' '}
            {allNations.length - fifaCount} Historical States)
          </h2>
          <p className="text-xs text-[#8c95b2]">
            Associations join automatically in their real FIFA affiliation year unless covered by an
            active multi-nation federation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onToggleAutoJoinFifa}
            className={`rounded-md border px-3 py-1.5 text-xs font-bold transition ${
              state.settings.autoJoinByFifaYear
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
            }`}
          >
            Auto-Join by FIFA Year: {state.settings.autoJoinByFifaYear ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={onToggleWw2Effect}
            className={`rounded-md border px-3 py-1.5 text-xs font-bold transition ${
              !state.settings.ignoreWw2Pause
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
            }`}
            title="Toggle whether World War II (1940–1946) suspends World Cups & Olympics"
          >
            {state.settings.ignoreWw2Pause ? 'WWII Match Ban: OFF (1940–46 Open)' : 'WWII Match Ban: ON'}
          </button>
          <button
            onClick={onActivateAll211}
            className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
          >
            <Unlock className="h-3.5 w-3.5" />
            Unlock All 211 FIFA Nations
          </button>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-12">
        <section className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-4 lg:col-span-7">
          <div className="mb-2.5 flex items-center justify-between border-b border-[#2a3147] pb-2">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white">Geopolitical Timeline Events</h2>
            </div>
            <span className="text-[11px] text-[#8c95b2]">Toggle history ON or OFF</span>
          </div>

          <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
            {state.events.length === 0 && (
              <p className="py-6 text-center text-xs text-[#707999]">
                No pre-scheduled events remaining after {state.currentYear}.
              </p>
            )}
            {state.events
              .slice()
              .sort((a, b) => a.year - b.year)
              .map((ev: GeopoliticalEvent) => (
                <div
                  key={ev.id}
                  className={`flex items-start justify-between gap-3 rounded-md border p-2.5 ${
                    ev.triggered
                      ? 'border-[#23293d] bg-[#141724]/50 opacity-55'
                      : ev.enabled
                        ? 'border-amber-500/30 bg-[#1c1b29]'
                        : 'border-[#2a3147] bg-[#141724]'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs font-bold text-amber-300">
                        {ev.year}
                      </span>
                      <span className="text-xs font-bold text-white">{ev.title}</span>
                      {ev.triggered && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                          HAPPENED
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#8c95b2]">{ev.description}</p>
                  </div>

                  {!ev.triggered && (() => {
                    const pre = getEventPrecondition(ev);
                    const isConfirming = confirmEventId === ev.id;
                    return (
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onToggleEvent(ev.id)}
                          className={`rounded px-2 py-1 text-[11px] font-bold transition ${
                            ev.enabled
                              ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                              : 'bg-[#20263a] text-[#8c95b2] hover:text-white'
                          }`}
                        >
                          {ev.enabled ? 'ON' : 'OFF'}
                        </button>
                        {isConfirming ? (
                          <>
                            <button
                              onClick={() => {
                                onTriggerEventNow(ev.id);
                                setConfirmEventId(null);
                              }}
                              className="rounded border border-amber-400 bg-amber-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-amber-400"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setConfirmEventId(null)}
                              className="rounded border border-[#2a3147] bg-[#141724] px-2 py-1 text-[10px] font-semibold text-[#8c95b2] hover:text-white"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            disabled={!pre.canTrigger}
                            onClick={() => setConfirmEventId(ev.id)}
                            title={pre.reason ?? 'Trigger right now'}
                            className="rounded border border-[#2a3147] bg-[#20263a] p-1 text-amber-300 hover:bg-[#2a3147] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Play className="h-3 w-3 fill-current" />
                          </button>
                        )}
                      </div>
                      {!pre.canTrigger && pre.reason && (
                        <span className="text-[9px] font-semibold text-rose-300/90">
                          {pre.reason}
                        </span>
                      )}
                    </div>
                    );
                  })()}
                </div>
              ))}
          </div>
        </section>

        <section className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-4 lg:col-span-5">
          <div className="mb-3 flex items-center gap-2 border-b border-[#2a3147] pb-2">
            <Sparkles className="h-4 w-4 text-[#9b82ff]" />
            <h2 className="text-sm font-bold text-white">Trigger Instant What-If</h2>
          </div>

          <form onSubmit={handleQuickWhatIf} className="space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#8c95b2]">
                Target Nation
              </label>
              <select
                value={whatIfTarget || activeNations[0]?.id || ''}
                onChange={(e) => setWhatIfTarget(e.target.value)}
                className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-2 text-xs text-white"
              >
                {activeNations.map((n) => (
                  <option key={n.id} value={n.id}>
                    [{n.code}] {n.name} (Elo {n.elo})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setWhatIfKind('GOLDEN')}
                className={`rounded-md border py-2 text-xs font-bold ${
                  whatIfKind === 'GOLDEN'
                    ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                    : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
                }`}
              >
                +110 Golden Era
              </button>
              <button
                type="button"
                onClick={() => setWhatIfKind('COLLAPSE')}
                className={`rounded-md border py-2 text-xs font-bold ${
                  whatIfKind === 'COLLAPSE'
                    ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                    : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
                }`}
              >
                -100 Slump
              </button>
              <button
                type="button"
                onClick={() => setWhatIfKind('BAN')}
                className={`rounded-md border py-2 text-xs font-bold ${
                  whatIfKind === 'BAN'
                    ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                    : 'border-[#2a3147] bg-[#141724] text-[#8c95b2]'
                }`}
              >
                4-Yr Ban
              </button>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#8c95b2]">
                Custom Chronicle Headline (optional)
              </label>
              <input
                type="text"
                value={whatIfNote}
                onChange={(e) => setWhatIfNote(e.target.value)}
                placeholder="e.g. Golden generation emerges..."
                className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-2 text-xs text-white placeholder-[#4e5672] focus:border-[#7c5cff] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-[#7c5cff] py-2 text-xs font-bold text-white transition hover:bg-[#8d70ff]"
            >
              Apply to {state.currentYear} Timeline
            </button>
          </form>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitMerge className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-bold text-white">Merge Nations (Form Superstate)</h2>
            </div>
            <NationFlag nation={previewMergeNation} size="md" />
          </div>
          <p className="mb-2.5 text-xs text-[#8c95b2]">
            Select 2+ active nations to merge. The new union inherits all real players from its
            constituents.
          </p>

          <form onSubmit={handleMergeSubmit} className="space-y-2.5">
            <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto rounded-md border border-[#2a3147] bg-[#0f1119] p-2">
              {activeNations.map((n) => {
                const selected = mergeSelected.includes(n.id);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => toggleMergeSelect(n.id)}
                    className={`flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold transition ${
                      selected
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-[#2a3147] bg-[#181c2b] text-[#8c95b2] hover:text-white'
                    }`}
                  >
                    <NationFlag nation={n} year={state.currentYear} size="xs" />
                    <span>{n.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-5 gap-2">
              <input
                type="text"
                required
                placeholder="Union Name (e.g. Iberian Union)"
                value={mergeName}
                onChange={(e) => setMergeName(e.target.value)}
                className="col-span-2 rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Code"
                maxLength={3}
                value={mergeCode}
                onChange={(e) => setMergeCode(e.target.value)}
                className="rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 text-xs uppercase text-white"
              />
              <input
                type="color"
                title="Primary Flag Color"
                value={mergeColor1}
                onChange={(e) => setMergeColor1(e.target.value)}
                className="h-8 w-full cursor-pointer rounded border border-[#2a3147] bg-[#0f1119] p-0.5"
              />
              <input
                type="color"
                title="Secondary Flag Color"
                value={mergeColor2}
                onChange={(e) => setMergeColor2(e.target.value)}
                className="h-8 w-full cursor-pointer rounded border border-[#2a3147] bg-[#0f1119] p-0.5"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={mergeConf}
                onChange={(e) => setMergeConf(e.target.value as Confederation)}
                className="rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 text-xs text-white"
              >
                {(['UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC'] as Confederation[]).map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
              <button
                type="submit"
                disabled={mergeSelected.length < 2 || !mergeName.trim()}
                className="flex-1 rounded-md bg-sky-500 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-40"
              >
                Merge {mergeSelected.length} Nations
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-white">Create Custom / Breakaway Nation</h2>
            </div>
            <NationFlag nation={previewNewNation} size="md" />
          </div>
          <p className="mb-2.5 text-xs text-[#8c95b2]">
            Add breakaway regions (Catalonia, Basque Country) or custom teams directly to the
            active pool.
          </p>

          <form onSubmit={handleCreateSubmit} className="space-y-2.5">
            <div className="grid grid-cols-5 gap-2">
              <input
                type="text"
                required
                placeholder="Nation Name (e.g. Catalonia)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="col-span-2 rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Code"
                maxLength={3}
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 text-xs uppercase text-white"
              />
              <input
                type="color"
                title="Primary Flag Color"
                value={newColor1}
                onChange={(e) => setNewColor1(e.target.value)}
                className="h-8 w-full cursor-pointer rounded border border-[#2a3147] bg-[#0f1119] p-0.5"
              />
              <input
                type="color"
                title="Secondary Flag Color"
                value={newColor2}
                onChange={(e) => setNewColor2(e.target.value)}
                className="h-8 w-full cursor-pointer rounded border border-[#2a3147] bg-[#0f1119] p-0.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={newConf}
                onChange={(e) => setNewConf(e.target.value as Confederation)}
                className="rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1.5 text-xs text-white"
              >
                {(['UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC'] as Confederation[]).map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
              <div className="flex items-center gap-2 rounded-md border border-[#2a3147] bg-[#0f1119] px-3 py-1 text-xs">
                <span className="text-[#8c95b2]">Elo</span>
                <input
                  type="number"
                  min={1200}
                  max={2150}
                  value={newElo}
                  onChange={(e) => setNewElo(Number(e.target.value))}
                  className="w-full bg-transparent font-mono-num font-bold text-emerald-300 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!newName.trim()}
              className="w-full rounded-md bg-emerald-500 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
            >
              Add Nation to World
            </button>
          </form>
        </section>
      </div>

      <section className="rounded-lg border border-[#2a3147] bg-[#181c2b] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-[#9b82ff]" />
            <h2 className="text-sm font-bold text-white">
              All Nations &amp; Historical Teams ({filteredNations.length} shown)
            </h2>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#707999]" />
            <input
              type="text"
              placeholder="Search nation or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-md border border-[#2a3147] bg-[#0f1119] py-1.5 pl-8 pr-3 text-xs text-white placeholder-[#4e5672] focus:border-[#7c5cff] focus:outline-none"
            />
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {(['ALL', 'UEFA', 'CAF', 'AFC', 'CONCACAF', 'CONMEBOL', 'OFC', 'HIST'] as const).map(
              (c) => (
                <button
                  key={c}
                  onClick={() => setConfFilter(c)}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
                    confFilter === c
                      ? 'bg-[#7c5cff] text-white'
                      : 'bg-[#141724] text-[#8c95b2] hover:text-white'
                  }`}
                >
                  {c === 'HIST' ? 'Historical' : c}
                </button>
              )
            )}
          </div>

          <div className="flex gap-1">
            {(
              [
                ['ALL', 'All'],
                ['ACTIVE', 'Active'],
                ['FUTURE', 'Not Yet Joined'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setStatusFilter(k)}
                className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
                  statusFilter === k
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-[#141724] text-[#8c95b2] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid max-h-[460px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNations.map((nat: Nation) => {
            const effConf = getEffectiveConfederation(nat, state.currentYear);
            const isBanned = Boolean(nat.bannedUntilYear && nat.bannedUntilYear >= state.currentYear);
            return (
              <div
                key={nat.id}
                className={`flex items-center justify-between rounded-md border px-3 py-2 ${
                  nat.active
                    ? 'border-[#2a3147] bg-[#141724]'
                    : 'border-[#23293d] bg-[#141724]/40 opacity-55'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-2">
                    <NationFlag nation={nat} year={state.currentYear} size="xs" />
                    <button
                      onClick={() => onInspectNation(nat.id)}
                      className="truncate text-left text-xs font-bold text-white hover:text-[#9b82ff] hover:underline"
                    >
                      {nat.name}
                    </button>
                    {nat.isHistorical && (
                      <span className="rounded bg-amber-500/15 px-1 py-0.5 text-[9px] font-bold text-amber-300">
                        HIST
                      </span>
                    )}
                    {isBanned && (
                      <button
                        type="button"
                        onClick={() => onUnbanNation(nat.id)}
                        title="Click to lift FIFA suspension"
                        className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-300 hover:bg-rose-500/35"
                      >
                        Lift Ban
                      </button>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono-num text-[10px] text-[#707999]">
                    {effConf} · {nat.code} · FIFA {nat.fifaJoinYear}
                    {isBanned ? ` · Banned -> ${nat.bannedUntilYear}` : ''}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => onInspectNation(nat.id)}
                    title="View squad"
                    className="rounded bg-[#20263a] p-1 text-[#8c95b2] hover:text-white"
                  >
                    <Users className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => onUpdateNationElo(nat.id, Math.max(1050, nat.elo - 50))}
                    className="rounded bg-[#20263a] px-1.5 py-0.5 font-mono-num text-[10px] text-[#c3cbe0] hover:bg-[#2a3147]"
                  >
                    -50
                  </button>
                  <span className="w-9 text-center font-mono-num text-xs font-bold text-emerald-300">
                    {nat.elo}
                  </span>
                  <button
                    onClick={() => onUpdateNationElo(nat.id, Math.min(2220, nat.elo + 50))}
                    className="rounded bg-[#20263a] px-1.5 py-0.5 font-mono-num text-[10px] text-[#c3cbe0] hover:bg-[#2a3147]"
                  >
                    +50
                  </button>
                  <button
                    onClick={() => onToggleNationActive(nat.id)}
                    title={nat.active ? 'Deactivate nation' : 'Activate nation'}
                    className={`rounded p-1 transition ${
                      nat.active
                        ? 'bg-emerald-500/15 text-emerald-400 hover:bg-rose-500/20 hover:text-rose-300'
                        : 'bg-[#20263a] text-[#707999] hover:bg-emerald-500/20 hover:text-emerald-300'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

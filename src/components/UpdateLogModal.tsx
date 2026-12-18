import React from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import {
  CURRENT_APP_VERSION,
  UPDATE_LOGS,
  UpdateLogTag,
  formatVersionBadge,
} from '../data/changelog';

interface UpdateLogModalProps {
  open: boolean;
  lastSeenVersion: string | null;
  onAcknowledge: () => void;
  onClose: () => void;
}

const TAG_STYLES: Record<UpdateLogTag, string> = {
  ENGINE: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  SEEDING: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  DATA: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  UI: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  FIX: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

const LEGACY_VERSION_MAP: Record<string, string> = {
  '2.4.0': 'Alpha 0.4.0',
  '2.3.0': 'Alpha 0.3.0',
  '2.2.0': 'Alpha 0.2.0',
  '2.1.0': 'Alpha 0.1.0',
};

function isVersionEntryNew(entryVersion: string, lastSeenVersion: string | null): boolean {
  if (lastSeenVersion === null) return entryVersion === CURRENT_APP_VERSION;
  const normalizedSeen = LEGACY_VERSION_MAP[lastSeenVersion] ?? lastSeenVersion;
  const seenIdx = UPDATE_LOGS.findIndex((e) => e.version === normalizedSeen);
  const entryIdx = UPDATE_LOGS.findIndex((e) => e.version === entryVersion);
  if (entryIdx === -1) return false;
  if (seenIdx === -1) return entryIdx === 0;
  return entryIdx < seenIdx;
}

export const UpdateLogModal: React.FC<UpdateLogModalProps> = ({
  open,
  lastSeenVersion,
  onAcknowledge,
  onClose,
}) => {
  if (!open) return null;

  const hasUnread = lastSeenVersion !== CURRENT_APP_VERSION;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#2a3147] bg-[#141724] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2a3147] bg-[#181c2b] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7c5cff]/20 text-[#b49eff]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white">Chronicle Pitch Update Logs</h2>
                <span className="rounded bg-[#7c5cff]/25 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#c7b8ff]">
                  {formatVersionBadge(CURRENT_APP_VERSION)}
                </span>
              </div>
              <p className="text-[11px] text-[#8c95b2]">
                New features, competition formats, and simulation updates
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#8c95b2] transition hover:bg-[#23293d] hover:text-white"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {UPDATE_LOGS.map((entry) => {
            const isNew = isVersionEntryNew(entry.version, lastSeenVersion);
            return (
              <div
                key={entry.version}
                className={`rounded-lg border p-4 ${
                  isNew
                    ? 'border-[#7c5cff]/50 bg-[#181c2b]'
                    : 'border-[#23293d] bg-[#111420]'
                }`}
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-extrabold text-white">
                      {formatVersionBadge(entry.version)}
                    </span>
                    <span className="text-xs font-semibold text-[#d9def0]">
                      — {entry.title}
                    </span>
                    {isNew && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-300">
                        NEW
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[#707999]">{entry.date}</span>
                </div>

                <ul className="space-y-2">
                  {entry.highlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-[#c3cbe0]">
                      <span
                        className={`mt-0.5 shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold tracking-wider ${TAG_STYLES[item.tag]}`}
                      >
                        {item.tag}
                      </span>
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#2a3147] bg-[#181c2b] px-5 py-3">
          <span className="text-[11px] text-[#8c95b2]">
            {hasUnread
              ? `New updates in ${formatVersionBadge(CURRENT_APP_VERSION)} awaiting acknowledgement.`
              : `You are up to date (${formatVersionBadge(CURRENT_APP_VERSION)}).`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#2a3147] bg-[#141724] px-3 py-1.5 text-xs font-semibold text-[#c3cbe0] hover:text-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onAcknowledge}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {hasUnread ? 'Acknowledge Updates' : 'Got It'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

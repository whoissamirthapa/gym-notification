import React from 'react';
import { BranchSummaryData, StatusCounts } from '../types/index';
import { formatDualTime, getViewerTimezone } from '../utils/index';
import { Clock, Send, CheckCircle2, AlertTriangle, XCircle, Slash, CalendarX } from 'lucide-react';

interface BranchSummaryProps {
  branches: BranchSummaryData[];
  overall: StatusCounts;
}

export const BranchSummary: React.FC<BranchSummaryProps> = ({ branches, overall }) => {
  const viewerTz = getViewerTimezone();

  return (
    <div className="space-y-6">
      {/* Overall Metric Bar */}
      <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-5 shadow-lg backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
          <div>
            <h2 className="text-xl font-bold text-white tracking-wide">Campaign Overview</h2>
            <p className="text-xs text-slate-400">All 3 branches aggregated across 5,000 members</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300 bg-slate-900/60 px-3 py-1.5 rounded-lg border border-slate-700">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span>Viewer Timezone: <strong className="text-white">{viewerTz}</strong></span>
          </div>
        </div>

        {/* Status Count Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-2">
          <div className="bg-blue-950/40 border border-blue-800/50 rounded-lg p-2.5 text-center">
            <span className="text-xs text-blue-300 font-medium block">Planned</span>
            <span className="text-xl font-bold text-blue-400">{overall.planned.toLocaleString()}</span>
          </div>
          <div className="bg-amber-950/40 border border-amber-800/50 rounded-lg p-2.5 text-center">
            <span className="text-xs text-amber-300 font-medium block">Sent</span>
            <span className="text-xl font-bold text-amber-400">{overall.sent.toLocaleString()}</span>
          </div>
          <div className="bg-emerald-950/40 border border-emerald-800/50 rounded-lg p-2.5 text-center">
            <span className="text-xs text-emerald-300 font-medium block">Delivered</span>
            <span className="text-xl font-bold text-emerald-400">{overall.delivered.toLocaleString()}</span>
          </div>
          <div className="bg-orange-950/40 border border-orange-800/50 rounded-lg p-2.5 text-center">
            <span className="text-xs text-orange-300 font-medium block">Undelivered</span>
            <span className="text-xl font-bold text-orange-400">{overall.undelivered.toLocaleString()}</span>
          </div>
          <div className="bg-red-950/40 border border-red-800/50 rounded-lg p-2.5 text-center">
            <span className="text-xs text-red-300 font-medium block">Failed</span>
            <span className="text-xl font-bold text-red-400">{overall.failed.toLocaleString()}</span>
          </div>
          <div className="bg-slate-800/60 border border-slate-700 rounded-lg p-2.5 text-center">
            <span className="text-xs text-slate-400 font-medium block">Opt-out</span>
            <span className="text-xl font-bold text-slate-300">{overall.skipped_opt_out.toLocaleString()}</span>
          </div>
          <div className="bg-purple-950/40 border border-purple-800/50 rounded-lg p-2.5 text-center">
            <span className="text-xs text-purple-300 font-medium block">Unscheduled</span>
            <span className="text-xl font-bold text-purple-400">{overall.not_scheduled.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Per Branch Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {branches.map((b) => {
          const firstTimes = formatDualTime(b.firstSendTime, b.timezone);
          const lastTimes = formatDualTime(b.lastSendTime, b.timezone);

          const deliveredPct = b.counts.total > 0 ? ((b.counts.delivered / b.counts.total) * 100).toFixed(1) : '0';

          return (
            <div
              key={b.branchId}
              className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-5 shadow-lg flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-lg text-white">{b.branchName}</h3>
                  <span className="text-xs font-mono bg-slate-900 text-slate-300 px-2.5 py-1 rounded-full border border-slate-700">
                    {b.timezone}
                  </span>
                </div>

                <div className="text-xs text-slate-400 mb-4 flex items-center justify-between">
                  <span>Total Members: <strong className="text-slate-200">{b.counts.total.toLocaleString()}</strong></span>
                  <span className="text-emerald-400 font-semibold">{deliveredPct}% Delivered</span>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-900 rounded-full h-2 mb-4 overflow-hidden flex">
                  <div
                    style={{ width: `${(b.counts.delivered / b.counts.total) * 100}%` }}
                    className="bg-emerald-500 transition-all duration-300"
                    title={`Delivered: ${b.counts.delivered}`}
                  />
                  <div
                    style={{ width: `${(b.counts.sent / b.counts.total) * 100}%` }}
                    className="bg-amber-500 transition-all duration-300"
                    title={`Sent: ${b.counts.sent}`}
                  />
                  <div
                    style={{ width: `${(b.counts.undelivered / b.counts.total) * 100}%` }}
                    className="bg-orange-500 transition-all duration-300"
                    title={`Undelivered: ${b.counts.undelivered}`}
                  />
                  <div
                    style={{ width: `${(b.counts.failed / b.counts.total) * 100}%` }}
                    className="bg-red-500 transition-all duration-300"
                    title={`Failed: ${b.counts.failed}`}
                  />
                </div>

                {/* Status Matrix */}
                <div className="grid grid-cols-2 gap-2 text-xs mb-4">
                  <div className="bg-slate-900/60 p-2 rounded border border-slate-800 flex items-center justify-between">
                    <span className="text-blue-400 flex items-center gap-1"><Clock className="w-3 h-3" /> Planned:</span>
                    <strong className="text-white font-mono">{b.counts.planned}</strong>
                  </div>
                  <div className="bg-slate-900/60 p-2 rounded border border-slate-800 flex items-center justify-between">
                    <span className="text-amber-400 flex items-center gap-1"><Send className="w-3 h-3" /> Sent:</span>
                    <strong className="text-white font-mono">{b.counts.sent}</strong>
                  </div>
                  <div className="bg-slate-900/60 p-2 rounded border border-slate-800 flex items-center justify-between">
                    <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Delivered:</span>
                    <strong className="text-white font-mono">{b.counts.delivered}</strong>
                  </div>
                  <div className="bg-slate-900/60 p-2 rounded border border-slate-800 flex items-center justify-between">
                    <span className="text-orange-400 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Undelivered:</span>
                    <strong className="text-white font-mono">{b.counts.undelivered}</strong>
                  </div>
                  <div className="bg-slate-900/60 p-2 rounded border border-slate-800 flex items-center justify-between">
                    <span className="text-red-400 flex items-center gap-1"><XCircle className="w-3 h-3" /> Failed:</span>
                    <strong className="text-white font-mono">{b.counts.failed}</strong>
                  </div>
                  <div className="bg-slate-900/60 p-2 rounded border border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400 flex items-center gap-1"><Slash className="w-3 h-3" /> Opt-out:</span>
                    <strong className="text-white font-mono">{b.counts.skipped_opt_out}</strong>
                  </div>
                  {b.counts.not_scheduled > 0 && (
                    <div className="bg-purple-950/40 p-2 rounded border border-purple-800/40 flex items-center justify-between col-span-2">
                      <span className="text-purple-300 flex items-center gap-1"><CalendarX className="w-3 h-3" /> Capacity Overflow (Unscheduled):</span>
                      <strong className="text-purple-300 font-mono">{b.counts.not_scheduled}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* First & Last Send Time in Dual Timezones */}
              <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-800 text-[11px] space-y-2 mt-2">
                <div>
                  <span className="text-slate-400 block font-medium">First Send Window:</span>
                  <div className="flex flex-col text-slate-200 font-mono mt-0.5">
                    <span>📍 Branch: <strong className="text-blue-300">{firstTimes.branchFormatted}</strong></span>
                    <span>🕒 Viewer: <strong className="text-slate-300">{firstTimes.viewerFormatted}</strong></span>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-slate-800/80">
                  <span className="text-slate-400 block font-medium">Last Send Window:</span>
                  <div className="flex flex-col text-slate-200 font-mono mt-0.5">
                    <span>📍 Branch: <strong className="text-blue-300">{lastTimes.branchFormatted}</strong></span>
                    <span>🕒 Viewer: <strong className="text-slate-300">{lastTimes.viewerFormatted}</strong></span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

import React, { useRef, useState, useMemo } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Search, Filter, RefreshCw } from 'lucide-react';
import {
  BRANCH_FILTER_OPTIONS,
  STATUS_BADGE_STYLES,
  STATUS_FILTER_OPTIONS,
  TABLE_VIRTUALIZER_CONFIG,
} from '../constants/index';
import { SendItem } from '../types/index';
import { formatUtcTimestamp } from '../utils/index';

interface SendsTableProps {
  sends: SendItem[];
  isLoading: boolean;
  onRefresh: () => void;
}

export const SendsTable: React.FC<SendsTableProps> = ({ sends, isLoading, onRefresh }) => {
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const parentRef = useRef<HTMLDivElement>(null);

  const filteredSends = useMemo(() => {
    return sends.filter((send) => {
      if (selectedBranch !== 'all' && send.branchId.toString() !== selectedBranch) {
        return false;
      }
      if (selectedStatus !== 'all' && send.status !== selectedStatus) {
        return false;
      }
      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase();
        return (
          send.id.toString().includes(query) ||
          send.memberName.toLowerCase().includes(query) ||
          send.phone.includes(query)
        );
      }
      return true;
    });
  }, [sends, selectedBranch, selectedStatus, searchQuery]);

  const rowVirtualizer = useVirtualizer({
    count: filteredSends.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => TABLE_VIRTUALIZER_CONFIG.ROW_HEIGHT_PX,
    overscan: TABLE_VIRTUALIZER_CONFIG.OVERSCAN,
  });

  return (
    <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-5 shadow-lg flex flex-col h-[700px]">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-4 border-b border-slate-700/60">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-white tracking-wide">Sends Roster</h2>
          <span className="text-xs font-mono bg-blue-950/70 text-blue-300 px-2.5 py-1 rounded-full border border-blue-800/60">
            {filteredSends.length.toLocaleString()} of {sends.length.toLocaleString()} rows
          </span>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search member or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-xs text-white pl-9 pr-3 py-1.5 rounded-lg focus:outline-none focus:border-blue-500 w-48 sm:w-56"
            />
          </div>

          {/* Branch Filter */}
          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
            >
              {BRANCH_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
            >
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Refresh Button */}
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition"
            title="Refresh Table"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-slate-900/80 rounded-t-lg border-b border-slate-700 text-xs font-semibold text-slate-400 uppercase tracking-wider">
        <div className="col-span-1">ID</div>
        <div className="col-span-2">Member</div>
        <div className="col-span-2">Phone</div>
        <div className="col-span-2">Branch</div>
        <div className="col-span-2">Status</div>
        <div className="col-span-3">Scheduled At (UTC)</div>
      </div>

      {/* Virtualized Scroll Area */}
      <div
        ref={parentRef}
        className="flex-1 overflow-auto rounded-b-lg divide-y divide-slate-800 border-x border-b border-slate-800/80 bg-slate-950/40"
      >
        {filteredSends.length === 0 ? (
          <div className="h-48 flex items-center justify-center text-slate-400 text-sm">
            {isLoading ? 'Loading sends data...' : 'No sends match the selected filters.'}
          </div>
        ) : (
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const send = filteredSends[virtualRow.index];
              const badge = STATUS_BADGE_STYLES[send.status] || STATUS_BADGE_STYLES.planned;

              return (
                <div
                  key={send.id}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  className="grid grid-cols-12 gap-2 px-4 items-center text-xs hover:bg-slate-800/50 transition-colors"
                >
                  <div className="col-span-1 font-mono text-slate-400">#{send.id}</div>
                  <div className="col-span-2 font-medium text-white truncate" title={send.memberName}>
                    {send.memberName}
                  </div>
                  <div className="col-span-2 font-mono text-slate-300 truncate" title={send.phone}>
                    {send.phone}
                  </div>
                  <div className="col-span-2 text-slate-300 truncate" title={send.branchName}>
                    {send.branchName}
                  </div>
                  <div className="col-span-2">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.bg} ${badge.text} ${badge.border}`}
                    >
                      {send.status}
                    </span>
                  </div>
                  <div className="col-span-3 font-mono text-slate-400 truncate">
                    {send.scheduledAt ? (
                      <span className="text-slate-300">{formatUtcTimestamp(send.scheduledAt)}</span>
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

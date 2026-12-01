import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Activity, Radio, Play, CheckCircle } from 'lucide-react';
import { BranchSummary } from './components/BranchSummary';
import { SendsTable } from './components/SendsTable';
import {
  ACTION_FEEDBACK_TIMEOUT_MS,
  CAMPAIGN_ID,
  DEFAULT_FETCH_LIMIT,
} from './constants/index';
import {
  CampaignSummaryResponse,
  LiveSendUpdate,
  SendItem,
  SSEConnectionStatus,
  SSEStreamMessage,
} from './types/index';
import { recalculateSummaryFromSends } from './utils/index';

export const App: React.FC = () => {
  const [summary, setSummary] = useState<CampaignSummaryResponse | null>(null);
  const [sends, setSends] = useState<SendItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [sseStatus, setSseStatus] = useState<SSEConnectionStatus>('connecting');
  const [liveEventCount, setLiveEventCount] = useState<number>(0);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const sendsMapRef = useRef<Map<number, SendItem>>(new Map());
  const pendingUpdatesRef = useRef<LiveSendUpdate[]>([]);
  const rafIdRef = useRef<number | null>(null);

  const fetchCampaignData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [summaryRes, sendsRes] = await Promise.all([
        fetch(`/campaigns/${CAMPAIGN_ID}/summary`),
        fetch(`/campaigns/${CAMPAIGN_ID}/sends?limit=${DEFAULT_FETCH_LIMIT}`),
      ]);

      if (summaryRes.ok) {
        const sumData = (await summaryRes.json()) as CampaignSummaryResponse;
        setSummary(sumData);
      }

      if (sendsRes.ok) {
        const sendsData = (await sendsRes.json()) as { sends: SendItem[] };
        setSends(sendsData.sends);

        const newMap = new Map<number, SendItem>();
        for (const s of sendsData.sends) {
          newMap.set(s.id, s);
        }
        sendsMapRef.current = newMap;
      }
    } catch (err) {
      console.error('Error fetching campaign data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Flush batched updates to React state smoothly via requestAnimationFrame
  const processPendingUpdates = useCallback(() => {
    if (pendingUpdatesRef.current.length === 0) return;

    const updates = pendingUpdatesRef.current;
    pendingUpdatesRef.current = [];

    let hasChanges = false;
    for (const u of updates) {
      const existing = sendsMapRef.current.get(u.sendId);
      if (existing && existing.status !== u.status) {
        sendsMapRef.current.set(u.sendId, {
          ...existing,
          status: u.status,
          updatedAt: u.updatedAt,
        });
        hasChanges = true;
      }
    }

    if (hasChanges) {
      setSends(Array.from(sendsMapRef.current.values()));
      setSummary((prev) => (prev ? recalculateSummaryFromSends(prev, sendsMapRef.current.values()) : prev));
    }

    rafIdRef.current = null;
  }, []);

  // Server-Sent Events listener
  useEffect(() => {
    fetchCampaignData();

    const es = new EventSource(`/campaigns/${CAMPAIGN_ID}/stream`);

    es.onopen = () => setSseStatus('connected');
    es.onerror = () => setSseStatus('disconnected');

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as SSEStreamMessage;
        if (data.type === 'STATUS_BATCH' && Array.isArray(data.updates)) {
          pendingUpdatesRef.current.push(...data.updates);
          setLiveEventCount((prev) => prev + data.updates!.length);

          if (!rafIdRef.current) {
            rafIdRef.current = requestAnimationFrame(processPendingUpdates);
          }
        }
      } catch (err) {
        console.error('Failed to parse SSE payload:', err);
      }
    };

    return () => {
      es.close();
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [fetchCampaignData, processPendingUpdates]);

  const handlePlanClick = async () => {
    try {
      setActionFeedback('Planning campaign sends...');
      const res = await fetch(`/campaigns/${CAMPAIGN_ID}/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (res.ok) {
        setActionFeedback('Campaign planned successfully!');
        await fetchCampaignData();
      } else {
        setActionFeedback('Plan request failed.');
      }
    } catch {
      setActionFeedback('Failed to reach backend.');
    } finally {
      setTimeout(() => setActionFeedback(null), ACTION_FEEDBACK_TIMEOUT_MS);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-30 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-white tracking-tight">Gym SMS Campaign Planner</h1>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-900/60 text-blue-300 border border-blue-700/60">
                  Campaign {CAMPAIGN_ID}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Win-back October &bull; 3 Branches (London, Kathmandu, Sydney) &bull; Fri 23 Oct – Thu 29 Oct 2026
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Live SSE status indicator */}
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs">
              <Radio
                className={`w-4 h-4 ${
                  sseStatus === 'connected' ? 'text-emerald-400 animate-pulse' : 'text-amber-400'
                }`}
              />
              <span className="text-slate-300 font-medium">
                SSE: <strong className={sseStatus === 'connected' ? 'text-emerald-400' : 'text-amber-400'}>{sseStatus}</strong>
              </span>
              {liveEventCount > 0 && (
                <span className="ml-1 text-[11px] font-mono text-blue-400 bg-blue-950/80 px-1.5 py-0.5 rounded border border-blue-800">
                  {liveEventCount.toLocaleString()} live updates
                </span>
              )}
            </div>

            {/* Plan Button */}
            <button
              onClick={handlePlanClick}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-medium px-3.5 py-1.5 rounded-lg text-xs shadow-md transition"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Plan Sends</span>
            </button>
          </div>
        </div>

        {actionFeedback && (
          <div className="max-w-7xl mx-auto mt-2 text-xs text-emerald-400 flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>{actionFeedback}</span>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-6 space-y-6">
        {summary ? (
          <BranchSummary branches={summary.branches} overall={summary.overall} />
        ) : (
          <div className="p-8 text-center text-slate-400 text-sm">Loading campaign summary...</div>
        )}

        <SendsTable sends={sends} isLoading={isLoading} onRefresh={fetchCampaignData} />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-4 px-6 text-center text-xs text-slate-500">
        Google Antigravity &bull; Gym SMS Planning & Delivery Engine &bull; Express + Prisma + PostgreSQL + React
      </footer>
    </div>
  );
};

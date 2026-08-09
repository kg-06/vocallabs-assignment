'use client';

import { useState, useEffect } from 'react';
import { RefreshCw, CheckCircle2, Clock, PauseCircle, AlertTriangle, ShieldCheck, UserCheck, ArrowRight } from 'lucide-react';

export default function WorkflowExecutionViewer({ activeRunId, currentContext, onExecutionFinished }) {
  const [runData, setRunData] = useState(null);
  const [stepRuns, setStepRuns] = useState([]);
  const [approving, setApproving] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  useEffect(() => {
    if (!activeRunId) return;

    // Connect to SSE GraphQL Live Subscription Endpoint
    const eventSource = new EventSource(`/api/graphql?workflow_run_id=${activeRunId}`);

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.run) setRunData(payload.run);
        if (payload.step_runs) setStepRuns(payload.step_runs);

        if (payload.run?.status === 'completed' || payload.run?.status === 'failed') {
          if (onExecutionFinished) onExecutionFinished();
        }
      } catch (err) {
        console.error('SSE Subscription Parse Error:', err);
      }
    };

    eventSource.onerror = () => {
      // Graceful fallback to HTTP polling if SSE stream resets
      fetchStepRunsHttp(activeRunId);
    };

    const interval = setInterval(() => fetchStepRunsHttp(activeRunId), 2000);

    return () => {
      eventSource.close();
      clearInterval(interval);
    };
  }, [activeRunId]);

  const fetchStepRunsHttp = async (runId) => {
    try {
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hasura-user-id': currentContext.userId,
          'x-hasura-org-id': currentContext.orgId,
          'x-hasura-role': currentContext.role
        },
        body: JSON.stringify({
          query: `
            query GetRunSteps($run_id: ID!) {
              stepRuns(workflow_run_id: $run_id) {
                id
                step_order
                type
                name
                status
                input
                output
                error
                attempt_count
                approved_by
                approved_at
              }
            }
          `,
          variables: { run_id: runId }
        })
      });
      const data = await res.json();
      if (data.data?.stepRuns) {
        setStepRuns(data.data.stepRuns);
      }
    } catch (e) {
      console.warn('HTTP Polling Error:', e);
    }
  };

  const handleApproveStep = async (stepRunId) => {
    setApproving(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await fetch('/api/actions/approve-step', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hasura-user-id': currentContext.userId,
          'x-hasura-org-id': currentContext.orgId,
          'x-hasura-role': currentContext.role
        },
        body: JSON.stringify({
          step_run_id: stepRunId,
          workflow_run_id: activeRunId
        })
      });

      const data = await res.json();
      if (!res.ok || data.message?.includes('Forbidden') || data.error) {
        setActionError(data.message || data.error || 'Approval rejected by Action Handler');
      } else {
        setActionSuccess(`Step approved by ${currentContext.userName} (${currentContext.role}). Resuming run...`);
      }
    } catch (err) {
      setActionError(err.message);
    } finally {
      setApproving(false);
    }
  };

  if (!activeRunId) {
    return (
      <div className="glass-panel rounded-2xl p-8 text-center text-slate-400 border border-white/10">
        <Clock className="w-8 h-8 text-indigo-400 mx-auto mb-2 opacity-50" />
        <p className="text-sm font-medium">No active execution run selected</p>
        <p className="text-xs text-slate-500 mt-1">Click "Run Workflow" or fire a Webhook trigger to start live streaming</p>
      </div>
    );
  }

  const pausedStep = stepRuns.find(sr => sr.status === 'paused');
  const isViewer = currentContext.role === 'viewer';

  return (
    <div className="glass-panel rounded-2xl p-6 border border-white/10 space-y-6">
      {/* Run Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-indigo-400 font-semibold">{activeRunId}</span>
            <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full uppercase tracking-wider ${
              runData?.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
              runData?.status === 'paused' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 pulse-pause' :
              runData?.status === 'failed' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
              'bg-blue-500/20 text-blue-300 border border-blue-500/40'
            }`}>
              {runData?.status || 'RUNNING'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">Live GraphQL Subscription Stream (No Refresh Required)</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <RefreshCw className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
          <span>Live WebSocket Feed</span>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 flex-shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Paused Approval Gate Banner */}
      {pausedStep && (
        <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/40 space-y-3 pulse-pause">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <PauseCircle className="w-6 h-6 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-amber-200">Execution Paused at Approval Gate</h4>
                <p className="text-xs text-amber-300/80 mt-0.5">
                  Step: <strong className="text-white">{pausedStep.name || pausedStep.step_id}</strong>
                </p>
                <p className="text-[11px] text-amber-400/70 mt-1">
                  Layer 2 Action Handler Security: Requires Owner or Editor role in {currentContext.orgName} to approve.
                </p>
              </div>
            </div>

            <button
              onClick={() => handleApproveStep(pausedStep.id)}
              disabled={approving || isViewer}
              className="glow-button px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg shadow-amber-500/20"
            >
              <UserCheck className="w-4 h-4" />
              <span>{approving ? 'Verifying Role...' : 'Approve & Resume'}</span>
            </button>
          </div>

          {isViewer && (
            <div className="p-2.5 rounded-lg bg-amber-950/60 border border-amber-500/30 text-[11px] text-amber-300 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>You are currently logged in as a Viewer. Switch context in the header to Owner or Editor to clear this gate.</span>
            </div>
          )}
        </div>
      )}

      {/* Step Runs Timeline */}
      <div className="space-y-4">
        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
          Step Execution Progress ({stepRuns.length} Steps)
        </h3>

        <div className="space-y-3 relative before:absolute before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-white/10">
          {stepRuns.map((sr) => {
            const isDone = sr.status === 'completed';
            const isRunning = sr.status === 'running';
            const isPaused = sr.status === 'paused';
            const isFailed = sr.status === 'failed';

            return (
              <div key={sr.id} className="relative pl-10">
                {/* Status Bullet */}
                <div className={`absolute left-2.5 top-3 -translate-x-1/2 w-4 h-4 rounded-full flex items-center justify-center ${
                  isDone ? 'bg-emerald-500 text-white' :
                  isPaused ? 'bg-amber-500 text-white animate-pulse' :
                  isFailed ? 'bg-rose-500 text-white' :
                  isRunning ? 'bg-blue-500 text-white animate-spin' :
                  'bg-slate-700 text-slate-400'
                }`}>
                  {isDone ? <CheckCircle2 className="w-3 h-3" /> : <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                </div>

                <div className="p-4 rounded-xl bg-slate-900/90 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-indigo-400">Step #{sr.step_order}</span>
                      <h4 className="text-xs font-bold text-white">{sr.name || sr.type}</h4>
                      <span className="px-2 py-0.5 text-[10px] bg-slate-800 text-slate-300 rounded font-mono">
                        {sr.type}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {sr.attempt_count > 1 && (
                        <span className="px-2 py-0.5 text-[10px] bg-indigo-500/20 text-indigo-300 rounded">
                          Attempt #{sr.attempt_count} (Retry Loop)
                        </span>
                      )}
                      <span className={`px-2 py-0.5 text-[10px] rounded font-semibold uppercase ${
                        isDone ? 'bg-emerald-500/20 text-emerald-300' :
                        isPaused ? 'bg-amber-500/20 text-amber-300' :
                        isFailed ? 'bg-rose-500/20 text-rose-300' :
                        'bg-blue-500/20 text-blue-300'
                      }`}>
                        {sr.status}
                      </span>
                    </div>
                  </div>

                  {/* Output / Log details */}
                  {sr.output && (
                    <div className="mt-2">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase block mb-1">Step Output Payload</span>
                      <pre className="text-[11px] font-mono bg-slate-950/80 p-2.5 rounded-lg border border-white/5 text-emerald-300 overflow-x-auto max-h-40">
                        {typeof sr.output === 'string' ? sr.output : JSON.stringify(sr.output, null, 2)}
                      </pre>
                    </div>
                  )}

                  {sr.error && (
                    <div className="mt-2 p-2 rounded bg-rose-500/20 border border-rose-500/30 text-[11px] text-rose-300 font-mono">
                      Error: {sr.error}
                    </div>
                  )}

                  {sr.approved_by && (
                    <div className="text-[10px] text-emerald-400 flex items-center gap-1 font-medium mt-1">
                      <ShieldCheck className="w-3 h-3" />
                      Approved by user {sr.approved_by} at {new Date(sr.approved_at).toLocaleTimeString()}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

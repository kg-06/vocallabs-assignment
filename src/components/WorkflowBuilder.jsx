'use client';

import { useState } from 'react';
import { Play, Plus, ShieldAlert, Cpu, Globe, Database, Bell, GitFork, Lock, Copy, Check, Info } from 'lucide-react';

export default function WorkflowBuilder({ workflow, currentContext, onRunTriggered, onWorkflowUpdated }) {
  const [addingStep, setAddingStep] = useState(false);
  const [newStepType, setNewStepType] = useState('llm_call');
  const [newStepName, setNewStepName] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  if (!workflow) return null;

  const isViewer = currentContext.role === 'viewer';
  const isOwner = currentContext.role === 'owner';

  const stepIcons = {
    llm_call: Cpu,
    http_request: Globe,
    db_write: Database,
    notify: Bell,
    conditional_branch: GitFork,
    approval_gate: Lock
  };

  const stepTypeLabels = {
    llm_call: 'LLM Call (AI Prompt)',
    http_request: 'HTTP External Request',
    db_write: 'DB Write (PostgreSQL)',
    notify: 'Notify Alert (Event Trigger)',
    conditional_branch: 'Conditional Branch (If/Else)',
    approval_gate: 'Approval Gate (Human-in-the-loop)'
  };

  const privilegedStepTypes = ['db_write', 'notify'];

  const handleAddStep = async () => {
    setErrorMsg(null);
    if (!newStepName.trim()) {
      setErrorMsg('Please enter a step name');
      return;
    }

    // Client-side Layer 2 check
    if (privilegedStepTypes.includes(newStepType) && !isOwner) {
      setErrorMsg(`Layer 2 Permission Guard: Only Owners can add '${newStepType}' steps.`);
      return;
    }

    let defaultConfig = {};
    if (newStepType === 'llm_call') defaultConfig = { prompt: 'Analyze query output and provide summary', model: 'gemini-1.5-flash' };
    if (newStepType === 'http_request') defaultConfig = { url: 'https://httpbin.org/post', method: 'POST' };
    if (newStepType === 'db_write') defaultConfig = { table_name: 'step_data_records', operation: 'INSERT' };
    if (newStepType === 'notify') defaultConfig = { channel: 'slack_webhook_event' };
    if (newStepType === 'conditional_branch') defaultConfig = { condition_field: 'output.text', contains: '[POSITIVE]' };
    if (newStepType === 'approval_gate') defaultConfig = { required_role: 'owner', description: 'Requires approval to proceed' };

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
            mutation AddStep($workflow_id: ID!, $name: String!, $type: String!, $config_json: String!) {
              addWorkflowStep(workflow_id: $workflow_id, name: $name, type: $type, config_json: $config_json) {
                id
                name
                type
              }
            }
          `,
          variables: {
            workflow_id: workflow.id,
            name: newStepName,
            type: newStepType,
            config_json: JSON.stringify(defaultConfig)
          }
        })
      });

      const data = await res.json();
      if (data.errors) {
        setErrorMsg(data.errors[0].message);
      } else {
        setAddingStep(false);
        setNewStepName('');
        if (onWorkflowUpdated) onWorkflowUpdated();
      }
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const webhookTrigger = workflow.triggers?.find(t => t.type === 'webhook');

  return (
    <div className="glass-panel rounded-2xl p-6 border border-white/10 space-y-6">
      {/* Workflow Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-white">{workflow.name}</h2>
            <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300">
              {workflow.status.toUpperCase()}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">{workflow.description}</p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {/* Run Button (Hidden / Disabled for Viewers as required by prompt) */}
          {isViewer ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-xs text-slate-400">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Run button hidden for Viewers (Layer 1 Scoped)</span>
            </div>
          ) : (
            <button
              onClick={() => onRunTriggered(workflow.id)}
              className="glow-button px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Run Workflow</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Triggers Section */}
      <div className="bg-slate-900/60 rounded-xl p-4 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-indigo-400" />
            Configured Triggers
          </h3>
          <span className="text-[10px] text-slate-400">Triggers automatically initiate runs</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-slate-800/80 border border-white/10 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <Play className="w-4 h-4 text-emerald-400" />
              <div>
                <div className="font-medium text-white">Manual Trigger</div>
                <div className="text-[10px] text-slate-400">User clicks Run button in UI</div>
              </div>
            </div>
            <span className="px-2 py-0.5 text-[10px] bg-emerald-500/20 text-emerald-300 rounded">Active</span>
          </div>

          {webhookTrigger && (
            <div className="p-3 rounded-lg bg-slate-800/80 border border-white/10 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-indigo-400" />
                <div>
                  <div className="font-medium text-white">Inbound Webhook Endpoint</div>
                  <div className="text-[10px] text-slate-400">POST payload to auto-start workflow</div>
                </div>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/api/webhooks/workflow/${webhookTrigger.id}`);
                  setCopiedWebhook(true);
                  setTimeout(() => setCopiedWebhook(false), 2000);
                }}
                className="px-2.5 py-1 bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 rounded hover:bg-indigo-500/30 flex items-center gap-1 text-[10px]"
              >
                {copiedWebhook ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedWebhook ? 'Copied!' : 'Copy URL'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Step Sequence Builder */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Cpu className="w-3.5 h-3.5 text-purple-400" />
            Ordered Step Pipeline ({workflow.steps?.length || 0} Nodes)
          </h3>
          {!isViewer && (
            <button
              onClick={() => setAddingStep(!addingStep)}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              {addingStep ? 'Cancel' : 'Add Node Step'}
            </button>
          )}
        </div>

        {/* Add Step Form */}
        {addingStep && (
          <div className="p-4 rounded-xl bg-slate-900/90 border border-indigo-500/40 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Step Name</label>
                <input
                  type="text"
                  placeholder="e.g. Save Sentiment to DB"
                  value={newStepName}
                  onChange={(e) => setNewStepName(e.target.value)}
                  className="w-full bg-slate-800 text-xs text-white p-2 rounded-lg border border-white/10 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Step Type</label>
                <select
                  value={newStepType}
                  onChange={(e) => setNewStepType(e.target.value)}
                  className="w-full bg-slate-800 text-xs text-white p-2 rounded-lg border border-white/10 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {Object.entries(stepTypeLabels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label} {privilegedStepTypes.includes(key) ? ' (Owner Only)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {privilegedStepTypes.includes(newStepType) && !isOwner && (
              <p className="text-[11px] text-amber-400 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                Layer 2 Permission Note: Only Owner role can add this step.
              </p>
            )}

            <button
              onClick={handleAddStep}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold"
            >
              Confirm & Append Step
            </button>
          </div>
        )}

        {/* Render Steps */}
        <div className="space-y-3">
          {workflow.steps?.map((step, idx) => {
            const IconComponent = stepIcons[step.type] || Cpu;
            const isPrivileged = privilegedStepTypes.includes(step.type);

            return (
              <div
                key={step.id}
                className="p-4 rounded-xl bg-slate-900/80 border border-white/10 glass-panel-hover flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <IconComponent className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                      <h4 className="text-sm font-semibold text-white">{step.name}</h4>
                      <span className="px-2 py-0.5 text-[10px] bg-slate-800 text-slate-300 rounded border border-white/10 font-mono">
                        {step.type}
                      </span>
                      {isPrivileged && (
                        <span className="px-2 py-0.5 text-[10px] bg-amber-500/20 border border-amber-500/30 text-amber-300 rounded flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Layer 2 Owner Gated
                        </span>
                      )}
                    </div>
                    <pre className="text-[11px] text-slate-400 mt-1 font-mono bg-slate-950/60 p-2 rounded border border-white/5 overflow-x-auto max-w-xl">
                      {typeof step.config === 'string' ? step.config : JSON.stringify(step.config, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState, useEffect } from 'react';
import Header from '@/components/Header';
import WorkflowBuilder from '@/components/WorkflowBuilder';
import WorkflowExecutionViewer from '@/components/WorkflowExecutionViewer';
import SecurityTestMatrix from '@/components/SecurityTestMatrix';

export default function Dashboard() {
  const [currentContext, setContext] = useState({
    userId: 'usr-alice-111',
    orgId: 'org-a-1111-1111-1111-111111111111',
    role: 'owner',
    orgName: 'Acme AI Corp (Org A)',
    userName: 'Alice'
  });

  const [workflows, setWorkflows] = useState([]);
  const [activeWorkflowId, setActiveWorkflowId] = useState(null);
  const [activeRunId, setActiveRunId] = useState(null);
  const [orgQuota, setOrgQuota] = useState(null);
  const [activeTab, setActiveTab] = useState('builder'); // 'builder' | 'execution' | 'security'

  useEffect(() => {
    fetchWorkflows();
    fetchOrgQuota();
  }, [currentContext]);

  const fetchWorkflows = async () => {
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
            query GetOrgWorkflows($org_id: ID!) {
              workflows(org_id: $org_id) {
                id
                name
                description
                status
                steps {
                  id
                  step_order
                  name
                  type
                  config
                }
                triggers {
                  id
                  type
                  config
                }
              }
            }
          `,
          variables: { org_id: currentContext.orgId }
        })
      });

      const data = await res.json();
      if (data.data?.workflows) {
        setWorkflows(data.data.workflows);
        if (data.data.workflows.length > 0 && (!activeWorkflowId || !data.data.workflows.find(w => w.id === activeWorkflowId))) {
          setActiveWorkflowId(data.data.workflows[0].id);
        }
      } else {
        setWorkflows([]);
      }
    } catch (err) {
      console.error('Fetch workflows error:', err);
    }
  };

  const fetchOrgQuota = async () => {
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
            query GetQuota($org_id: ID!) {
              orgUsageStats(org_id: $org_id) {
                calls_used
                calls_allowed
                total_workflows
                total_runs
              }
            }
          `,
          variables: { org_id: currentContext.orgId }
        })
      });
      const data = await res.json();
      if (data.data?.orgUsageStats) {
        setOrgQuota(data.data.orgUsageStats);
      }
    } catch (err) {
      console.error('Fetch quota error:', err);
    }
  };

  const handleRunTriggered = async (workflowId) => {
    try {
      const res = await fetch('/api/actions/trigger-run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hasura-user-id': currentContext.userId,
          'x-hasura-org-id': currentContext.orgId,
          'x-hasura-role': currentContext.role
        },
        body: JSON.stringify({ workflow_id: workflowId })
      });

      const data = await res.json();
      if (data.run_id) {
        setActiveRunId(data.run_id);
        setActiveTab('execution');
        fetchOrgQuota();
      } else {
        alert(`Run Failed: ${data.message || data.error || 'Unknown error'}`);
      }
    } catch (err) {
      alert(`Trigger Error: ${err.message}`);
    }
  };

  const selectedWorkflow = workflows.find(w => w.id === activeWorkflowId) || workflows[0];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      <Header currentContext={currentContext} setContext={setContext} orgQuota={orgQuota} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3 flex-wrap gap-4">
          <div className="flex items-center gap-2 bg-slate-900/80 p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setActiveTab('builder')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === 'builder' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              Workflow Builder & Nodes
            </button>
            <button
              onClick={() => setActiveTab('execution')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-2 ${
                activeTab === 'execution' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>Live Subscription Stream</span>
              {activeRunId && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
            </button>
            <button
              onClick={() => setActiveTab('security')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === 'security' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              Final Task Verification Matrix
            </button>
          </div>

          {/* Workflow Selector */}
          {workflows.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Active Workflow:</span>
              <select
                value={activeWorkflowId || ''}
                onChange={(e) => setActiveWorkflowId(e.target.value)}
                className="bg-slate-800 text-white text-xs rounded-lg px-3 py-1.5 border border-white/10 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                {workflows.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Tab Content */}
        {activeTab === 'builder' && (
          <WorkflowBuilder
            workflow={selectedWorkflow}
            currentContext={currentContext}
            onRunTriggered={handleRunTriggered}
            onWorkflowUpdated={fetchWorkflows}
          />
        )}

        {activeTab === 'execution' && (
          <WorkflowExecutionViewer
            activeRunId={activeRunId}
            currentContext={currentContext}
            onExecutionFinished={fetchOrgQuota}
          />
        )}

        {activeTab === 'security' && (
          <SecurityTestMatrix
            currentContext={currentContext}
            setContext={setContext}
            onTriggerWorkflow={(runId) => {
              setActiveRunId(runId);
              setActiveTab('execution');
              fetchOrgQuota();
            }}
          />
        )}
      </main>
    </div>
  );
}

import { EventEmitter } from 'events';

class WorkflowDatabase extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(100);

    // Initial Seed Data for Organizations, Users, Org Members
    this.organizations = [
      {
        id: 'org-a-1111-1111-1111-111111111111',
        name: 'Acme AI Corp (Org A)',
        calls_used: 12,
        calls_allowed: 50,
        period_start: new Date().toISOString(),
        period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      },
      {
        id: 'org-b-2222-2222-2222-222222222222',
        name: 'Stark Industries (Org B)',
        calls_used: 4,
        calls_allowed: 100,
        period_start: new Date().toISOString(),
        period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }
    ];

    this.users = [
      { id: 'usr-alice-111', email: 'alice@acme.ai', display_name: 'Alice (Org A Owner)', avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100' },
      { id: 'usr-bob-222', email: 'bob@acme.ai', display_name: 'Bob (Org A Editor)', avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100' },
      { id: 'usr-charlie-333', email: 'charlie@acme.ai', display_name: 'Charlie (Org A Viewer)', avatar_url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100' },
      { id: 'usr-tony-444', email: 'tony@stark.com', display_name: 'Tony (Org B Owner)', avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100' },
      { id: 'usr-pepper-555', email: 'pepper@stark.com', display_name: 'Pepper (Org B Editor)', avatar_url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100' },
      { id: 'usr-rhodes-666', email: 'rhodes@stark.com', display_name: 'Rhodes (Org B Viewer)', avatar_url: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=100' }
    ];

    this.org_members = [
      { id: 'mem-1', org_id: 'org-a-1111-1111-1111-111111111111', user_id: 'usr-alice-111', role: 'owner' },
      { id: 'mem-2', org_id: 'org-a-1111-1111-1111-111111111111', user_id: 'usr-bob-222', role: 'editor' },
      { id: 'mem-3', org_id: 'org-a-1111-1111-1111-111111111111', user_id: 'usr-charlie-333', role: 'viewer' },
      { id: 'mem-4', org_id: 'org-b-2222-2222-2222-222222222222', user_id: 'usr-tony-444', role: 'owner' },
      { id: 'mem-5', org_id: 'org-b-2222-2222-2222-222222222222', user_id: 'usr-pepper-555', role: 'editor' },
      { id: 'mem-6', org_id: 'org-b-2222-2222-2222-222222222222', user_id: 'usr-rhodes-666', role: 'viewer' }
    ];

    // Seed Workflows
    const wfAId = 'wf-org-a-multistep-demo-99999999';
    this.workflows = [
      {
        id: wfAId,
        org_id: 'org-a-1111-1111-1111-111111111111',
        name: 'AI Content Generator & Approval Pipeline',
        description: 'Multi-step workflow: LLM prompt -> Conditional evaluation -> Manager Approval -> External Webhook / DB Write',
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      },
      {
        id: 'wf-org-b-stark-security-check',
        org_id: 'org-b-2222-2222-2222-222222222222',
        name: 'Stark Defense Perimeter Audit',
        description: 'Org B isolated workflow for vulnerability analysis',
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }
    ];

    // Seed Steps for Org A Workflow
    this.workflow_steps = [
      {
        id: 'step-1-llm',
        workflow_id: wfAId,
        step_order: 1,
        name: '1. AI Summarizer & Sentiment Analysis',
        type: 'llm_call',
        config: {
          prompt: 'Analyze the following tech market sentiment and return a short summary starting with [POSITIVE] or [NEUTRAL]: AI agent workflow technology adoption is surging across enterprises in 2026.',
          temperature: 0.7,
          model: 'gemini-1.5-flash'
        },
        created_at: new Date().toISOString()
      },
      {
        id: 'step-2-branch',
        workflow_id: wfAId,
        step_order: 2,
        name: '2. Check Sentiment (Conditional Branch)',
        type: 'conditional_branch',
        config: {
          condition_field: 'output.text',
          contains: '[POSITIVE]',
          true_action: 'Proceed to Approval Gate',
          false_action: 'Skip Execution'
        },
        created_at: new Date().toISOString()
      },
      {
        id: 'step-3-approval',
        workflow_id: wfAId,
        step_order: 3,
        name: '3. Executive Approval Gate',
        type: 'approval_gate',
        config: {
          required_role: 'owner',
          timeout_seconds: 300,
          description: 'Requires Org A Owner or Editor approval to finalize DB record creation'
        },
        created_at: new Date().toISOString()
      },
      {
        id: 'step-4-http',
        workflow_id: wfAId,
        step_order: 4,
        name: '4. External Webhook Notification',
        type: 'http_request',
        config: {
          url: 'https://httpbin.org/post',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: { event: 'workflow_approved', status: 'verified' }
        },
        created_at: new Date().toISOString()
      },
      {
        id: 'step-5-db',
        workflow_id: wfAId,
        step_order: 5,
        name: '5. Save Result to PostgreSQL (DB Write)',
        type: 'db_write',
        config: {
          table_name: 'step_data_records',
          operation: 'INSERT',
          include_previous_outputs: true
        },
        created_at: new Date().toISOString()
      }
    ];

    // Seed Triggers for Org A Workflow
    this.workflow_triggers = [
      {
        id: 'trig-manual-a1',
        workflow_id: wfAId,
        type: 'manual',
        config: { label: 'Run Workflow via UI Button' },
        created_at: new Date().toISOString()
      },
      {
        id: 'trig-webhook-a2',
        workflow_id: wfAId,
        type: 'webhook',
        config: { webhook_url: '/api/webhooks/workflow/trig-webhook-a2', secret: 'whsec_acme987654321' },
        created_at: new Date().toISOString()
      }
    ];

    // Execution Runs & Step Runs
    this.workflow_runs = [];
    this.step_runs = [];
    this.step_data_records = [];
  }

  // --- Helper Scoping & Permission Methods ---
  getUserMember(userId, orgId) {
    return this.org_members.find(m => m.user_id === userId && m.org_id === orgId);
  }

  getWorkflowById(workflowId) {
    return this.workflows.find(w => w.id === workflowId);
  }

  // Scope workflows by caller's org_id
  getWorkflowsForOrg(orgId) {
    return this.workflows.filter(w => w.org_id === orgId);
  }

  getWorkflowSteps(workflowId) {
    return this.workflow_steps
      .filter(s => s.workflow_id === workflowId)
      .sort((a, b) => a.step_order - b.step_order);
  }

  getWorkflowTriggers(workflowId) {
    return this.workflow_triggers.filter(t => t.workflow_id === workflowId);
  }

  getWorkflowRun(runId) {
    return this.workflow_runs.find(r => r.id === runId);
  }

  getStepRuns(workflowRunId) {
    return this.step_runs
      .filter(sr => sr.workflow_run_id === workflowRunId)
      .sort((a, b) => a.step_order - b.step_order);
  }

  getOrgUsageStats(orgId) {
    const org = this.organizations.find(o => o.id === orgId);
    if (!org) return null;
    const orgWfs = this.getWorkflowsForOrg(orgId);
    const orgWfIds = new Set(orgWfs.map(w => w.id));
    const orgRuns = this.workflow_runs.filter(r => orgWfIds.has(r.workflow_id));
    
    let totalDuration = 0;
    let completedRuns = 0;
    orgRuns.forEach(r => {
      if (r.started_at && r.completed_at) {
        totalDuration += new Date(r.completed_at).getTime() - new Date(r.started_at).getTime();
        completedRuns++;
      }
    });

    return {
      org_id: org.id,
      org_name: org.name,
      calls_used: org.calls_used,
      calls_allowed: org.calls_allowed,
      total_workflows: orgWfs.length,
      total_runs: orgRuns.length,
      avg_run_duration_ms: completedRuns > 0 ? Math.round(totalDuration / completedRuns) : 0
    };
  }

  // --- State Mutation & Live Event Dispatching ---
  createWorkflowRun(workflowId, triggeredBy = 'manual') {
    const runId = `run-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const run = {
      id: runId,
      workflow_id: workflowId,
      triggered_by: triggeredBy,
      status: 'pending',
      current_step_index: 0,
      error: null,
      started_at: new Date().toISOString(),
      completed_at: null
    };
    this.workflow_runs.push(run);
    this.emit(`run_updated:${runId}`, run);
    return run;
  }

  updateWorkflowRun(runId, updates) {
    const run = this.getWorkflowRun(runId);
    if (!run) return null;
    Object.assign(run, updates);
    this.emit(`run_updated:${runId}`, run);
    return run;
  }

  createStepRun(workflowRunId, step, initialStatus = 'pending') {
    const stepRunId = `sr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const sr = {
      id: stepRunId,
      workflow_run_id: workflowRunId,
      step_id: step.id,
      step_order: step.step_order,
      type: step.type,
      name: step.name,
      status: initialStatus,
      input: step.config,
      output: null,
      error: null,
      attempt_count: 1,
      approved_by: null,
      approved_at: null,
      started_at: new Date().toISOString(),
      completed_at: null
    };
    this.step_runs.push(sr);
    this.emit(`step_run_updated:${workflowRunId}`, sr);
    return sr;
  }

  updateStepRun(stepRunId, updates) {
    const sr = this.step_runs.find(s => s.id === stepRunId);
    if (!sr) return null;
    Object.assign(sr, updates);
    this.emit(`step_run_updated:${sr.workflow_run_id}`, sr);
    return sr;
  }

  incrementOrgQuota(orgId) {
    const org = this.organizations.find(o => o.id === orgId);
    if (org) {
      org.calls_used += 1;
      org.updated_at = new Date().toISOString();
      this.emit(`org_updated:${orgId}`, org);
    }
  }

  addStepDataRecord(workflowRunId, stepId, payload) {
    const record = {
      id: `rec-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      workflow_run_id: workflowRunId,
      step_id: stepId,
      payload,
      created_at: new Date().toISOString()
    };
    this.step_data_records.push(record);
    return record;
  }
}

// Global Singleton Store across Next.js API Routes and WebSocket subscriptions
const globalStoreKey = Symbol.for('AI_WORKFLOW_BUILDER_STORE');
if (!global[globalStoreKey]) {
  global[globalStoreKey] = new WorkflowDatabase();
}

export const dbStore = global[globalStoreKey];

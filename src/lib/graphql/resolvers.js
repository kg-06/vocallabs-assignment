import { dbStore } from '../db/store';
import { handleTriggerWorkflowRun, handleApproveStep } from '../engine/actions';

export const resolvers = {
  Query: {
    organizations: (_, __, context) => {
      // Scoped to caller's org_id
      return dbStore.organizations.filter(o => o.id === context.orgId);
    },
    orgUsageStats: (_, { org_id }, context) => {
      if (org_id !== context.orgId) {
        throw new Error('Forbidden: Cannot view usage stats for another organization');
      }
      return dbStore.getOrgUsageStats(org_id);
    },
    workflows: (_, { org_id }, context) => {
      // Layer 1 Org Isolation Check
      if (org_id !== context.orgId) {
        return []; // Return empty array to guarantee cross-org data isolation
      }
      return dbStore.getWorkflowsForOrg(org_id);
    },
    workflow: (_, { id }, context) => {
      const wf = dbStore.getWorkflowById(id);
      if (!wf || wf.org_id !== context.orgId) {
        return null; // Cross-org direct ID guessing returns null (isolated)
      }
      return wf;
    },
    workflowRuns: (_, { workflow_id }, context) => {
      const wf = dbStore.getWorkflowById(workflow_id);
      if (!wf || wf.org_id !== context.orgId) {
        return [];
      }
      return dbStore.workflow_runs.filter(r => r.workflow_id === workflow_id);
    },
    stepRuns: (_, { workflow_run_id }, context) => {
      const run = dbStore.getWorkflowRun(workflow_run_id);
      if (!run) return [];
      const wf = dbStore.getWorkflowById(run.workflow_id);
      if (!wf || wf.org_id !== context.orgId) {
        return [];
      }
      return dbStore.getStepRuns(workflow_run_id);
    }
  },

  Workflow: {
    steps: (parent) => dbStore.getWorkflowSteps(parent.id),
    triggers: (parent) => dbStore.getWorkflowTriggers(parent.id),
    recent_runs: (parent) => dbStore.workflow_runs
      .filter(r => r.workflow_id === parent.id)
      .sort((a, b) => new Date(b.started_at) - new Date(a.started_at))
      .slice(0, 5)
  },

  WorkflowStep: {
    config: (parent) => typeof parent.config === 'string' ? parent.config : JSON.stringify(parent.config)
  },

  WorkflowTrigger: {
    config: (parent) => typeof parent.config === 'string' ? parent.config : JSON.stringify(parent.config)
  },

  WorkflowRun: {
    step_runs: (parent) => dbStore.getStepRuns(parent.id)
  },

  StepRun: {
    input: (parent) => typeof parent.input === 'string' ? parent.input : JSON.stringify(parent.input || {}),
    output: (parent) => typeof parent.output === 'string' ? parent.output : JSON.stringify(parent.output || {})
  },

  Mutation: {
    createWorkflow: (_, { org_id, name, description }, context) => {
      // Layer 1 Org Check
      if (org_id !== context.orgId) {
        throw new Error('Forbidden: Cannot create workflow in another organization');
      }
      // Layer 1 Role Check: Viewer cannot create workflows
      const member = dbStore.getUserMember(context.userId, context.orgId);
      if (!member || member.role === 'viewer') {
        throw new Error('Forbidden: Viewers are not allowed to create workflows');
      }

      const newWf = {
        id: `wf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        org_id,
        name,
        description: description || '',
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      dbStore.workflows.push(newWf);
      return newWf;
    },

    addWorkflowStep: (_, { workflow_id, name, type, config_json, step_order }, context) => {
      const wf = dbStore.getWorkflowById(workflow_id);
      if (!wf || wf.org_id !== context.orgId) {
        throw new Error('Forbidden: Cannot edit workflow in another organization');
      }

      const member = dbStore.getUserMember(context.userId, context.orgId);
      if (!member || member.role === 'viewer') {
        throw new Error('Forbidden: Viewers cannot modify steps');
      }

      // Layer 2 Step-Level Gating Check:
      // Only an OWNER can add db_write or notify steps!
      const PRIVILEGED_STEPS = ['db_write', 'notify'];
      if (PRIVILEGED_STEPS.includes(type) && member.role !== 'owner') {
        throw new Error(`Layer 2 Security Error: Only organization Owners can add privileged '${type}' steps.`);
      }

      let parsedConfig = {};
      try { parsedConfig = JSON.parse(config_json); } catch (e) { parsedConfig = { raw: config_json }; }

      const existingSteps = dbStore.getWorkflowSteps(workflow_id);
      const newStep = {
        id: `step-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        workflow_id,
        step_order: step_order || (existingSteps.length + 1),
        name,
        type,
        config: parsedConfig,
        created_at: new Date().toISOString()
      };

      dbStore.workflow_steps.push(newStep);
      return newStep;
    },

    addWorkflowTrigger: (_, { workflow_id, type, config_json }, context) => {
      const wf = dbStore.getWorkflowById(workflow_id);
      if (!wf || wf.org_id !== context.orgId) {
        throw new Error('Forbidden: Cannot edit workflow in another organization');
      }

      const member = dbStore.getUserMember(context.userId, context.orgId);
      
      // Layer 2 Gating: Only owner can add webhook triggers!
      if (type === 'webhook' && member?.role !== 'owner') {
        throw new Error(`Layer 2 Security Error: Only organization Owners can add 'webhook' triggers.`);
      }

      let parsedConfig = {};
      try { parsedConfig = JSON.parse(config_json); } catch (e) { parsedConfig = { raw: config_json }; }

      const newTrig = {
        id: `trig-${type}-${Date.now()}`,
        workflow_id,
        type,
        config: parsedConfig,
        created_at: new Date().toISOString()
      };
      dbStore.workflow_triggers.push(newTrig);
      return newTrig;
    },

    triggerWorkflowRun: async (_, { workflow_id }, context) => {
      return handleTriggerWorkflowRun({
        workflow_id,
        user_id: context.userId,
        org_id: context.orgId,
        role: context.role
      });
    },

    approveStep: async (_, { step_run_id, workflow_run_id }, context) => {
      return handleApproveStep({
        step_run_id,
        workflow_run_id,
        user_id: context.userId,
        org_id: context.orgId,
        role: context.role
      });
    }
  }
};

import { dbStore } from '../db/store';
import { executeWorkflowSteps } from './executor';

/**
 * Hasura Action Handler: triggerWorkflowRun
 */
export async function handleTriggerWorkflowRun({ workflow_id, user_id, org_id, role }) {
  const workflow = dbStore.getWorkflowById(workflow_id);
  if (!workflow) {
    return { success: false, error: 'Workflow not found', code: 'NOT_FOUND' };
  }

  // Layer 1 Org Scoping Check: Caller MUST belong to workflow's org
  if (workflow.org_id !== org_id) {
    return { success: false, error: 'Unauthorized: Cross-org workflow access denied', code: 'FORBIDDEN' };
  }

  // Layer 1 Role Permission Check: Viewer CANNOT trigger runs
  const member = dbStore.getUserMember(user_id, org_id);
  if (!member || member.role === 'viewer') {
    return { success: false, error: 'Forbidden: Viewers are not allowed to trigger workflow runs', code: 'FORBIDDEN' };
  }

  // Org Quota Enforcement
  const org = dbStore.organizations.find(o => o.id === org_id);
  if (org && org.calls_used >= org.calls_allowed) {
    return { success: false, error: `Quota Exhausted: Org has used ${org.calls_used}/${org.calls_allowed} allowed calls for this period`, code: 'QUOTA_EXHAUSTED' };
  }

  // Create & Initiate Run
  const run = dbStore.createWorkflowRun(workflow_id, 'manual');

  // Trigger sequential execution asynchronously
  executeWorkflowSteps(run.id).catch(err => {
    console.error(`Background workflow run ${run.id} error:`, err);
  });

  return {
    success: true,
    run_id: run.id,
    status: 'running',
    message: 'Workflow execution initiated successfully'
  };
}

/**
 * Hasura Action Handler: approveStep (Layer 2 Mid-Execution Gate)
 */
export async function handleApproveStep({ step_run_id, workflow_run_id, user_id, org_id, role }) {
  const run = dbStore.getWorkflowRun(workflow_run_id);
  if (!run) {
    return { success: false, error: 'Workflow run not found', code: 'NOT_FOUND' };
  }

  const workflow = dbStore.getWorkflowById(run.workflow_id);
  if (!workflow || workflow.org_id !== org_id) {
    return { success: false, error: 'Forbidden: Cannot approve step in another organization', code: 'FORBIDDEN' };
  }

  // Layer 2 Mid-Execution Security Gate:
  // Must verify approver's role directly against org_members in database!
  const member = dbStore.getUserMember(user_id, org_id);
  if (!member || (member.role !== 'owner' && member.role !== 'editor')) {
    return {
      success: false,
      error: `Forbidden: User role '${member?.role || 'none'}' does not have authority to clear approval gates. Only owner/editor can approve.`,
      code: 'FORBIDDEN'
    };
  }

  const stepRuns = dbStore.getStepRuns(workflow_run_id);
  const stepRun = stepRuns.find(sr => sr.id === step_run_id);

  if (!stepRun) {
    return { success: false, error: 'Step run not found', code: 'NOT_FOUND' };
  }

  if (stepRun.status !== 'paused') {
    return { success: false, error: `Step is in state '${stepRun.status}', not awaiting approval`, code: 'INVALID_STATE' };
  }

  // Clear Approval Gate
  dbStore.updateStepRun(step_run_id, {
    status: 'completed',
    approved_by: user_id,
    approved_at: new Date().toISOString()
  });

  // Increment step index to proceed to next step
  const nextStepIndex = run.current_step_index + 1;
  dbStore.updateWorkflowRun(workflow_run_id, {
    status: 'running',
    current_step_index: nextStepIndex
  });

  // Resume Sequential Execution
  executeWorkflowSteps(workflow_run_id).catch(err => {
    console.error(`Resumed workflow run ${workflow_run_id} error:`, err);
  });

  return {
    success: true,
    run_id: workflow_run_id,
    status: 'resumed',
    message: `Approval gate passed by ${member.role} (${user_id}). Execution resumed.`
  };
}

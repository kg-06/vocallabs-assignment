import { dbStore } from '@/lib/db/store';
import { executeWorkflowSteps } from '@/lib/engine/executor';

export async function POST(req, { params }) {
  try {
    const { triggerId } = await params;
    const body = await req.json().catch(() => ({}));

    // Find trigger
    const trigger = dbStore.workflow_triggers.find(t => t.id === triggerId || t.workflow_id === triggerId);
    
    if (!trigger) {
      return Response.json({ error: `Webhook trigger '${triggerId}' not found` }, { status: 404 });
    }

    const workflow = dbStore.getWorkflowById(trigger.workflow_id);
    if (!workflow) {
      return Response.json({ error: 'Associated workflow not found' }, { status: 404 });
    }

    // Quota check
    const org = dbStore.organizations.find(o => o.id === workflow.org_id);
    if (org && org.calls_used >= org.calls_allowed) {
      return Response.json({ error: 'Org call quota exceeded' }, { status: 429 });
    }

    // Start workflow run via Webhook Trigger
    const run = dbStore.createWorkflowRun(workflow.id, `webhook:${triggerId}`);

    // Record incoming payload as trigger input
    console.log(`[WEBHOOK TRIGGER FIRED]: Trigger ${triggerId} initiated run ${run.id} with payload:`, body);

    // Asynchronously execute workflow steps
    executeWorkflowSteps(run.id).catch(err => {
      console.error(`Webhook triggered run ${run.id} error:`, err);
    });

    return Response.json({
      success: true,
      message: 'Workflow triggered successfully via inbound webhook',
      trigger_id: triggerId,
      workflow_id: workflow.id,
      run_id: run.id,
      status: 'running'
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

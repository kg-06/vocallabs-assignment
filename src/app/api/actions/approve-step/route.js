import { handleApproveStep } from '@/lib/engine/actions';

export async function POST(req) {
  try {
    const body = await req.json();
    
    // Hasura Action Payload Structure
    const stepRunId = body.input?.step_run_id || body.step_run_id;
    const workflowRunId = body.input?.workflow_run_id || body.workflow_run_id;

    const userId = body.session_variables?.['x-hasura-user-id'] || req.headers.get('x-hasura-user-id') || 'usr-alice-111';
    const orgId = body.session_variables?.['x-hasura-org-id'] || req.headers.get('x-hasura-org-id') || 'org-a-1111-1111-1111-111111111111';
    const role = body.session_variables?.['x-hasura-role'] || req.headers.get('x-hasura-role') || 'owner';

    const result = await handleApproveStep({
      step_run_id: stepRunId,
      workflow_run_id: workflowRunId,
      user_id: userId,
      org_id: orgId,
      role
    });

    if (!result.success) {
      return Response.json({ message: result.error, code: result.code }, { status: 400 });
    }

    return Response.json(result);
  } catch (err) {
    return Response.json({ message: err.message }, { status: 500 });
  }
}

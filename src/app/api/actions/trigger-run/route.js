import { handleTriggerWorkflowRun } from '@/lib/engine/actions';

export async function POST(req) {
  try {
    const body = await req.json();
    
    // Hasura Action Payload Structure: { input: { workflow_id: "..." }, session_variables: { ... } }
    const workflowId = body.input?.workflow_id || body.workflow_id;
    
    const userId = body.session_variables?.['x-hasura-user-id'] || req.headers.get('x-hasura-user-id') || 'usr-alice-111';
    const orgId = body.session_variables?.['x-hasura-org-id'] || req.headers.get('x-hasura-org-id') || 'org-a-1111-1111-1111-111111111111';
    const role = body.session_variables?.['x-hasura-role'] || req.headers.get('x-hasura-role') || 'owner';

    const result = await handleTriggerWorkflowRun({
      workflow_id: workflowId,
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

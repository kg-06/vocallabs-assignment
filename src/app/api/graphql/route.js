import { graphql } from 'graphql';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { typeDefs } from '@/lib/graphql/schema';
import { resolvers } from '@/lib/graphql/resolvers';
import { dbStore } from '@/lib/db/store';

const schema = makeExecutableSchema({ typeDefs, resolvers });

function getGraphQLContext(req) {
  // Extract Hasura-style headers
  const userId = req.headers.get('x-hasura-user-id') || 'usr-alice-111';
  const orgId = req.headers.get('x-hasura-org-id') || 'org-a-1111-1111-1111-111111111111';
  const role = req.headers.get('x-hasura-role') || 'owner';

  return { userId, orgId, role };
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { query, variables, operationName } = body;
    const contextValue = getGraphQLContext(req);

    const result = await graphql({
      schema,
      source: query,
      variableValues: variables,
      operationName,
      contextValue
    });

    return Response.json(result);
  } catch (error) {
    return Response.json({ errors: [{ message: error.message }] }, { status: 400 });
  }
}

// Server-Sent Events (SSE) Live Subscription Stream Endpoint
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const workflowRunId = searchParams.get('workflow_run_id');

  if (!workflowRunId) {
    return Response.json({ error: 'Missing workflow_run_id query parameter' }, { status: 400 });
  }

  const stream = new ReadableStream({
    start(controller) {
      const sendStepRuns = () => {
        const stepRuns = dbStore.getStepRuns(workflowRunId);
        const run = dbStore.getWorkflowRun(workflowRunId);
        const payload = `data: ${JSON.stringify({ step_runs: stepRuns, run })}\n\n`;
        controller.enqueue(new TextEncoder().encode(payload));
      };

      // Send initial snapshot
      sendStepRuns();

      // Listen for step run & run status updates
      const listener = () => sendStepRuns();
      dbStore.on(`step_run_updated:${workflowRunId}`, listener);
      dbStore.on(`run_updated:${workflowRunId}`, listener);

      // Keepalive ping every 15 seconds
      const pingInterval = setInterval(() => {
        try {
          controller.enqueue(new TextEncoder().encode(': ping\n\n'));
        } catch (e) {
          clearInterval(pingInterval);
        }
      }, 15000);

      req.signal.addEventListener('abort', () => {
        dbStore.off(`step_run_updated:${workflowRunId}`, listener);
        dbStore.off(`run_updated:${workflowRunId}`, listener);
        clearInterval(pingInterval);
      });
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive'
    }
  });
}

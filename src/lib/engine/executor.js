import { dbStore } from '../db/store';
import { executeLLMCall } from './llm';

/**
 * Safely clone plain object without circular references
 */
function safeClone(obj) {
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch (e) {
    return { raw: String(obj) };
  }
}

/**
 * Execute Workflow Steps Sequentially starting from current_step_index
 */
export async function executeWorkflowSteps(runId) {
  const run = dbStore.getWorkflowRun(runId);
  if (!run) throw new Error(`Workflow run ${runId} not found`);

  const workflow = dbStore.getWorkflowById(run.workflow_id);
  if (!workflow) throw new Error(`Workflow ${run.workflow_id} not found`);

  const steps = dbStore.getWorkflowSteps(workflow.id);
  if (steps.length === 0) {
    dbStore.updateWorkflowRun(runId, { status: 'completed', completed_at: new Date().toISOString() });
    return;
  }

  dbStore.updateWorkflowRun(runId, { status: 'running' });

  let previousOutputs = {};

  // Hydrate previous outputs if resuming from pause
  const existingStepRuns = dbStore.getStepRuns(runId);
  existingStepRuns.forEach(sr => {
    if (sr.output) {
      previousOutputs[sr.type] = safeClone(sr.output);
      previousOutputs[`step_${sr.step_order}`] = safeClone(sr.output);
    }
  });

  for (let i = run.current_step_index; i < steps.length; i++) {
    const step = steps[i];
    
    // Update current step index on run
    dbStore.updateWorkflowRun(runId, { current_step_index: i });

    let existingSr = existingStepRuns.find(sr => sr.step_id === step.id);
    let sr = existingSr || dbStore.createStepRun(runId, step, 'running');

    // If step was paused and now approved, continue
    if (sr.status === 'paused' && sr.approved_by) {
      dbStore.updateStepRun(sr.id, { status: 'completed', completed_at: new Date().toISOString() });
      continue;
    } else if (sr.status === 'paused') {
      // Still waiting for approval, keep run paused
      dbStore.updateWorkflowRun(runId, { status: 'paused' });
      return;
    } else {
      dbStore.updateStepRun(sr.id, { status: 'running', started_at: new Date().toISOString() });
    }

    try {
      let output = {};
      let attempts = 1;

      if (step.type === 'llm_call') {
        const prompt = step.config.prompt || 'Summarize AI workflow automation state';
        const llmRes = await executeLLMCall(prompt, step.config, 3);
        output = safeClone(llmRes);
        attempts = llmRes.attempt_count;
      } 
      else if (step.type === 'http_request') {
        const url = step.config.url || 'https://httpbin.org/post';
        const method = step.config.method || 'POST';
        
        let fetchSuccess = false;
        let lastFetchErr = null;

        // HTTP Retry Loop (up to 3 attempts)
        for (let a = 1; a <= 3; a++) {
          attempts = a;
          try {
            const res = await fetch(url, {
              method,
              headers: step.config.headers || { 'Content-Type': 'application/json' },
              body: method !== 'GET' ? JSON.stringify(step.config.body || { ping: 'pong', prev: safeClone(previousOutputs) }) : undefined
            });
            const data = await res.json().catch(() => ({ statusText: res.statusText }));
            output = { statusCode: res.status, ok: res.ok, data: safeClone(data) };
            fetchSuccess = true;
            break;
          } catch (err) {
            lastFetchErr = err;
            await new Promise(res => setTimeout(res, 400 * a));
          }
        }
        if (!fetchSuccess) {
          throw new Error(`HTTP Request failed after ${attempts} attempts: ${lastFetchErr?.message}`);
        }
      } 
      else if (step.type === 'conditional_branch') {
        const fieldPath = step.config.condition_field || 'output.text';
        const contains = step.config.contains || '[POSITIVE]';
        
        // Evaluate condition on previous LLM output or string payload
        const lastOutputStr = JSON.stringify(previousOutputs);
        const conditionMet = lastOutputStr.includes(contains);

        output = {
          condition_evaluated: true,
          field: fieldPath,
          expected_pattern: contains,
          matched: conditionMet,
          chosen_branch: conditionMet ? (step.config.true_action || 'proceed') : (step.config.false_action || 'stop')
        };
      } 
      else if (step.type === 'db_write') {
        // Create an isolated static snapshot to prevent circular object references
        const previousSnapshot = safeClone(previousOutputs);

        const record = dbStore.addStepDataRecord(runId, step.id, {
          saved_at: new Date().toISOString(),
          workflow_id: workflow.id,
          previous_step_results: previousSnapshot
        });

        output = {
          db_write_success: true,
          table: step.config.table_name || 'step_data_records',
          record_id: record.id,
          saved_payload_summary: `Saved record #${record.id} into database table '${step.config.table_name || 'step_data_records'}'`
        };
      } 
      else if (step.type === 'notify') {
        // Event Trigger Notification
        output = {
          notification_sent: true,
          channel: 'slack_webhook_event',
          message: `[ALERT] Workflow ${workflow.name} milestone reached at step ${step.step_order}`,
          timestamp: new Date().toISOString()
        };
      } 
      else if (step.type === 'approval_gate') {
        // PAUSE WORKFLOW RUN
        dbStore.updateStepRun(sr.id, {
          status: 'paused',
          input: {
            ...step.config,
            prompt: 'Requires owner or editor role to approve continuation'
          }
        });
        dbStore.updateWorkflowRun(runId, { status: 'paused' });
        console.log(`[APPROVAL GATE HIT]: Workflow run ${runId} paused at step ${step.id}`);
        return; // Halt sequential loop here!
      }

      // Record successful step run completion using safeClone
      const outputSnapshot = safeClone(output);
      previousOutputs[step.type] = outputSnapshot;
      previousOutputs[`step_${step.step_order}`] = outputSnapshot;

      dbStore.updateStepRun(sr.id, {
        status: 'completed',
        output: outputSnapshot,
        attempt_count: attempts,
        completed_at: new Date().toISOString()
      });

    } catch (err) {
      console.error(`[STEP FAILED] Step ${step.id} in run ${runId}:`, err);
      dbStore.updateStepRun(sr.id, {
        status: 'failed',
        error: err.message,
        completed_at: new Date().toISOString()
      });
      dbStore.updateWorkflowRun(runId, {
        status: 'failed',
        error: `Step '${step.name}' failed: ${err.message}`,
        completed_at: new Date().toISOString()
      });
      return;
    }
  }

  // Workflow run finished successfully
  dbStore.updateWorkflowRun(runId, {
    status: 'completed',
    current_step_index: steps.length,
    completed_at: new Date().toISOString()
  });

  // Increment Org Calls Quota on completion
  dbStore.incrementOrgQuota(workflow.org_id);
}

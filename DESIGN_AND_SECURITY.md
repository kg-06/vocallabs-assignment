# Architecture & Security Design Write-up

## 1. Schema Design & Data Modeling

The database schema is modeled around strict multi-tenancy, transactional auditability, and node-based step orchestration.

### Key Entities & Relationships:
- **`organizations` → `org_members` → `users`**: Defines organizational boundaries and associates users with roles (`owner`, `editor`, `viewer`).
- **`organizations` → `workflows` → `workflow_steps` & `workflow_triggers`**: Workflows belong strictly to a single organization. Steps are ordered sequentially with step-specific JSON configurations (`llm_call`, `http_request`, `db_write`, `notify`, `conditional_branch`, `approval_gate`). Triggers support both `manual` UI execution and inbound external `webhook` endpoints.
- **`workflows` → `workflow_runs` → `step_runs`**: Each execution generates an isolated `workflow_run` snapshot. Every step within the run creates a tracking record in `step_runs` capturing `attempt_count` (for retries), `input`, `output`, `error`, and approval metadata (`approved_by`, `approved_at`).
- **`step_data_records`**: Target PostgreSQL table storing outputs persisted by `db_write` node steps.
- **`org_usage_stats` (Computed View)**: Aggregates organization-level metrics including total workflows, total runs, `calls_used`, `calls_allowed`, and average run duration.

---

## 2. Two-Layer Permission System Implementation

The platform enforces security across **two distinct layers** rather than relying solely on single-layer database row permissions.

```
                    ┌────────────────────────────────────────────────────────┐
                    │                   Incoming Request                     │
                    └───────────────────────────┬────────────────────────────┘
                                                │
                        ┌───────────────────────▼───────────────────────┐
                        │   Layer 1: Hasura Org + Role Row Scoping      │
                        │  (Matches x-hasura-org-id via org_members)   │
                        └───────────────────────┬───────────────────────┘
                                                │
                                       Allowed? ├─── NO ───► 403 / Null Data (Isolated)
                                                │
                                               YES
                                                │
                        ┌───────────────────────▼───────────────────────┐
                        │  Layer 2: Step-Level & Action Gating          │
                        │  (db_write/notify owner check & approveStep)  │
                        └───────────────────────┬───────────────────────┘
                                                │
                                       Passed?  ├─── NO ───► Explicit Action Rejection
                                                │
                                               YES
                                                │
                                    ┌───────────▼───────────┐
                                    │  Execute Step / Action│
                                    └───────────────────────┘
```

### Layer 1 — Org + Role Scoping (Row & Operation Level)
- **Mechanic**: All Hasura queries, mutations, and actions filter operations by `org_id = X-Hasura-Org-Id`.
- **Role Permissions**:
  - `owner`: Full control over workflows, steps, triggers, runs, and organization membership.
  - `editor`: Can create/edit workflows & steps, and trigger runs. Cannot manage organization membership.
  - `viewer`: Read-only access to workflows, steps, and runs. The `triggerWorkflowRun` mutation and UI Run button are strictly blocked for viewers.
- **Cross-Tenant Isolation**: An editor in Org A cannot query, mutate, trigger, or view any workflow or run in Org B, even when attempting direct ID guessing.

### Layer 2 — Step-Level Gating & Mid-Execution Action Verification
- **Creation Restrictions**: Privileged node step types (`db_write`, `notify`) and `webhook` triggers reach outside the sandbox. Creation/mutation of these steps is restricted to the `owner` role.
- **Mid-Execution Gate (`approveStep` Action Handler)**: Clearing an `approval_gate` cannot be handled by database permissions alone because it represents an asynchronous mid-execution decision. The `approveStep` Action handler queries the database to verify that the approving user holds an `owner` or `editor` role in the workflow's specific organization before clearing the gate and resuming execution.

---

## 3. Approval Gate Pause/Resume & Live Subscriptions

### Execution Flow & Asynchronous Pause Mechanics:
1. **Triggering**: A run is created in `pending` state and sequential execution begins.
2. **Hitting Approval Gate**:
   - When the executor reaches an `approval_gate` step, it sets the `step_runs` status to `paused` and the overall `workflow_runs` status to `paused`.
   - The sequential loop halts, preserving step index state.
3. **Real-time Live Streaming**:
   - The frontend connects to the GraphQL subscription / SSE stream (`stepRunsStream`).
   - The status update instantly broadcasts to the UI without requiring page refresh, displaying a prominent "PAUSED — Awaiting Approval" card and rendering the inline **Approve Step** button.
4. **Resuming Execution**:
   - An authorized user (Owner or Editor) clicks **Approve Step**, invoking the `approveStep` Hasura Action.
   - The Action handler verifies the approver's identity and role, updates `step_runs` with `approved_by` and `approved_at`, sets status to `completed`, and calls `executeWorkflowSteps(workflow_run_id)` to resume execution from the subsequent step.
   - On run completion, the organization's `calls_used` quota counter is automatically incremented.

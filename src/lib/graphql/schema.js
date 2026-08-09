export const typeDefs = `#graphql
  type Organization {
    id: ID!
    name: String!
    calls_used: Int!
    calls_allowed: Int!
    period_start: String!
    period_end: String!
    created_at: String!
    updated_at: String!
  }

  type OrgUsageStats {
    org_id: ID!
    org_name: String!
    calls_used: Int!
    calls_allowed: Int!
    total_workflows: Int!
    total_runs: Int!
    avg_run_duration_ms: Int!
  }

  type Workflow {
    id: ID!
    org_id: ID!
    name: String!
    description: String
    status: String!
    created_at: String!
    updated_at: String!
    steps: [WorkflowStep!]!
    triggers: [WorkflowTrigger!]!
    recent_runs: [WorkflowRun!]!
  }

  type WorkflowStep {
    id: ID!
    workflow_id: ID!
    step_order: Int!
    name: String!
    type: String!
    config: String!
    created_at: String!
  }

  type WorkflowTrigger {
    id: ID!
    workflow_id: ID!
    type: String!
    config: String!
    created_at: String!
  }

  type WorkflowRun {
    id: ID!
    workflow_id: ID!
    triggered_by: String!
    status: String!
    current_step_index: Int!
    error: String
    started_at: String!
    completed_at: String
    step_runs: [StepRun!]!
  }

  type StepRun {
    id: ID!
    workflow_run_id: ID!
    step_id: ID!
    step_order: Int!
    type: String!
    name: String
    status: String!
    input: String
    output: String
    error: String
    attempt_count: Int!
    approved_by: String
    approved_at: String
    started_at: String!
    completed_at: String
  }

  type WorkflowActionResult {
    success: Boolean!
    run_id: String
    status: String
    message: String
    error: String
    code: String
  }

  type Query {
    organizations: [Organization!]!
    orgUsageStats(org_id: ID!): OrgUsageStats
    workflows(org_id: ID!): [Workflow!]!
    workflow(id: ID!): Workflow
    workflowRuns(workflow_id: ID!): [WorkflowRun!]!
    stepRuns(workflow_run_id: ID!): [StepRun!]!
  }

  type Mutation {
    createWorkflow(org_id: ID!, name: String!, description: String): Workflow!
    addWorkflowStep(workflow_id: ID!, name: String!, type: String!, config_json: String!, step_order: Int): WorkflowStep!
    addWorkflowTrigger(workflow_id: ID!, type: String!, config_json: String!): WorkflowTrigger!
    triggerWorkflowRun(workflow_id: ID!): WorkflowActionResult!
    approveStep(step_run_id: ID!, workflow_run_id: ID!): WorkflowActionResult!
  }

  type Subscription {
    stepRunsStream(workflow_run_id: ID!): [StepRun!]!
    workflowRunStream(run_id: ID!): WorkflowRun!
  }
`;

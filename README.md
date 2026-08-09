# AI Agent Workflow Builder (Mini n8n)

Full-stack AI Agent Workflow Builder built with **Nhost**, **Hasura GraphQL Engine**, **PostgreSQL**, **GraphQL (Queries, Mutations, Subscriptions)**, and **Next.js**.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fkg-06%2Fvocallabs-assignment)

---

## Features & Highlights

- **Multi-Tenant Org & Role Architecture**: Full support for multiple organizations (`Org A`, `Org B`) and roles (`owner`, `editor`, `viewer`).
- **Two-Layer Permission System**:
  - **Layer 1 (Org + Role Scoping)**: Row-level isolation by `org_id` via `org_members`. Viewers cannot trigger runs. Editors cannot touch other orgs.
  - **Layer 2 (Step-Level Gating & Action Verification)**: Privileged step creation (`db_write`, `notify`, `webhook`) restricted to `owner`. Mid-execution `approveStep` Action handler validates approver role before resuming.
- **6 Step Types (Nodes)**: `llm_call` (with automatic retry loop), `http_request` (with retries), `db_write`, `notify`, `conditional_branch`, `approval_gate`.
- **Multiple Trigger Options**:
  - **Manual**: UI Run button click.
  - **Webhook**: Inbound external HTTP POST endpoint (`/api/webhooks/workflow/[triggerId]`).
- **Real-Time Live Subscriptions**: GraphQL subscription stream (`stepRunsStream`) broadcasting step-by-step progress, output logs, and paused approval states live without page refresh.
- **Quota & Usage Aggregation**: Computed field view tracking monthly org calls used vs allowed.

---

## Tech Stack

- **Backend / Database / GraphQL**: Nhost, Hasura GraphQL Engine, PostgreSQL, Node.js.
- **Frontend**: Next.js 15 (App Router), React 19, Tailwind CSS, Lucide Icons.
- **AI Integrations**: Google Gemini API (`@google/generative-ai`) with retries + realistic offline fallback stub.

---

## Deploying to Vercel (1-Click)

1. Open [https://vercel.com/new](https://vercel.com/new) in your browser.
2. Select repository **`kg-06/vocallabs-assignment`**.
3. Click **Deploy**. Vercel will automatically build and publish the Next.js app with zero configuration required!

---

## Local Quick Start

### 1. Prerequisites
- Node.js (v18+) & npm

### 2. Installation
```bash
# Clone repository and install dependencies
git clone https://github.com/kg-06/vocallabs-assignment.git
cd vocallabs-assignment
npm install
```

### 3. Environment Setup (Optional for Real Gemini API)
Copy `.env.example` to `.env.local`:
```bash
GEMINI_API_KEY=your_gemini_api_key_here
```
> *Note: If no API key is provided, the application automatically uses a disclosed realistic LLM step simulator with configurable latency so that the entire workflow and live subscription run smoothly without requiring external keys.*

### 4. Running the App locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Nhost & Hasura Configuration Files

The repository includes complete Nhost CLI and Hasura configuration metadata:
- `nhost/nhost.toml`: Nhost project configuration.
- `nhost/migrations/default/1000_init_schema/up.sql`: Complete PostgreSQL schema, tables, foreign keys, and `org_usage_stats` computed view.
- `nhost/migrations/default/1000_init_schema/down.sql`: Rollback script.
- `nhost/metadata/tables.yaml`: Hasura table tracking and Layer 1 org-scoped row permissions.
- `nhost/metadata/actions.yaml`: Hasura Action definitions (`triggerWorkflowRun` & `approveStep`).

---

## Demonstrating the Final Task Scenario

1. Open the app at `http://localhost:3000` (or your live Vercel URL).
2. Use the **Organization & User Switcher** in the top header:
   - **Alice (Org A Owner)**: Build or edit the multi-step workflow (`LLM Call` -> `Conditional Branch` -> `Approval Gate` -> `HTTP Request` -> `DB Write`).
   - Click **Run Workflow** (Manual Trigger) or click **Fire Inbound Webhook HTTP POST** (Webhook Trigger).
3. Switch to **Live Subscription Stream** tab:
   - Watch step-by-step progress stream live.
   - When execution hits **Step #3 (Executive Approval Gate)**, the run pauses with status `PAUSED`.
4. Switch user context to **Charlie (Org A Viewer)**:
   - Notice the **Approve Step** button is disabled with permission warnings.
5. Switch user context to **Bob (Org A Editor)** or **Alice (Org A Owner)**:
   - Click **Approve & Resume**. The Action handler verifies credentials, clears the gate, and completes remaining steps.
6. Switch context to **Tony (Org B Owner)**:
   - Go to **Final Task Verification Matrix** tab and click **Run Security Audit Suite**.
   - Direct queries, mutations, triggers, and approvals targeting Org A resources return `null` or `403 FORBIDDEN` (proving airtight cross-tenant isolation).

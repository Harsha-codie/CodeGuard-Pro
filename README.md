<p align="center">
  <img src="https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js" alt="Node.js" />
  <img src="https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=for-the-badge&logo=postgresql" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma" alt="Prisma" />
  <img src="https://img.shields.io/badge/Tree--Sitter-WASM%20AST-00599C?style=for-the-badge" alt="Tree-Sitter" />
  <img src="https://img.shields.io/badge/Gemini%202.5-AI%20Synthesizer-8E75C2?style=for-the-badge&logo=google" alt="Gemini AI" />
  <img src="https://img.shields.io/badge/GitHub-App%20Integration-181717?style=for-the-badge&logo=github" alt="GitHub App" />
</p>

# 🛡️ CodeGuard Pro

> **Autonomous AI-Powered Code Compliance, AST Security Analysis & Auto-Healing Platform for GitHub Pull Requests**

CodeGuard Pro is an enterprise-grade **GitHub App & Static Analysis Platform** that automatically evaluates pull requests for security vulnerabilities, syntax patterns, and compliance standards in real time. It pairs high-speed **Tree-sitter WASM Abstract Syntax Tree (AST)** parsing with **Google Gemini AI Rule Synthesis** and an **Autonomous 4-Stage RepoHealer Pipeline** that can discover test failures, generate verified patches in Docker sandboxes, and automatically open remediating Pull Requests.

<div align="center">

![Project Status](https://img.shields.io/badge/Project%20Status-95%25%20Complete%20(Production--Ready%20Core)-brightgreen?style=flat-square)
![Build Status](https://img.shields.io/badge/Build-Passing-success?style=flat-square)
![Rules Library](https://img.shields.io/badge/Enforced%20Rules-50%2B%20AST%20Rules-blue?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

</div>

---

## 📋 Table of Contents

- [Executive Overview](#-executive-overview)
- [System Architecture](#-system-architecture)
- [Core Implemented Features Breakdown](#-core-implemented-features-breakdown)
  - [1. Dual-Engine Static Code Analysis (Tree-Sitter WASM AST)](#1-dual-engine-static-code-analysis-tree-sitter-wasm-ast)
  - [2. Language-Independent Abstract Rule Architecture](#2-language-independent-abstract-rule-architecture)
  - [3. Gemini 2.5 Flash AI Rule Synthesizer](#3-gemini-25-flash-ai-rule-synthesizer)
  - [4. Autonomous RepoHealer Pipeline (Self-Healing CI/CD)](#4-autonomous-repohealer-pipeline-self-healing-cicd)
  - [5. GitHub App & PR Review Automation](#5-github-app--pr-review-automation)
  - [6. Enterprise Notifications & Issue Tracking (Slack & Jira)](#6-enterprise-notifications--issue-tracking-slack--jira)
  - [7. 21st.dev Cyber Sentinel UI & Live Radar Telemetry](#7-21stdev-cyber-sentinel-ui--live-radar-telemetry)
  - [8. PR Analysis Logs & Interactive Diff Inspector](#8-pr-analysis-logs--interactive-diff-inspector)
- [Tech Stack](#-tech-stack)
- [Project Directory Structure](#-project-directory-structure)
- [Installation & Setup](#-installation--setup)
- [API Reference](#-api-reference)
- [Implementation Status Matrix](#-implementation-status-matrix)
- [Future Enhancements (Phase 2 Scope)](#-future-enhancements-phase-2-scope)
- [Contributing](#-contributing)
- [Author & License](#-author--license)

---

## 🎯 Executive Overview

Modern software development organizations face severe bottlenecks in security enforcement:
- **Security vulnerabilities** slip past peer reviews (hardcoded secrets, weak cryptographic primitives, injection risks, disabled SSL).
- **Inconsistent code compliance** leads to architecture drift across multi-language repositories.
- **Manual reviews are sluggish** and fail to provide instant, line-specific remediation guidance.
- **Broken builds and test regressions** require tedious manual triage, branch creation, and code patching.

### 💡 The CodeGuard Pro Solution
CodeGuard Pro provides an end-to-end autonomous security & compliance lifecycle:
1. **Instant Webhook Ingestion**: Listens to GitHub PR events (`opened`, `synchronize`, `reopened`) via secure HMAC-SHA256 webhooks.
2. **Deep Semantic AST Parsing**: Uses WebAssembly-compiled Tree-sitter grammars (JavaScript, TypeScript, Python, Java, Go, Rust, C) to inspect code syntax structures rather than brittle regex alone.
3. **Automated GitHub Enforcement**: Sets GitHub Commit Check Statuses (`pending` → `success` / `failure`), posts inline review comments with syntax highlighting and suggested diffs, and provides comprehensive Markdown summary tables.
4. **Autonomous Self-Healing**: Automatically clones repositories, discovers and runs test suites inside Docker sandboxes, generates AI-driven patches, and opens verified Pull Requests with zero human intervention required.
5. **Real-Time Enterprise Integrations**: Dispatches rich Slack notification cards with top violations and automatically creates Jira tickets for critical severity security incidents.

---

## 🏗️ System Architecture

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                     GITHUB ECOSYSTEM                                             │
│  ┌───────────────────────┐             Webhook Events             ┌───────────────────────────┐  │
│  │ Pull Request Created/ │ ──────────────────────────────────────▶│  smee.io / Direct Gateway  │  │
│  │ Synchronized / Push   │                                        │  (HMAC-SHA256 Verified)   │  │
│  └───────────────────────┘                                        └─────────────┬─────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────┼────────────────┘
                                                                                  │
                                                                                  ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   CODEGUARD PRO CORE ENGINE                                      │
│                                                                                                  │
│   ┌──────────────────────────────────────────────────────────────────────────────────────────┐   │
│   │                                Next.js 14 API Subsystem                                  │   │
│   │  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │   │
│   │  │  Webhook Handler │  │  Rule Synthesizer│  │  RepoHealer API  │  │  Telemetry Stats │  │   │
│   │  │  /api/github/*   │  │  /api/rules/*    │  │  /api/repo-heal  │  │  /api/dashboard  │  │   │
│   │  └────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘  └──────────────────┘  │   │
│   └───────────┼─────────────────────┼─────────────────────┼──────────────────────────────────┘   │
│               │                     │                     │                                      │
│               ▼                     ▼                     ▼                                      │
│   ┌──────────────────────┐┌───────────────────┐┌─────────────────────────────────────────────┐   │
│   │  Tree-Sitter WASM    ││ Gemini 2.5 Flash  ││ Autonomous RepoHealer Pipeline              │   │
│   │  AST Analysis Engine ││ Rule Synthesizer  ││ • RepoCloner (Git Auth)                     │   │
│   │  • JS/TS, Py, Java   ││ • Natural Lang -> ││ • TestRunner (Docker Sandbox)               │   │
│   │  • Abstract Adapters ││   AST S-Expression││ • LangGraph Multi-Agent Fixer               │   │
│   │  • 50+ Core Rules    ││ • Sandbox Verify  ││ • BranchManager & PRCreator                 │   │
│   └───────────┬──────────┘└───────────────────┘└──────────┬──────────────────────────────────┘   │
│               │                                           │                                      │
│               ▼                                           ▼                                      │
│   ┌──────────────────────────────────────────────────────────────────────────────────────────┐   │
│   │                     PostgreSQL Database (Prisma ORM / Supabase)                          │   │
│   │  Users • Projects • AbstractRules • LanguageAdapters • Analyses • Violations • RepoHeal  │   │
│   └──────────────────────────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────────┬────────────────┘
                                                                                  │
                ┌─────────────────────────────────┬───────────────────────────────┴────────────────┐
                ▼                                 ▼                                                ▼
┌───────────────────────────────┐ ┌───────────────────────────────┐ ┌──────────────────────────────────────────┐
│      GITHUB PR AUTOMATION     │ │    ENTERPRISE DISPATCH        │ │      21st.dev CYBER SENTINEL UI          │
│ • Commit Status: Pass/Fail    │ │ • Slack Webhook Alert Cards   │ │ • Dynamic Canvas Eye Tracking & Radar    │
│ • Inline Review Comments      │ │ • Jira Ticket Auto-Creation   │ │ • Bento Cards with Holographic Glass     │
│ • Remediation Diff Blocks     │ │   for CRITICAL Violations     │ │ • Real-Time SSE Terminal & PR History    │
└───────────────────────────────┘ └───────────────────────────────┘ └──────────────────────────────────────────┘
```

---

## ✨ Core Implemented Features Breakdown

### 1. Dual-Engine Static Code Analysis (Tree-Sitter WASM AST)
- **High-Precision Semantic Parsing**: Integrates WebAssembly-compiled Tree-sitter parsers (`web-tree-sitter`) for JavaScript, TypeScript, Python, Java, Go, Rust, and C.
- **Node-Level S-Expression Queries**: Identifies security and architectural patterns by inspecting the concrete syntax tree rather than simple string matching, preventing false positives from comments or variable naming.
- **Fall-Through Pattern Engine**: Combines AST queries with a 30+ rule high-speed pattern engine for multi-language vulnerability detection.
- **Severity-Tiered Classification**: Enforces strict tiers (`CRITICAL`, `HIGH`, `WARNING`, `MEDIUM`, `LOW`, `INFO`).

### 2. Language-Independent Abstract Rule Architecture
- **50+ Pre-Configured Enterprise Rules**: Enforces standards across 7 distinct categories:
  - 🔐 **Security** (No `eval()`, hardcoded secrets, weak hashes MD5/SHA1, insecure random, SSL verification bypass, pickle deserialization).
  - 📋 **Best Practices** (Proper exception handling, resource closing, SQL parameterized queries).
  - ⚡ **Performance** (Inefficient DOM queries, synchronous I/O in event loops).
  - 🏷️ **Naming Conventions** (camelCase, PascalCase, SNAKE_CASE enforcement).
  - 🎨 **Code Smells & Style** (Dead code elimination, complexity limits, deep nesting).
- **AbstractRule & LanguageAdapter Schema**: Allows a single high-level rule definition (e.g., `no-eval` or `no-hardcoded-secrets`) to automatically compile into language-specific Tree-sitter queries for JavaScript, Python, and Java.

### 3. Gemini 2.5 Flash AI Rule Synthesizer
- **Natural Language to AST Translation**: Allows users to type plain English compliance requirements (e.g., *"All constants must be UPPER_SNAKE_CASE"* or *"Prevent importing unsafe subprocess module in Python"*).
- **Google Gemini 2.5 Integration**: Uses specialized system prompts with few-shot AST schema examples to generate valid Tree-sitter Scheme queries.
- **Instant Template Matching & Sandbox Validation**: Checks against pre-compiled AST query templates before hitting the LLM for sub-millisecond response times, accompanied by detailed explanations of AST node captures.

### 4. Autonomous RepoHealer Pipeline (Self-Healing CI/CD)
- **4-Stage Automated Repair Workflow**:
  1. **Stage 1 (Clone)**: Authenticates via GitHub App installation tokens and clones the target repository.
  2. **Stage 2 (Test Discovery & Docker Sandbox)**: Discovers existing test suites (`npm test`, `pytest`, `mvn test`) and executes them within an isolated, sandboxed container.
  3. **Stage 3 (LangGraph Multi-Agent Fix Generation)**: Multi-agent coordination (`CIAgent`, `FixAgent`, `Orchestrator`) analyzes AST violations and failing test traces to synthesize targeted patches.
  4. **Stage 4 (Branch & Pull Request Creation)**: Auto-creates a healing branch (`TEAM_LEADER_AI_Fix`), commits the patch, pushes to GitHub, and opens a Pull Request with a comprehensive description and unified diff breakdown.
- **Live Terminal & SSE Streaming**: The `/repo-heal` dashboard page connects via Server-Sent Events (SSE) to display real-time build logs inside a glassmorphic terminal.

### 5. GitHub App & PR Review Automation
- **GitHub Commit Status API Enforcement**: Immediately posts a `pending` status on the PR commit SHA, updating to `success` or `failure` upon scan completion with direct links to the dashboard audit log.
- **Inline Multi-Line PR Comments**: Formats line-specific code annotations directly on the GitHub PR diff with syntax-highlighted code snippets and native GitHub `suggestion` blocks for 1-click fixes.
- **Smart Summary Fallback**: If file-level inline comments exceed GitHub rate boundaries, automatically falls back to an executive Markdown summary comment with issue tables grouped by severity.

### 6. Enterprise Notifications & Issue Tracking (Slack & Jira)
- **Real-Time Slack Webhook Cards**: Formats analysis events into Slack Block Kit cards featuring commit SHAs, author metadata, severity indicators, and the top 5 critical violations.
- **Automated Jira Ticket Dispatch**: For any PR containing `CRITICAL` severity violations, automatically creates an issue in Atlassian Jira with reproduction snippets, attaching the Jira ticket link directly to the GitHub PR.

### 7. 21st.dev Cyber Sentinel UI & Live Radar Telemetry
- **Dynamic Cyber Sentinel AI Guardian**: Interactive HTML5 Canvas background with real-time cursor tracking, scanning laser animations, holographic grid horizon, and dynamic status responsiveness.
- **Spotlight Bento Grid**: Cursor-following radial spotlight borders and glassmorphism styling (`backdrop-filter: blur(16px)`).
- **Sentinel Radar HUD**: Live SVG radar scanner computing overall compliance rate, active rule counts, and live PR evaluation telemetry.

### 8. PR Analysis Logs & Interactive Diff Inspector
- **Full Audit Trail (`/history`)**: Searchable and filterable table indexing all scanned pull requests, repositories, commit hashes, and violation totals.
- **Visual Code Diff Modal**: Body-scroll-locked unified diff viewer allowing engineers to inspect the exact line and snippet that triggered a compliance failure.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 14 (App Router), React 18, Tailwind CSS, Vanilla CSS Design System, Lucide Icons, HTML5 Canvas |
| **Backend & API** | Next.js API Route Handlers, Node.js 18+, Server-Sent Events (SSE), Octokit / GitHub REST & GraphQL APIs |
| **Static Code Analysis** | WebAssembly Tree-Sitter (`web-tree-sitter`), Abstract Syntax Tree (AST) Scheme Query Engine, Regex Pattern Engine |
| **Artificial Intelligence** | Google Gemini 2.5 Flash, LangGraph Multi-Agent Orchestrator (`FixAgent`, `CIAgent`) |
| **Database & ORM** | PostgreSQL (Supabase), Prisma ORM (AbstractRule, LanguageAdapter, Project, Analysis, Violation models) |
| **Security & Auth** | NextAuth.js (GitHub OAuth 2.0), HMAC-SHA256 Webhook Signature Verification, GitHub App Installation Tokens |
| **Sandbox & Runners** | Docker Container Isolation, Jest, PyTest, Maven test runners |
| **Integrations** | GitHub Apps API, Atlassian Jira REST API, Slack Webhook API, Smee.io |

---

## 📁 Project Directory Structure

```
CodeGuard-Pro/
├── web/                                  # Next.js 14 Full-Stack Web Application
│   ├── app/
│   │   ├── (auth)/login/                # GitHub OAuth 2.0 Authentication
│   │   ├── (dashboard)/
│   │   │   ├── dashboard/               # Sentinel Radar Telemetry & Bento Metrics
│   │   │   ├── projects/                # Connected Repositories Management (CRUD)
│   │   │   ├── rules/                   # Rule Library & Catalog (50+ AST Rules)
│   │   │   │   ├── new/                 # Gemini AI Rule Synthesizer & Sandbox
│   │   │   │   └── templates/           # Pre-built Security & Compliance Templates
│   │   │   ├── repo-heal/               # Autonomous 4-Stage RepoHealer Pipeline & Terminal
│   │   │   ├── history/                 # PR Analysis Audit Logs & Visual Diff Modal
│   │   │   ├── integrations/            # GitHub App, Slack, and Jira Settings
│   │   │   └── settings/                # User & Workspace Configuration
│   │   ├── api/
│   │   │   ├── github/webhook/          # 🔥 Core PR Event Webhook & Analyzer
│   │   │   ├── github/installations/    # GitHub App Installation Management
│   │   │   ├── github/sync/             # Repository Auto-Sync
│   │   │   ├── rules/generate/          # Gemini AI Natural Language -> AST Synthesizer
│   │   │   ├── repo-heal/               # RepoHealer Execution & SSE Stream
│   │   │   ├── dashboard/stats/         # Live Telemetry & Compliance Aggregator
│   │   │   ├── notifications/           # Slack Webhook Dispatch
│   │   │   └── analyses/                # PR Audit History Queries
│   │   └── globals.css                  # Cyber Sentinel Design Tokens & Animations
│   ├── components/
│   │   ├── CyberSentinelBackground.js   # Interactive Canvas Sentinel Eye & Scanlines
│   │   ├── SentinelRadarWidget.js       # Holographic Radar Telemetry Display
│   │   ├── SpotlightCard.js             # 21st.dev Radial Cursor-Tracking Cards
│   │   └── Sidebar.js                   # Navigation & Health Status Bar
│   └── lib/
│       ├── ast-analyzer.js              # Tree-Sitter WASM Grammar Loader & Query Engine
│       ├── github-app.js                # GitHub App JWT & Installation Token Auth
│       ├── jira.js                      # Atlassian Jira Ticket Generator
│       └── repo-healer/                 # Autonomous Self-Healing Engine
│           ├── cloner.js                # Authenticated Git Cloner
│           ├── test-runner.js           # Test Suite Discovery & Docker Runner
│           ├── analyzer.js              # AST & Failure Diagnosis
│           ├── branch-manager.js        # Git Healing Branch Orchestrator
│           ├── pr-creator.js            # Auto PR Creator with Unified Diffs
│           └── agents/                  # LangGraph Multi-Agent Orchestration
├── database/                            # Database Management & Migrations
│   ├── schema.prisma                    # Prisma Multi-Model PostgreSQL Schema
│   ├── seed-all.js                      # Master Seed Pipeline
│   ├── seed-abstract-rules.js           # 50 Language-Independent AST Rules
│   └── seed-language-adapters.js        # JS, TS, Python, Java Tree-Sitter Mappings
└── worker/                              # Distributed Queue Workers (BullMQ / Redis)
    └── src/
        ├── analysis/ast/                # WASM Tree-Sitter Analysis Engine
        └── integrations/                # Slack & Jira Worker Dispatchers
```

---

## 🚀 Complete Local Setup & GitHub Webhook Guide

Follow every step below to run **CodeGuard Pro** locally with all features enabled (GitHub login, AI rule creation, inline PR review comments & AI fix suggestions, and autonomous RepoHeal with Docker sandbox).

### Prerequisites

| Requirement | Version / Notes | Needed For |
|---|---|---|
| **Node.js** | v18+ (v20 LTS recommended) | Web app, database scripts, Smee CLI |
| **PostgreSQL** | [Supabase](https://supabase.com/) (free, recommended) or local PostgreSQL | Storing users, projects, rules, PR analyses, violations |
| **Git** | Any recent version | Cloning target repositories during RepoHeal |
| **GitHub Account** | With access to create OAuth Apps, GitHub Apps, and/or repo webhooks | Login, webhooks, PR reviews, RepoHeal branches & PRs |
| **Google Gemini API Key** | From [Google AI Studio](https://aistudio.google.com/app/apikey) | AI Rule Synthesizer, PR AI fix suggestions, RepoHeal `FixAgent` |
| **Docker Desktop** *(Recommended)* | Running Linux containers | Isolated test execution in RepoHeal (`codeguard-sandbox:v2`); falls back to local execution if off |
| **Redis** *(Optional)* | v5.0+ (Docker or Upstash) | Distributed BullMQ queue & rate limiting; falls back to inline + in-memory mode |

---

### Step 1: Clone & Install Dependencies

```bash
git clone https://github.com/Harsha-codie/CodeGuard-Pro.git
cd CodeGuard-Pro

# 1. Web app dependencies
cd web
npm install

# 2. Database seeder dependencies
cd ../database
npm install

# 3. Optional background worker (only needed if using Redis)
cd ../worker
npm install

cd ..
```

---

### Step 2: Set Up PostgreSQL Database

#### Option A: Supabase (Recommended)
1. Create a free project at https://supabase.com/
2. Go to **Project Settings → Database → Connection string → Session pooler** (URI format).
3. Copy the connection string:
   ```text
   postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres
   ```
   > **Note:** Free Supabase projects pause after inactivity. Make sure the project is **Active** before running CodeGuard.

#### Option B: Local PostgreSQL
```bash
createdb codeguard
# Connection string:
# postgresql://postgres:<PASSWORD>@localhost:5432/codeguard
```

---

### Step 3: Set Up Smee.io (Local Webhook Forwarding)

GitHub cannot send webhooks directly to `http://localhost:3000`. Use **Smee.io** to forward GitHub events to your machine:

1. Visit https://smee.io/ and click **"Start a new channel"**.
2. Copy your unique channel URL, e.g.:
   ```text
   https://smee.io/YOUR_SMEE_CHANNEL
   ```
3. You can run Smee either globally or with `npx`:
   ```bash
   # Option A: Install globally once
   npm install -g smee-client
   smee -u https://smee.io/YOUR_SMEE_CHANNEL -t http://localhost:3000/api/github/webhook

   # Option B: Run without global install
   npx smee-client -u https://smee.io/YOUR_SMEE_CHANNEL -t http://localhost:3000/api/github/webhook

   # Option C: Update the "smee" script in web/package.json and run:
   cd web
   npm run smee
   ```
   > **Important:** The forward target **must** include the exact webhook route path: `http://localhost:3000/api/github/webhook`.

---

### Step 4: Create a GitHub OAuth App (Required for Login)

1. Go to **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App** (`https://github.com/settings/developers`).
2. Fill in the exact fields:

| Field | Value |
|---|---|
| **Application name** | `CodeGuard Pro (Local)` |
| **Homepage URL** | `http://localhost:3000` |
| **Authorization callback URL** | `http://localhost:3000/api/auth/callback/github` |

3. Click **Register application**.
4. Copy the **Client ID** → save as `GITHUB_CLIENT_ID`.
5. Click **Generate a new client secret** → copy immediately and save as `GITHUB_CLIENT_SECRET`.

---

### Step 5: Configure GitHub Webhooks (GitHub App *or* Repository Webhook)

Choose **Option A (recommended)** for full integration including GitHub Check Runs and automatic installation sync, or **Option B** for quick single-repository webhook setup.

#### Option A: Create a GitHub App *(Recommended)*
1. Go to **GitHub → Settings → Developer settings → GitHub Apps → New GitHub App** (`https://github.com/settings/apps`).
2. Fill in the webhook & app settings:

| Field | Value |
|---|---|
| **GitHub App name** | `codeguard-<yourname>` (must be globally unique) |
| **Homepage URL** | `http://localhost:3000` |
| **Webhook → Active** | ✅ Checked |
| **Webhook URL** | `https://smee.io/YOUR_SMEE_CHANNEL` |
| **Webhook secret** | A secret string of your choice (e.g., generated with `openssl rand -hex 20`) — must match `GITHUB_WEBHOOK_SECRET` in `web/.env` |

3. Set **Repository permissions**:
   - **Checks:** `Read and write` *(required for GitHub Check Runs)*
   - **Commit statuses:** `Read and write` *(required for pending/success/failure commit badges)*
   - **Contents:** `Read and write` *(required for RepoHeal branches & commits; Read-only if only scanning PRs)*
   - **Metadata:** `Read-only`
   - **Pull requests:** `Read and write` *(required for inline review comments, AI suggestion blocks, and RepoHeal PRs)*

4. Under **Subscribe to events**, check:
   - ✅ **Pull request** *(analyzes `opened`, `synchronize`, and `reopened` actions)*
   - ⬜ **Push** *(optional — received and safely ignored by the webhook handler)*
   - *(Note: `installation` and `ping` events are delivered automatically by GitHub Apps.)*

5. Click **Create GitHub App**.
6. Copy the **App ID** → save as `GITHUB_APP_ID`.
7. Scroll to **Private keys** → click **Generate a private key** (downloads a `.pem` file). Keep this file out of git and convert its newlines to `\n` for `GITHUB_APP_PRIVATE_KEY`.
8. In the left sidebar click **Install App** and install it on the repository (or account) you want to monitor.

#### Option B: Direct Repository Webhook *(Quick Setup)*
If you are using a Personal Access Token (`GITHUB_TOKEN`) instead of a GitHub App private key:
1. Open your target repository on GitHub → **Settings → Webhooks → Add webhook**.
2. Fill in every option exactly as shown:

| Option | Value |
|---|---|
| **Payload URL** | `https://smee.io/YOUR_SMEE_CHANNEL` |
| **Content type** | `application/json` |
| **Secret** | Exact same value as `GITHUB_WEBHOOK_SECRET` in `web/.env` |
| **SSL verification** | ✅ **Enable SSL verification** |
| **Which events would you like to trigger this webhook?** | Select **Let me select individual events** → check ✅ **Pull requests** *(uncheck Push unless you want ignored push logs)* |
| **Active** | ✅ Checked |

3. Click **Add webhook**. GitHub immediately sends a `ping` event — verify it arrives in your Smee terminal and returns HTTP `200` (`{"received":true,"event":"ping","message":"Pong!"}`).

> **How Webhook Verification Works:** `/api/github/webhook` validates `x-hub-signature-256` using HMAC-SHA256 with `GITHUB_WEBHOOK_SECRET`. In `NODE_ENV=development`, mismatched/missing signatures log a warning and bypass verification; in production, invalid signatures are rejected with HTTP `401`.

> **PAT vs. GitHub App Note:** When `GITHUB_APP_PRIVATE_KEY` is omitted, CodeGuard falls back to `GITHUB_TOKEN` (create at `https://github.com/settings/tokens`). A **fine-grained PAT** needs Repository permissions: **Contents (Read & write)**, **Pull requests (Read & write)**, and **Commit statuses (Read & write)**. Note that GitHub's **Checks API** (`checks.create`) only works with a **GitHub App installation token** — with a PAT, CodeGuard automatically falls back to Commit Statuses.

---

### Step 6: Configure Environment Variables

Never commit `.env` or `.pem` files to Git.

#### 1. Create `web/.env`
```env
# Database (Supabase Session Pooler or Local PostgreSQL)
DATABASE_URL="postgresql://postgres:password@aws-0-region.pooler.supabase.com:5432/postgres"

# NextAuth (GitHub OAuth Login)
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="generate-a-random-32-char-string-here"

# GitHub OAuth App (from Step 4)
GITHUB_CLIENT_ID="your-github-oauth-client-id"
GITHUB_CLIENT_SECRET="your-github-oauth-client-secret"

# GitHub App (from Step 5 Option A)
GITHUB_APP_ID="123456"
GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"

# GitHub Webhook Secret (must match GitHub App or Repo Webhook Secret)
GITHUB_WEBHOOK_SECRET="your-webhook-secret"

# GitHub Personal Access Token (fallback if GITHUB_APP_PRIVATE_KEY is not set)
GITHUB_TOKEN="github_pat_or_ghp_token"

# Google Gemini AI (Rule Synthesizer, PR AI fixes, RepoHeal FixAgent)
GEMINI_API_KEY="your-gemini-api-key"
# Optional: override the primary model (defaults: gemini-3.1-flash-lite -> gemini-3.5-flash -> gemini-flash-latest -> gemini-3.8-flash)
# GEMINI_MODEL="gemini-3.1-flash-lite"

# Environment
NODE_ENV="development"

# Optional: Slack Notifications
# SLACK_WEBHOOK_URL="https://hooks.slack.com/services/xxx/xxx/xxx"

# Optional: Jira Ticket Auto-Creation
# JIRA_HOST="https://your-domain.atlassian.net"
# JIRA_EMAIL="your-email@domain.com"
# JIRA_API_TOKEN="your-jira-api-token"
# JIRA_PROJECT_KEY="SEC"

# Optional: Redis (if using BullMQ worker & distributed rate limiting)
# REDIS_HOST="localhost"
# REDIS_PORT="6379"
# REDIS_PASSWORD=""
# REDIS_URL=""
```

Generate a strong `NEXTAUTH_SECRET` and `GITHUB_WEBHOOK_SECRET` with:
```bash
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

#### 2. Create `database/.env`
```env
DATABASE_URL="postgresql://postgres:password@aws-0-region.pooler.supabase.com:5432/postgres"
```

#### 3. Optional `worker/.env` *(only if running the BullMQ worker with Redis)*
Copy `DATABASE_URL`, `GITHUB_TOKEN`, `GEMINI_API_KEY`, and `REDIS_HOST` / `REDIS_PORT` (and optional `JIRA_*` variables) into `worker/.env`.

---

### Step 7: Initialize Database & Seed 50+ AST Rules

```bash
# Push Prisma schema & generate client for the web app
cd web
npx prisma generate
npx prisma db push

# Generate client & seed Language Adapters + 50 Abstract Rules + AST Queries
cd ../database
npx prisma generate
node seed-all.js
```

---

### Step 8: Build the RepoHeal Docker Sandbox Image *(Recommended)*

Make sure **Docker Desktop** is running, then build the sandbox image used by `TestRunner` (`web/lib/repo-healer/docker-sandbox.js`):

```bash
# Run from the repository root
docker build -t codeguard-sandbox:v2 -f web/lib/repo-healer/docker/Dockerfile.sandbox web/lib/repo-healer/docker
```

Verify the image exists:
```bash
docker images codeguard-sandbox
```
> If Docker is not running, RepoHeal still executes tests by falling back to local execution (warning logged as `Local (no sandbox)`).

---

### Step 9: Run the Project Locally

Open **two terminals** from the repository root:

**Terminal 1 — Next.js Web Server & API**
```bash
cd web
npm run dev
```
- Dashboard: `http://localhost:3000`
- Health Check: `http://localhost:3000/api/health` *(should return HTTP `200`, `"status": "healthy"`, `"database": { "status": "connected" }`)*

**Terminal 2 — Smee Webhook Proxy**
```bash
smee -u https://smee.io/YOUR_SMEE_CHANNEL -t http://localhost:3000/api/github/webhook
```
*(Or update the channel URL in `web/package.json`'s `"smee"` script and run `cd web && npm run smee`.)*

**Terminal 3 — Optional Background Worker (only if Redis is running)**
```bash
docker run -d --name redis -p 6379:6379 redis:7-alpine
cd worker
npm start
```

---

### Step 10: End-to-End Feature Verification Checklist

| Feature | How to Verify |
|---|---|
| **Health & DB** | Open `http://localhost:3000/api/health` → confirm HTTP `200` and `"database": { "status": "connected" }`. |
| **GitHub OAuth Login** | Open `http://localhost:3000` → click Sign in with GitHub → redirects cleanly back to `/dashboard`. |
| **Connect Repository** | Go to `/integrations` or `/projects` → sync/connect your target repository and verify active rules exist. |
| **AI Rule Creation** | Go to `/rules/new` → pick a repo & language → enter a plain-English rule → click **Synthesize & Validate Rule** → save it to the project. |
| **GitHub Inline PR Review & AI Fix** | Open a PR with a violation (e.g., hardcoded password or `eval(userInput)`) → watch Smee forward `pull_request` → verify commit status (`pending` → `failure`/`success`), inline review comments with GitHub `suggestion` fixes, and summary table on the PR, plus the log in `/history`. |
| **Manual Local PR Replay** | Trigger analysis on an existing PR without opening a new one: `cd web && npm run analyze:pr <PR_NUMBER> <OWNER> <REPO>`. |
| **Autonomous RepoHeal** | Go to `/repo-heal` → enter `https://github.com/owner/repo`, Team Name, and Leader Name → run agent → verify live SSE logs, Docker sandbox test step, LangGraph `FixAgent` patches, new `TEAM_LEADER_AI_Fix` branch, and opened Pull Request. |

---

### Troubleshooting

| Issue | Fix |
|---|---|
| `/api/health` returns `503` / `ENOTFOUND tenant/user ... not found` | Resume your paused Supabase project or update `DATABASE_URL` in `web/.env` and `database/.env`. |
| `Invalid signature` (`401`) on webhook | Ensure GitHub's Webhook Secret matches `GITHUB_WEBHOOK_SECRET` in `web/.env` and restart `npm run dev`. |
| Webhooks never reach localhost | Confirm Smee is running, connected, and forwarding to `http://localhost:3000/api/github/webhook` (not just `http://localhost:3000`). |
| `Project not configured` / `no active rules` on PR | Connect the repository in `/projects` or `/integrations` and add/activate rules in `/rules`. |
| `Check run unavailable: Resource not accessible by personal access token` | Expected when using a PAT fallback; configure `GITHUB_APP_ID` + `GITHUB_APP_PRIVATE_KEY` with **Checks: Read & write** to enable native Check Runs. |
| AI Rule Creation times out or returns `503` | Verify `GEMINI_API_KEY` is valid and restart `npm run dev` after editing `.env`. You can also set `GEMINI_MODEL` (e.g., `gemini-3.1-flash-lite`) to prefer a faster model during Gemini traffic spikes. |
| RepoHeal logs `Local (no sandbox)` | Start Docker Desktop and ensure `codeguard-sandbox:v2` is built (Step 8). |
| GitHub OAuth login error | Double-check callback URL is **exactly** `http://localhost:3000/api/auth/callback/github`, and `NEXTAUTH_URL="http://localhost:3000"`. |

---

## 📡 API Reference

| HTTP Method | Route | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/github/webhook` | Receives GitHub PR webhooks, runs AST analysis, posts PR reviews & commit status | HMAC SHA256 |
| `GET` | `/api/github/installations` | Lists authorized GitHub App installations & organizations | Session |
| `POST` | `/api/github/sync` | Synchronizes repositories from GitHub App installations | Session |
| `GET` | `/api/dashboard/stats` | Aggregates compliance rate, active rules, PRs evaluated, recent activity | Session |
| `GET` | `/api/rules` | Retrieves active compliance rules for a repository | Session |
| `POST` | `/api/rules` | Creates a new AST compliance rule | Session |
| `PUT` | `/api/rules` | Updates rule status (active/inactive), severity, or description | Session |
| `DELETE` | `/api/rules` | Deletes a compliance rule | Session |
| `GET` | `/api/rules/templates` | Retrieves pre-built security & compliance rule templates | Session |
| `POST` | `/api/rules/generate` | Synthesizes Tree-sitter AST queries from natural language via Gemini 2.5 | Session |
| `GET` | `/api/analyses` | Retrieves paginated PR analysis history with violation details | Session |
| `POST` | `/api/repo-heal` | Initiates autonomous 4-stage repository healing pipeline with SSE logs | Session |
| `POST` | `/api/notifications/test` | Tests outbound Slack and Jira notification dispatches | Session |

---

## 📊 Implementation Status Matrix

| Component / Subsystem | Status | Implementation Level | Description |
|---|---|---|---|
| **GitHub App Integration** | ✅ Complete | **100%** | Webhook HMAC verification, installation token rotation, multi-org sync |
| **Commit Status API** | ✅ Complete | **100%** | Sets `pending`, `success`, `failure` statuses directly on GitHub commit SHAs |
| **Tree-Sitter WASM AST Engine** | ✅ Complete | **100%** | WASM AST parsing for JS/TS, Python, Java, Go, Rust, C with S-expression matching |
| **Abstract Rule Architecture** | ✅ Complete | **100%** | 50+ language-independent rules across Security, Performance, Best Practice |
| **AI Rule Synthesizer** | ✅ Complete | **100%** | Google Gemini 2.5 Flash English-to-AST translation with AST node explanation |
| **Autonomous RepoHealer** | ✅ Complete | **100%** | 4-Stage auto-repair (Clone → Docker Test Sandbox → LLM Patch → Auto PR) |
| **PR Inline Reviews** | ✅ Complete | **100%** | Line-specific review comments with syntax highlighting & suggested fix diffs |
| **Slack & Jira Integrations** | ✅ Complete | **100%** | Slack Block Kit notifications & automated Jira ticket generation on critical bugs |
| **21st.dev Cyber Sentinel UI** | ✅ Complete | **100%** | Cursor-tracking Canvas Eye HUD, radar scanner, Spotlight Bento cards |
| **PR Audit Trail & Diff Modal** | ✅ Complete | **100%** | Live search, pagination, and body-scroll-locked diff inspection modal |
| **NextAuth & RBAC** | ✅ Complete | **100%** | GitHub OAuth 2.0 with session management and route protection |

---

## 🔮 Future Enhancements (Phase 2 Scope)

The following items represent upcoming extensions for enterprise scale:

- [ ] **`codeguard-cli` Binary**: An npm/cargo CLI tool to run local AST compliance scans directly in pre-commit git hooks.
- [ ] **IDE Extensions (VS Code & JetBrains)**: Real-time inline squiggly warnings powered by local Tree-sitter WASM grammars.
- [ ] **Enterprise SSO & SAML 2.0**: Okta and Azure AD integration for corporate identity federation.
- [ ] **Proprietary LLM Fine-Tuning**: Support for self-hosted Ollama / vLLM backends to analyze proprietary code without external API calls.
- [ ] **Multi-Repository Policy Bundles**: Centralized rule inheritance across thousands of GitHub repositories in an organization.

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:
1. Fork the repository (`git checkout -b feature/amazing-rule`).
2. Commit your changes (`git commit -m 'Add new AST security rule'`).
3. Push to the branch (`git push origin feature/amazing-rule`).
4. Open a Pull Request.

---

## 👨‍💻 Author & License

Developed with ❤️ by **Harsha** — [GitHub Profile](https://github.com/Harsha-codie)

Licensed under the **MIT License**. See [LICENSE](LICENSE) for details.

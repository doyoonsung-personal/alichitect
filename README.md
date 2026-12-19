# Alichitect

Alichitect helps turn customer requirements into Alibaba Cloud architecture proposals and AI workflows. It includes guided discovery, design conversations, session PDFs, optional AI-written proposals and authenticated MCP access for other agents.

## Sessions and reports

In a live session, **Export PDF** opens with **Generate AI proposal** as the primary action. Qwen4-Max writes for the selected audience. After the executive brief, the first chapter explains how the design addresses the customer’s needs, what can still go wrong and how to test it. On accounts with a daily limit, this uses one request, or two if the backup writer is needed.

Choose **Download session PDF** to save the latest committed design and diagrams in your browser without an AI request. This is the default offline and in replay. Client reports omit the conversation and revision log. Reports open with a neutral title that you can edit. Cloud and workflow cost estimates have been retired, including in the MCP tools. Older designs still open.

Hosted sessions stay in the browser and are separated by the signed-in account. See [Recover a browser session archive](docs/SESSION-RECOVERY.md) for older unassigned sessions and backups after a save conflict. Use a separate browser profile on shared devices. Local storage is accessible to people with access to the profile.

## AI workflow review

Once a workflow has a proposed business outcome, it opens in **Business view**. Expand a stage to see the steps it contains. Select a step to locate it on the **Technical diagram**. You can also switch views above the diagram. Older designs open on the diagram and can use the overview without another AI request.

The business view shows the proposed change, owner, pilot metric and quality check when available. Review these assumptions before using them. Compare handling time with your own case volume and minutes per case, including review time. The app keeps those inputs on screen only and clears them when you commit another revision or leave the workflow. Direct session PDFs include the saved proposal and step explanations when present.

New workflow briefs can draw on up to two relevant examples from the [workflow library](packages/core/catalog/workflow-references.json). Matching runs locally in the application backend. It skips weak matches and edits to existing diagrams. Examples suggest possible steps and checks without supplying customer facts or measured gains.

## Languages

Use the globe menu to select English, Simplified Chinese, Hindi, Spanish, French, Bengali, Portuguese, Indonesian, Russian, German, Japanese, Nigerian Pidgin, Marathi, Vietnamese, Telugu or Korean. The selection covers the [15 most spoken left-to-right languages by total speakers](https://visualstatbook.com/most-spoken-languages/) and retains Korean. The app remembers your choice. Changing the language leaves saved conversation text, catalog names and recordings as written.

## Feedback and bugs

On the hosted app, approved users can choose **Feedback and bugs** in the account menu to open a separate tab. Choose **Suggestion** or **Bug report**, describe the issue and send it. Admins see the sender's name, email, message and submission time. Keep customer details and secrets out of the text. The form does not attach the current session.

Open **Admin → Feedback** to see the newest messages first, mark them reviewed or reopen them. The badge counts new messages. Older pages retain reviewed reports.

## Working with AI agents

**All AI contributors must read [AGENTS.md](AGENTS.md) before making changes.** It is the shared working agreement for commit explanations, collaboration, file ownership, validation and release reporting. Keep these rules in one place rather than copying them into provider-specific files.

[CLAUDE.md](CLAUDE.md) points to the same agreement and holds additional implementation notes. For any agent that does not discover repository instructions, include this in its startup/task instructions:

> Read and follow the repository's AGENTS.md before starting. Check the current Git state, relevant implementation notes in CLAUDE.md and active task records under docs/agent-handoffs. Coordinate file ownership before overlapping edits, explain every commit, and report validation and deployment status accurately.

Use a [task handoff record](docs/agent-handoffs/README.md) when multiple agents or separate sessions share a task. These files help agents coordinate; they do not enforce locks or replace review.

## Repository map

| Path | Purpose |
| --- | --- |
| [packages/core](packages/core/README.md) | Shared contracts, catalog, design logic, model usage accounting and report authoring |
| [apps/web](apps/web/README.md) | Web interface, diagrams and PDF rendering |
| [apps/server](apps/server) | Local development API |
| [apps/worker](apps/worker) | Hosted application, accounts, storage and MCP |
| [docs/MCP.md](docs/MCP.md) | MCP connection and tool usage |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Deployment and operational instructions |
| [docs/BD_MEETING_BRIEF_PLAN.md](docs/BD_MEETING_BRIEF_PLAN.md) | Proposed optional BD meeting brief: implementation, isolation and removal plan |
| [docs/BUSINESS_CASE.md](docs/BUSINESS_CASE.md) | Optional business-case worksheet: calculations, enabling, independent integration and removal |
| [docs/BD_BRIEF_INTEGRATION.md](docs/BD_BRIEF_INTEGRATION.md) | Optional meeting brief: evidence, reviewable notes, isolated storage and integration |
| [docs/agent-handoffs/bd-business-case-release.md](docs/agent-handoffs/bd-business-case-release.md) | Combined admin-only trial: merge decisions, verification and actual release state |

From the repository root, `npm test` runs the core, eval and local-server tests. Web and Worker checks run from their respective directories; see [AGENTS.md](AGENTS.md#6-verify-the-change-you-are-handing-over) and the module documentation. A successful local build does not mean the changes have been deployed.

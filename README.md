# Reputation & Feedback Intelligence Engine

![n8n](https://img.shields.io/badge/n8n-EA4B71?style=flat-square&logo=n8n&logoColor=white) ![Airtable](https://img.shields.io/badge/Airtable-18BFFF?style=flat-square&logo=airtable&logoColor=white) ![Google Gemini](https://img.shields.io/badge/Google_Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white) ![Telegram](https://img.shields.io/badge/Telegram-26A5E4?style=flat-square&logo=telegram&logoColor=white) [![tests](https://github.com/aisha-imam/n8n-feedback-intelligence-engine/actions/workflows/tests.yml/badge.svg)](https://github.com/aisha-imam/n8n-feedback-intelligence-engine/actions/workflows/tests.yml) ![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square) ![Status: portfolio demo](https://img.shields.io/badge/status-portfolio_demo-6E7781?style=flat-square)

**An n8n + Airtable + Gemini system that scores every customer review the moment it arrives, and alerts the right manager before an unhappy customer walks away.**

Built for a multi-location car care business (demo brand: *ShineWorks Auto Care*, 4 branches in Abuja and Lagos).

> My own independent version, built after a TS Academy team capstone on the same brief. Everything in this repo (Telegram alerts, weekly branch scorecard, validation design) is my build.

![Workflow diagram](screenshots/architecture.png)

## Architecture

```mermaid
flowchart LR
  A([New Airtable review]) --> B[Prepare prompt]
  B --> C[Gemini: sentiment, urgency, topic, reply]
  C --> D[Parse + validate]
  D --> E[(Save scores)]
  E --> F{Needs alert?}
  F -->|yes| G[Telegram to branch manager] --> H[(Mark alert sent)]
  W([Monday 8am]) --> X[(Last 7 days)] --> Y[Branch scorecard] --> Z[Telegram to owner]
```

## The problem

Feedback arrives at every branch, but nobody sees it in one place. A 1-star review about a scratched car can sit for days. Owners can't tell which branch is slipping, or why.

## What it does

**Real-time branch (every new review):**

1. **Airtable trigger** picks up each new row in the `Feedback` table.
2. **Gemini** reads the rating and comment and returns structured JSON: sentiment, a score from -1 to 1, urgency, topic, a one-line summary and a suggested reply for the manager.
3. **Validation step** checks the AI output. If the response is malformed or incomplete, the review is flagged for human review and escalated, so nothing fails silently.
4. Scores are **written back to Airtable**, so every review becomes filterable data.
5. Negative, urgent or low-rated reviews trigger a **Telegram alert to that branch's manager**, including the suggested reply, and the record is marked `Alert Sent`.

**Weekly branch (Mondays, 8am):**

- Pulls the last 7 days of feedback, calculates review count, average rating, % negative and top complaint per branch, and sends the owner one Telegram scorecard, lowest-rated branch first.

## Tools

| Tool | Role |
| --- | --- |
| n8n | Orchestration, logic, validation |
| Airtable | Database for locations, customers, jobs, feedback |
| Google Gemini API | Sentiment, urgency and topic classification; reply drafting |
| Telegram Bot API | Manager alerts and owner scorecard |

## Design decisions

- **Config in one place.** Model name, alert thresholds and topic list live in a single `Config` node, so a client can tune behaviour without touching the logic.
- **Structured output.** Gemini is asked for JSON (`responseMimeType: application/json`) at low temperature, then validated against allowed values.
- **Fail loud, not silent.** Bad AI output defaults to *High urgency + needs review* and alerts a human.
- **Retries.** The Gemini call retries up to 3 times on network errors.
- **Free-tier friendly.** Runs on n8n Cloud trial or self-hosted n8n, Airtable free plan, Gemini free tier and a free Telegram bot.

## Airtable structure

Base name: `Reputation Engine`

| Table | Key fields |
| --- | --- |
| Locations | Location Name, City, Manager Name, Manager Chat ID |
| Customers | Customer Name, Email |
| Jobs | Job ID, Customer (link), Location (link), Vehicle, Service, Date, Status, Mechanic |
| Feedback | Feedback ID (autonumber), Job (link), Location (link), Customer (link), Rating (1-5), Comment, Submitted (created time) |

Lookup fields on **Feedback**: `Location Name`, `Manager Chat ID` (from Location), `Customer Name` (from Customer), `Job ID` (from Job).

Fields the workflow writes: `Sentiment` (single select: Positive, Neutral, Negative), `Sentiment Score` (number), `Urgency` (single select: Low, Medium, High), `Topic` (single select), `AI Summary`, `Suggested Reply`, `Review Note` (long text), `Scored At` (date/time), `Alert Sent` (checkbox).

Sample data for every table is in [`sample-data/`](sample-data/).

## Set it up yourself

1. Create the Airtable base above and import the CSVs from `sample-data/`.
2. In n8n, import `workflow/feedback-intelligence-engine.json`.
3. Create credentials: Airtable personal access token, Header Auth for Gemini (`x-goog-api-key: <your key>`), Telegram bot token.
4. Replace `appREPLACE_BASE_ID` in the Airtable nodes with your base ID.
5. In both `Config` nodes, set `ownerChatId`. In the Locations table, set each manager's Telegram chat ID.
6. Activate the workflow and add a review to test.

No API keys or credentials are stored in this repo.

## Testing & monitoring

Every workflow's logic is covered by automated tests that run on each push ([GitHub Actions](../../actions)). They run the real Code-node JavaScript from the workflow file against realistic and broken inputs, with no n8n instance or API keys needed.

```bash
npm test
```

What the tests check:

- An angry review is scored negative and alerts the manager.
- Unreadable AI output is treated as urgent, so nothing is missed.
- The weekly scorecard puts the lowest-rated branch first.
- Every workflow file is structurally sound: all connections point to real steps, no step is left unconnected, every Code node compiles and no real credentials are committed.

**When something fails in production:** `workflow/error-alerts.json` is a shared error workflow. Set it as the *Error Workflow* in each workflow's settings and the owner gets an email within seconds naming the workflow, the failed step and the error, with a link to retry the run. Nothing fails silently.

## Repository structure

```
.gitignore
LICENSE
sample-data/customers.csv
sample-data/feedback.csv
sample-data/jobs.csv
sample-data/locations.csv
screenshots/architecture.png
workflow/feedback-intelligence-engine.json
```

## Security & privacy

- No API keys, tokens or passwords are stored here. All credentials live in n8n's encrypted credential store.
- Every placeholder to replace is marked `REPLACE` in the workflow JSON.
- AI output is validated in code before it is saved or sent. Failures go to a human instead of failing silently.
- All people, businesses and figures in samples and screenshots are fictional.

## Work with me

Need something like this for your business? I build custom n8n, Make and Zapier automations. Find me on **Upwork: Aisha I., AI Automation Specialist**.

## License

[MIT](LICENSE) © Aisha Imam

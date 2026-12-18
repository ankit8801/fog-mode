# Fog Mode — AI Agent Context

## Problem Statement
Winter fog delays North India trains. A traveler enters their train number, travel date, and connecting bus departure time. The app returns a verdict (Safe / Risky / You'll miss it) with a delay range, confidence note, and alternative options — before they leave home.

## Target User
Myself — traveling Mumbai to Manali on **Jan 25, 12:00 PM** (train 22451), reaching Chandigarh **Jan 26, 14:15**. Connecting bus at 15:00 (tight) or HRTC evening bus (fallback).

## Tech Stack (AWS + MERN)
- **Frontend:** React + Vite (TypeScript), hosted on AWS Amplify
- **Backend:** Express.js on AWS Lambda (via API Gateway)
- **Database:** MongoDB Atlas (train delay history, bus schedules)
- **Scheduled Jobs:** EventBridge → Lambda (re-check delays periodically)
- **Alerts:** SNS (email/SMS when risk level changes)

## Folder Structure
fog-mode/
|── AGENTS.md           # This file — AI context
|── client/             # React app (Vite)
|── server/             # Express API (deployed to Lambda)
|── shared/             # Types, constants, Zod schemas
|── infra/              # SAM/Serverless templates (optional)
|__ .github/            # Workflows (optional)



## Tooling
- Language: TypeScript, strict (`tsconfig` "strict": true)
- Packages: bun (dev install/run); deployed code still runs on Node (Lambda)
- Lint: oxlint — `bun run lint`
- Tests: jest + ts-jest + supertest — `bun run test` (jest configured in server/package.json)
- Frontend: React + Vite TypeScript template, no router (single screen)

## Rules for AI
1. Write TypeScript only, no .js files
2. Never commit code I can't explain
3. One task per prompt; I review every diff before committing
4. Validate API input at runtime with Zod (TS types are erased at runtime)
5. Secrets in .env only — never in prompts, never in git
6. Small commits: one logical change, clear message

## Data Model (Shared)
```typescript
// shared/types.ts
export interface Train {
  trainNo: string;          // '22451'
  name: string;             // 'Mumbai-Chandigarh SF'
  scheduledArrival: string; // 'HH:MM', e.g. '14:15'
  delayHistory: number[];   // historical delays in minutes
}

export interface VerdictRequest {
  train: string;            // required
  busTime: string;          // 'HH:MM' 24-hour, required
  transferMin?: number;     // optional, default 45
}

export type Verdict = 'Safe' | 'Risky' | "You'll miss it";

export interface VerdictResponse {
  verdict: Verdict;
  delayRange: [number, number]; // [p50, p90] in minutes
  slackMinutes: number;
  sampleData: boolean;         // true while using seeded data
  alternatives?: string[];
}
```

Note: until the client exists, these types live in `server/index.ts`. They move to `shared/types.ts` when the React app is created, so both sides use one contract.

## Verdict Logic (Core Algorithm)

slackMinutes = toMin(busTime) - toMin(scheduledArrival) - transferMin
delayRange = [p50(delayHistory), p90(delayHistory)]

slackMinutes >= delayRange[1] => "Safe"
slackMinutes >= delayRange[0] => "Risky"
otherwise => "You'll miss it"


## API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET    | /api/trains | List all known trains |
| POST   | /api/verdict | Get verdict for train + bus time |
| GET    | /api/trains/:trainNo | Train details + delayStats (p50, p90, count) |

## Known Constraints
- Delay history is **seeded sample data** (public APIs limited)
- Prediction is **heuristic (p50–p90)**, not ML
- SNS alerts require verified emails in AWS sandbox
- Demo covers **2 trains only**: 22451 (Mumbai→Chandigarh) and 12926 (return)
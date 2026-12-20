# Fog Mode — AI Agent Context

## Problem Statement
Fog Mode helps a traveler assess whether a winter train delay could jeopardize a connecting bus. It returns a heuristic verdict (Safe / Risky / You'll miss it), a historical delay range, and configured alternatives. The estimate is based on historical delay samples; it is not live and is not specific to the selected travel date.

## Target User and Demo Workflow
The reference trip is train **22451** from **Bandra Terminus to Chandigarh**, departing **Jan 25, 2027 at 12:00 PM** and scheduled to arrive **Jan 26 at 14:15**. The traveler wants to continue by bus from Chandigarh to Manali:

1. Review the fixed train 22451 itinerary and enter the planned **Jan 26, 15:00** Manali bus departure time.
2. Review the verdict, historical delay range, scheduled arrival, and station-to-bus transfer estimate.
3. If the connection is risky, consider the configured evening HRTC service (**21:30**) as a fallback. This is static sample/configured data, not a live timetable.

The trip dates are fixed itinerary context only. The client sends only `train` and `busTime` to the API; those dates do not affect the verdict. The current seeded demo data returns “You'll miss it” for the 15:00 connection.

## Implemented Stack and Planned AWS Services
### Implemented in this repository
- **Frontend:** React + Vite + TypeScript single-screen client in `client/`.
- **API:** Express + TypeScript in `server/`, with Zod request validation.
- **Database integration:** Mongoose models and MongoDB connection support. Seeded data is available for tests or explicitly opted-in local development without `MONGODB_URI`.
- **Prediction:** Historical delay percentiles and a geography-based transfer-time heuristic; no live train or bus feed.

### Planned, not implemented here
- AWS Amplify hosting
- AWS Lambda + API Gateway deployment
- EventBridge scheduled delay checks
- SNS email/SMS alerts

These AWS services are plans only; do not describe them as deployed or implemented features.

## Folder Structure
fog-mode/
|── AGENTS.md
|── CODE0_LOG.md
|── README.md
|── client/             # React + Vite frontend
|── server/             # Express API, Mongoose model, seed data, tests
|── .gitignore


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

## Data Model (Reference Contract)
```typescript
// Reference shape; no shared/types.ts file exists yet.
export interface IPoint {
  name: string;
  lat: number;
  lng: number;
}

export interface Train {
  trainNo: string;          // '22451'
  name: string;             // 'Mumbai-Chandigarh SF'
  scheduledArrival: string; // 'HH:MM', e.g. '14:15'
  delayHistory: number[];   // historical delays in minutes
  arrivalPoint: IPoint;     // e.g. 'Chandigarh Junction'
  busStand: IPoint;         // e.g. 'ISBT Sector 43 (HRTC)'
  travelMode: 'walk' | 'auto' | 'taxi';
  nextBus: string;          // e.g. 'HRTC 21:30'
  taxiOption: string;       // e.g. '≈30 min, ₹500'
}

export interface VerdictRequest {
  train: string;            // required (3-8 digits)
  busTime: string;          // 'HH:MM' 24-hour, required
  // transferMin is no longer accepted; computed from geography
}

export type Verdict = 'Safe' | 'Risky' | "You'll miss it";

export interface VerdictResponse {
  verdict: Verdict;
  delayRange: [number, number]; // [p50, p90] in minutes
  transferMin: number;          // computed from coords + mode
  arrivalWithDelay: string;     // "≈ HH:MM" = scheduled + p90
  timeAvailable: number;        // busTime - arrivalWithDelay (negative = late)
  nextBus: string;              // fallback bus
  taxiOption: string;           // fallback taxi
  slackMinutes: number;         // kept for backward compat
  sampleData: boolean;          // true while using seeded data
}
```

The API request contract is implemented in `server/index.ts`; the client keeps its response shape in `client/src/components/VerdictCard.tsx`. There is currently no `shared/` package.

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
- Delay history is sample/historical data; there is no live train-status feed.
- The p50–p90 prediction is a heuristic, not ML, and is not date-specific.
- The selected trip date is not sent to the API and does not change the estimate.
- Train and fallback bus details are limited to the configured demo data; the HRTC 21:30 value is not a live schedule.
- The current demo is limited to train **22451** for the Jan 25–26, 2027 Bandra Terminus–Chandigarh–Manali trip.
- AWS hosting, Lambda/API Gateway, EventBridge jobs, and SNS alerts are planned only.
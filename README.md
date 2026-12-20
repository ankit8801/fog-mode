# Fog Mode

Fog Mode is a MERN-stack demo for assessing whether a winter train delay could put a connecting bus at risk. It is centered on one reference journey: train 22451 from Bandra Terminus to Chandigarh, followed by a bus from Chandigarh to Manali.

## Project Background

Fog Mode started as an idea I explored for a WeMakeDevs hackathon, based on a real train-to-bus connection problem. I'm also using it for the Frigga Cloud Labs Software Developer Intern assessment.

That assessment asks for a working MERN application, so I focused on the React interface, Express API, MongoDB integration, validation, and testing. For Winter Hacks, I deployed the Express API to AWS Lambda behind an API Gateway HTTP API in ap-south-1, with MongoDB Atlas as the data store. The frontend is hosted on Vercel and calls the deployed API directly.

> **Estimate, not a live forecast:** verdicts use historical delay samples and a heuristic. They are not live or specific to this travel date.

## Problem and Demo Workflow

The reference trip departs Bandra Terminus on **January 25, 2027 at 12:00 PM**. Train 22451 is scheduled to arrive at Chandigarh on **January 26 at 2:15 PM**. The traveler wants to catch a **3:00 PM Manali bus**.

1. Review the fixed trip context: train 22451 departs Bandra Terminus on January 25 at 12:00 PM and is scheduled to arrive in Chandigarh on January 26 at 2:15 PM.
2. Enter the planned Manali bus departure time.
3. Review the verdict and historical delay range. If the 3:00 PM connection is risky, consider the configured **HRTC 9:30 PM** service as a fallback.

With the current data, the 3:00 PM connection returns **"You'll miss it."** The HRTC time is configured sample data, not a live timetable. The trip dates are fixed itinerary context: the client sends only `train` and `busTime` to the API, and those dates do not change the prediction.

## Features

- Review the fixed train itinerary and enter a Manali bus departure time.
- Display a Safe, Risky, or You'll miss it verdict.
- Show the historical p50–p90 delay range and geography-based transfer estimate.
- Show scheduled arrival, the station-to-bus-stand transfer, and configured fallback bus and taxi information.
- Validate API inputs with Zod and return errors for invalid requests, unknown trains, or unavailable database access.
- Use seeded data for tests and explicitly opted-in local development without `MONGODB_URI`.

## Technologies

**Implemented:** React, Vite, TypeScript, Axios, Express, Node.js, Zod, Mongoose, MongoDB, Jest, ts-jest, Supertest, Bun, and oxlint.

**Deployed on AWS:** AWS Lambda (Node.js 20), API Gateway HTTP API, SSM SecureString (MongoDB URI), and MongoDB Atlas, packaged and deployed with AWS SAM + esbuild. The frontend is hosted on Vercel and calls the deployed API directly.

**Planned, not implemented:** EventBridge scheduled checks and SNS notifications for proactive connection-risk alerts.

## Architecture

```text
Browser (React + Vite, on Vercel)
    │ Axios: { train, busTime }
    ▼
API Gateway HTTP API (ap-south-1)
    │ proxy /api/{proxy+}
    ▼
Express API on AWS Lambda (Node.js 20, SAM + esbuild)
    │ Mongoose (MONGODB_URI from SSM SecureString)
    ▼
MongoDB Atlas

Tests / explicitly opted-in local mode without MONGODB_URI
    └── seeded in-memory train data
```

The API exposes:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/trains` | List trains |
| `POST` | `/api/verdict` | Calculate a verdict from train and bus time |
| `GET` | `/api/trains/:trainNo` | Return train details and delay statistics |

The date is client-side trip context and is not part of the API request contract.

## Deployment

The Express API is deployed on AWS Lambda behind an API Gateway HTTP API in ap-south-1, packaged with SAM + esbuild. The MongoDB Atlas URI is stored in an SSM SecureString (`/fog-mode/mongodb-uri`) and is resolved at deploy time via a CloudFormation dynamic reference — it never lives in source control, the frontend, or the deploy config. The Lambda's IAM role is scoped to a single `ssm:GetParameter` call on that parameter.

- **Live API:** `https://94wunf9ijb.execute-api.ap-south-1.amazonaws.com`
- **Frontend:** `https://client-theta-woad.vercel.app`

Known cosmetic note: the SAM template currently wires the proxy route to SAM's default API Gateway (the URL above). The named `FogModeHttpApi` resource is created but empty; consolidating onto a single API is a post-submission cleanup. The endpoint is fully functional.

## Setup and Run Locally

Install [Bun](https://bun.sh/) first. The client and server have separate package manifests and lockfiles, so install each independently.

### Start the API

In PowerShell, from the repository root:

```powershell
Set-Location server
bun install
$env:FOG_MODE_USE_SEEDED_DATA = "true"
bun run dev
```

Seeded local mode requires `MONGODB_URI` to be absent. If a MongoDB URI is configured, the API uses MongoDB instead of sample data. To use MongoDB, set `MONGODB_URI` in your local server environment; keep credentials private and never commit them.

The API listens on port `5000` by default.

### Start the frontend

Open a second terminal at the repository root:

```powershell
Set-Location client
bun install
bun run dev
```

The Vite client uses `http://localhost:5000` as its default API URL. Set `VITE_API_URL` if the API is hosted at a different address (e.g., the deployed Lambda URL above).

## Deploying to AWS

From `server/`, with the AWS CLI configured for ap-south-1 and the SSM SecureString `/fog-mode/mongodb-uri` created:

```powershell
& "C:\Program Files\Amazon\AWSSAMCLI\bin\sam.cmd" build
& "C:\Program Files\Amazon\AWSSAMCLI\bin\sam.cmd" deploy --resolve-s3
```

The Atlas cluster's IP allowlist must include the ap-south-1 NAT egress CIDRs (or, temporarily, `0.0.0.0/0`) so Lambda can reach it. No VPC/NAT Gateway is created by this template.

## Tests and Checks

From `server/`:

```powershell
bun run test
bun run lint
bun run typecheck
```

From `client/`:

```powershell
bun run lint
bun run build
```

## Known Limitations

- Delay history is sample/historical data; there is no live train-status or bus-schedule feed.
- Verdicts use p50–p90 percentiles and a transfer-time heuristic, not a trained model.
- The fixed trip dates are not sent to the API and do not make the prediction date-specific.
- The demo is limited to train 22451 and this reference trip. The HRTC 9:30 PM fallback and taxi details are static configured values, not verified live availability.
- EventBridge scheduled checks and SNS notifications are planned, not implemented.
- The deployed API currently routes through SAM's default API Gateway; consolidating onto the named API is a post-submission cleanup.

## Roadmap

- Wire in a live train-status feed and replace the historical delay samples.
- Add EventBridge scheduled checks that trigger a Lambda to poll, and an SNS notification when connection risk crosses a threshold.
- Consolidate the API Gateway onto a single named API and tighten the Atlas allowlist to the Lambda's actual egress CIDRs.

## Screenshots or Demo

### 1. Initial Connection Preview
![Fog Mode Connection Preview](./docs/screenshots/1.png)

### 2. Missed Connection Verdict (3:00 PM Bus)
![Fog Mode Missed Connection Verdict](./docs/screenshots/2.png)

### 3. Safe Fallback Connection Verdict (9:30 PM HRTC Bus)
![Fog Mode Safe Connection Verdict](./docs/screenshots/3.png)

## Code0 Development Activities

The following activities are summarized from [`CODE0_LOG.md`](./CODE0_LOG.md). Independent checks and outcomes are included so the AI-assisted work is distinguishable from verification.

1. **API tests:** Code0 helped create Supertest coverage for verdict boundaries and train endpoints. I independently hand-calculated the expected percentiles and slack values and compared the results with API checks. After transfer time changed from a fixed value to geography-based calculation, I updated the stale test expectations to match the current 33-minute transfer; the server suite passed.
2. **MongoDB integration:** Code0 helped connect the Express routes to Mongoose. I independently checked the live API result, caught a query using the wrong field, corrected it to `trainNo`, and rechecked the response against Atlas. The current source queries train records by `trainNo`; database use still depends on a valid private MongoDB configuration.
3. **Client and transfer estimate:** Code0 assisted with the React result UI and the Haversine-based transfer calculation. I independently checked the station-to-bus-stand distance and calculated the 33-minute taxi estimate using the configured speed and buffer, then verified verdict states and fallback display in the browser as recorded in the log.
4. **Database reliability and risk calculation:** Code0 helped restrict the demo to train 22451, make unavailable database access return an explicit error instead of silently using sample data, and extract the verdict math into a pure typed function. I independently ran the server tests (3 suites, 20 tests), lint, and typecheck. The tests mock Mongoose and cover connection retry/readiness and local/Lambda fallback behavior; they do not connect to Atlas.
5. **Client polish and responsiveness:** Code0 helped make the result animation replay on repeated submissions, standardize Motion imports and remove unused dependencies, and improve the responsive layout. I independently verified the repeated animation in the browser, checked 320, 375, 768, and 1440 pixel widths for horizontal overflow and readable results, and ran client lint and build. Both passed with existing warnings noted in the log.
6. **SAM / Lambda deployment (Winter Hacks):** Code0 prepared the SAM template, Lambda entry point, esbuild bundling, SSM SecureString reference, and ap-south-1 configuration. I independently verified the deployment: the Lambda is live at the API Gateway URL above, returning 200 with real Atlas data; the Vercel frontend calls the deployed API directly (CORS preflight + 200 confirmed in DevTools). The Node 24 → Node 20 runtime switch and the SSM dynamic-reference fix were applied to resolve the callback-handler 500 and the unresolved `ssm-secure:` reference.
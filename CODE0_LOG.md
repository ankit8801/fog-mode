# Code0 Development Log

## Entry 1: Verdict endpoint test suite
**Task:** Jest + ts-jest + supertest boundary tests for /api/verdict, /api/trains,
  /api/trains/:trainNo — 10 cases with hand-computed expected values.

**Prompt:** [Using the AGENTS.md context: write Jest + ts-jest + supertest tests in server/__tests__/verdict.test.ts for the Express app exported from index.ts. Do NOT modify index.ts. Use supertest against the exported app — do not start a real server or open a port. Each test must include a comment line with the hand calculation. Test cases:

POST /api/verdict {"train":"22451","busTime":"15:00"} → 200, verdict "You'll miss it", slackMinutes 0 // slack = 900−855−45 = 0 < p50(240)
POST /api/verdict {"train":"22451","busTime":"20:00"} → 200, verdict "Risky" // slack 300, 240 ≤ 300 < 390
POST /api/verdict {"train":"22451","busTime":"22:00"} → 200, verdict "Safe" // slack 420 ≥ p90(390)
POST /api/verdict {"train":"22451","busTime":"18:15"} → 200, verdict "You'll miss it" // slack 195 < 240, boundary
POST /api/verdict {"train":"22451","busTime":"25:00"} → 400 (invalid busTime)
POST /api/verdict {"busTime":"20:00"} → 400 (train missing)
POST /api/verdict {"train":"99999","busTime":"20:00"} → 404 (unknown train)
GET /api/trains → 200, array of length 2
GET /api/trains/22451 → 200, delayStats {p50:240, p90:390, count:12}
GET /api/trains/99999 → 404
Note: index.ts uses Express 5 and its route uses Request<{ trainNo: string }>. The app is exported as default export.]


**Verified:**
  - Hand-computed all 10 cases before running: p50 = 240, p90 = 390
    (sorted 22451 history → positions 5 and 10); slack = busTime − 855 − 45
    (15:00 → 0 → Miss; 20:00 → 300 → Risky; 22:00 → 420 → Safe; 18:15 → 195 → Miss).
  - All 6 live curl outputs on 18 Dec matched my predictions exactly.
  - Read every line of the generated test file; each expect() matches my hand calc.
  - Code0 also smoke-tested all 10 cases via a tsx script (deleted afterwards).

**Why I accepted it:** supertest against the exported app keeps tests fast and
  avoids port conflicts
   (alternative : booting a real server per suite — slower
  and flaky, rejected).
  The catch-all 404 + error handler in the test file is
  required so supertest requests resolve instead of hanging.


**Fixed:** ts-jest@29 can't use native TypeScript 7.1 — downgraded to
  typescript@6; tsc 6 needs "types": ["jest","node"] in tsconfig to load
  @types/jest; removed stray .js files emitted by Code0's own debugging command

  (suite was double-running: 20 tests → 10).


**Result:** 1 suite, 10 passing tests, lint clean, committed.
result [ PASS  __tests__/verdict.test.ts
  POST /api/verdict
    √ bus 15:00 -> "You'll miss it" with 0 slack (38 ms)
    √ bus 20:00 -> "Risky" (5 ms)
    √ bus 22:00 -> "Safe" (6 ms)
    √ bus 18:15 -> "You'll miss it" (boundary, just under p50) (4 ms)
    √ bus 25:00 -> 400 (invalid busTime) (4 ms)
    √ missing train -> 400 (4 ms)
    √ unknown train 99999 -> 404 (4 ms)
  GET /api/trains
    √ returns an array of length 2 (4 ms)
  GET /api/trains/:trainNo
    √ 22451 -> delayStats { p50: 240, p90: 390, count: 12 } (3 ms)
    √ 99999 -> 404 (5 ms)

Test Suites: 1 passed, 1 total
Tests:       10 passed, 10 total
Snapshots:   0 total
Time:        2.142 s
Ran all test suites.]


- **What I noticed in Code0's work (my review notes):**
  - It didn't just write tests — it checked MY expected values by running all 10
    cases through a separate quick script (tsx), because jest was broken.
    It proved the answers were right first, then deleted that throwaway script.

  - It found the real root cause instead of hiding errors: tsc 6 doesn't
    auto-load @types/jest, so tsconfig needed "types": ["jest", "node"].

  - It admitted its own mistake: the stray .js files that made my suite run
    20 tests instead of 10 were created by its own debug command. It found
    them, explained how, and deleted them.

  - It didn't touch index.ts because I told it not to. It also told me the
    typecheck script change was made by ME, not by it.




  ## Entry 2: MongoDB Atlas migration
**Task:** Replace the hardcoded TRAINS object with live Mongoose queries
  (DB path with in-memory fallback so tests run offline).

**Prompt:** "Using AGENTS.md context: modify server/index.ts to use MongoDB instead of the hardcoded TRAINS object. Import mongoose and the Train model from './models/Train'. Call mongoose.connect(process.env.MONGODB_URI!) at startup. Replace TRAINS[train] with await Train.findOne({ trainNo: train }) in all three routes. Make all route handlers async. Keep the Zod schema, toMin, percentile, and verdict logic exactly as they are — do not change any math or validation. Add proper error handling: if mongoose connection fails, log and exit. If Train.findOne returns null, return 404. Do not change the test file or the models folder."

**What Code0 did well:** wired mongoose.connect with best-effort fallback so tests stay fast/offline;
 kept the Zod guard + toMin + percentile + verdict math untouched; all 10 tests still pass.

**What Code0 got wrong (I caught it):** the verdict route it generated used
  `Train.findOne({ train })` — the wrong field
   even though my prompt explicitly said `{ trainNo: train }`. 
   It also claimed "all green" because its tests run the in-memory fallback, which masks the live-DB path. I did NOT accept that.

**What I did myself:** restarted the server, live-curl'd /api/verdict against
  Atlas → got 404 "Unknown train" while tests stayed green. Traced it to the field-name mismatch and 
  fixed it to `findOne({ trainNo: train })`. 
  Re-curl'd: verdict "Risky", slack 300, sampleData: false (confirming real Atlas reads).

**Security note:** the Atlas password had leaked into a chat earlier — I
  rotated it in Atlas Database Access before seeding .env.

**Result:** API genuinely reads from MongoDB Atlas; the one bug tests could not see was found and fixed by live    verification.





## Entry 3: React Client + Verdict UI Polish + Distance-Computed Transfer

**Task:** Build the React client for the train-to-bus connection checker, connect it to the verdict API, and display the result with proper loading, error and empty states. Later, improve the verdict UI and remove the manual transfer-time field by calculating transfer time using the actual distance between the train station and bus stand.

**Initial React client (no AI):**
  - Replaced the default Vite counter template with a single-screen React app.
  - Added Axios to the client dependencies (it was missing after scaffolding).
  - Built the train number, bus departure time and transfer-time form.
  - Added loading, error and empty states.
  - Used the `Train` and `VerdictResponse` types from `AGENTS.md` to guide the component structure and state handling.
  - Connected everything to the MongoDB-backed Express API.

**Verified (initial client):** Ran the client in the browser against the live API (port 5000). Confirmed all three verdict states:
  - 22451 / 15:00 / 45 → "You'll miss it"
  - 22451 / 20:00 / 45 → "Risky"
  - 22451 / 22:00 / 45 → "Safe"
  - Also tested an invalid bus time (`25:00`) and confirmed the API returned a 400 error which was displayed without crashing the UI.

**What I set up by hand (no AI) for the UI update:**
  - Set up shadcn (Base UI / Nova preset).
  - Added the React Bits registry to `components.json` and installed BlurText + DarkVeil as actual source files.
  - Installed `framer-motion`, `lucide-react`, `@fontsource-variable/inter` and `sonner`.
  - Initially installed Recharts too, but removed it later when I dropped the raw statistics bar.
  - Wired Tailwind v4 + the `@/*` path alias.
  - Looked up the real coordinates of Chandigarh Junction (30.7024, 76.8215) and ISBT Sector 43 (30.7172, 76.7434) for the distance calculation.

**Prompts given to Code0:**
  1. "Polish App.tsx with the installed React Bits + framer-motion, UI-only, don't touch the axios call / verdict state; list the lines first, wait for go, then build."
  2. "Extend the train model + verdict endpoint so transferMin is computed via Haversine (no map API); return arrivalWithDelay / timeAvailable / nextBus / taxiOption; still validate trainNo + busTime; flag any test that breaks, don't edit it."

**What Code0 did:**
  - Reworked `App.tsx` with BlurText for the verdict word, DarkVeil for the fog background and Framer Motion for the spring-animated result card.
  - Added a static four-car train SVG, verdict-specific icons, tinted borders and subtle glow.
  - Removed the raw p50/p90 statistics and replaced them with a plain-English result sentence.
  - Added a details section for arrival time and available connection time.
  - Added conditional bus/taxi alternatives for Risky and Miss verdicts.
  - Added Inter font and Sonner toast notifications.
  - On the backend, added `haversineKm` + `transferMinFor` to calculate transfer time from geographical distance.
  - Extended the Mongoose model, seed and in-memory fallback with `arrivalPoint`, `busStand`, `travelMode`, `nextBus` and `taxiOption`.
  - Changed the verdict endpoint to use the computed transfer time instead of the value sent by the frontend.
  - Added `arrivalWithDelay`, `timeAvailable`, `nextBus` and `taxiOption` to the response.

**What I independently verified (my own calculations / terminal / browser, not Code0's word):**
  - Chandigarh Junction → ISBT Sector 43 is approximately **7.65 km**.
  - Checked the transfer calculation by hand using taxi speed of 20 km/h + 10 min buffer:
    - Travel time ≈ 23 min.
    - Buffer = 10 min.
    - Final transfer time = **33 min**, instead of the old assumed 45 min.
  - Used `curl` with train 12926 + 20:00 bus departure. Live Atlas response returned:
    - `transferMin`: 33
    - `arrivalWithDelay`: ≈ 15:50
    - `timeAvailable`: 250
    - `sampleData`: false (live database, not fallback).
  - The new calculation flipped 12926 + 20:00 from Miss (old −45) to Safe (new −33). Checked that this was the expected result of the new transfer calculation, not a verdict logic bug.
  - Checked the browser after a hard refresh because the tab was showing the stale build.
  - Confirmed the transfer-time input was gone and the new details block was showing correctly.
  - Tested 12926 + 13:00 → "You'll miss it". The alternatives block also appeared:
    - HRTC bus at 21:30.
    - Taxi: ≈ 30 min / ₹500.
  - Verified all three verdict states and the alternatives case in the browser.
  - First `bun run build` failed because of an invalid icon name. I traced it to the `Fog` import; Lucide React v1.94 exports `CloudFog`, not `Fog`. Swapped it and the build passed.

**Fixed / decisions I made:**
  - Completely removed the transfer-time input instead of trying to patch its number-handling issue (the screenshot showed `09999999999999999` going into the calculation). Since transfer time is now computed on the server, the input bug is no longer possible.
  - Kept the details block slate-300 instead of verdict-coloured so the information stays readable. Verdict colours are only used on the main word and card frame.
  - Updated the 4 Jest assertions that hardcoded the old −45 slack to the new −33 values because the transfer model changed, not the verdict logic.

**Result:** Initial React client built independently and connected to the live API. Later UI update made the verdict easier to understand and improved the overall look. Transfer time is now calculated from actual geographical distance instead of asking the user to enter it manually. The response also includes estimated arrival time, available connection time and fallback bus/taxi options. Build clean, all three verdict states + alternatives case verified in the browser.


## Entry 4: Single-Train Demo, Database Failure Handling, and Risk Engine

**Task:** Keep the demo focused on train 22451, make database availability explicit, and extract the verdict math into a pure typed function with focused tests.

**What Code0 helped with:**
  - Removed train 12926 from the in-memory data and database seed, keeping the demo centered on the reference trip.
  - Updated database handling to reuse an in-flight connection, wait for readiness before queries, clear rejected connection attempts for retry, and return HTTP 503 rather than silently using seeded data when MongoDB is unavailable. Seeded data remains available to tests and explicitly opted-in local development without `MONGODB_URI`; the Lambda runtime does not use it.
  - Extracted the verdict and percentile calculations into `server/riskEngine.ts`, keeping database access, validation, train lookup, and transfer calculation in the Express server.
  - Added tests for Safe, Risky, and You'll miss it outcomes, existing nearest-rank percentile behavior, database retry/readiness, and the seeded-data restrictions.

**What I independently verified:**
  - Ran `node .\\node_modules\\jest\\bin\\jest.js --verbose` from `server/`: **3 suites and 20 tests passed**.
  - Ran `bun run lint` and `bun run typecheck` from `server/`: both passed.
  - Confirmed the database tests mock Mongoose and cover HTTP 503, retry after a failed connection, sharing a pending connection, no seeded fallback in Lambda, and explicit local opt-in. These checks do not connect to Atlas.

**Result:** The risk calculation is independently testable, the demo supports only train 22451, and database failure is surfaced instead of masking it with sample data. No AWS resources were created or deployed.


## Entry 5: Client Motion, Responsive Layout, and Submission Documentation

**Task:** Make successful verdict submissions replay the result animation, remove unused client dependencies, improve narrow-screen readability, and keep the assessment documentation accurate.

**What Code0 helped with:**
  - Changed the result-card key to track successful submissions so repeated identical verdicts replay the entrance animation.
  - Standardized animation imports on `motion/react`; removed the direct `framer-motion` dependency and unused `recharts` dependency while retaining `motion`, which is used by `BlurText`.
  - Made the client layout fluid, reduced mobile spacing, allowed connection details to wrap, stacked fallback cards on narrow screens, and prevented the hero content from being clipped when it wraps.
  - Updated the README with the project background and clarified that AWS Amplify, Lambda/API Gateway, EventBridge, and SNS are future plans, not implemented or deployed features.

**What I independently verified:**
  - Ran client `bun run lint` and `bun run build`: both passed. Lint reported existing warnings; the build reported the existing Vite `__dirname` warning.
  - Repeated a successful submission with the same verdict in the browser and confirmed the card animation replayed.
  - Checked 320, 375, 768, and 1440 pixel browser widths: no horizontal overflow; connection details remained readable and fallback cards stacked on narrow screens.
  - Confirmed the README still states that no screenshot or public demo URL is included, rather than implying one exists.

**Result:** The same-verdict interaction works repeatedly, the client remains usable on mobile and desktop, and the submission documentation describes implemented functionality and AWS plans honestly.

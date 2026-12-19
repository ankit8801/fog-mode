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
import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// ── Types (the API contract) ─────────────────────────────────
export interface Train {
  trainNo: string;
  name: string;
  scheduledArrival: string; // 'HH:MM'
  delayHistory: number[];   // past observed delays, in minutes
}

export type Verdict = 'Safe' | 'Risky' | "You'll miss it";

// ── Seed data (replaced by MongoDB on step 6) ────────────────
const TRAINS: Record<string, Train> = {
  '22451': {
    trainNo: '22451',
    name: 'Mumbai-Chandigarh SF',
    scheduledArrival: '14:15',
    delayHistory: [180, 210, 240, 270, 300, 330, 360, 390, 420, 180, 200, 220],
  },
  '12926': {
    trainNo: '12926',
    name: 'Paschim Express',
    scheduledArrival: '12:20',
    delayHistory: [30, 60, 90, 120, 150, 180, 210, 240, 30, 45, 60],
  },
};

// ── Runtime guard (TS types are erased; Zod checks real input) ─
const VerdictRequest = z.object({
  train: z.string().min(1, 'train is required'),
  busTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'busTime must be HH:MM (24-hour)'),
  transferMin: z.number().int().min(0, 'transferMin must be >= 0').default(45),
});

// ── Helpers ───────────────────────────────────────────────────
const toMin = (t: string): number => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

const percentile = (arr: number[], p: number): number => {
  const sorted = [...arr].sort((a, b) => a - b); // copy first: sort() mutates
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)]; // guard against empty arrays
};

// ── App ────────────────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (_req: Request, res: Response) => res.json({ status: 'ok' }));

app.get('/api/trains', (_req: Request, res: Response) => {
  res.json(Object.values(TRAINS).map(({ trainNo, name, scheduledArrival }) =>
    ({ trainNo, name, scheduledArrival })));
});

app.get('/api/trains/:trainNo', (req: Request<{ trainNo: string }>, res: Response) => {
  const train = TRAINS[req.params.trainNo];
  if (!train) return res.status(404).json({ error: 'Train not found' });
  const p50 = percentile(train.delayHistory, 50);
  const p90 = percentile(train.delayHistory, 90);
  res.json({
    ...train,
    delayStats: { p50, p90, count: train.delayHistory.length },
    sampleData: true,
  });
});

app.post('/api/verdict', (req: Request, res: Response) => {
  const parsed = VerdictRequest.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const { train, busTime, transferMin } = parsed.data;

  const info = TRAINS[train];
  if (!info) return res.status(404).json({ error: 'Unknown train' });

  const slack = toMin(busTime) - toMin(info.scheduledArrival) - transferMin;
  const p50 = percentile(info.delayHistory, 50);
  const p90 = percentile(info.delayHistory, 90);

  const verdict: Verdict =
    slack >= p90 ? 'Safe' : slack >= p50 ? 'Risky' : "You'll miss it";

  res.json({ verdict, delayRange: [p50, p90], slackMinutes: slack, sampleData: true });
});

// Only listen when run directly — not when a test imports this file
if (require.main === module) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`API on http://localhost:${port}`));
}

export default app;
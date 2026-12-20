import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Train from './models/Train';
import { calculateDelayRange, calculateVerdict } from './riskEngine';
import { z } from 'zod';

dotenv.config();

export { type Verdict } from './riskEngine';

const MONGODB_URI = process.env.MONGODB_URI;
const DEMO_TRAIN_NO = '22451';
const isLambdaRuntime =
  Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
  Boolean(process.env.AWS_EXECUTION_ENV?.startsWith('AWS_Lambda_'));
const useSeededData =
  !isLambdaRuntime &&
  !MONGODB_URI &&
  (process.env.NODE_ENV === 'test' ||
    (process.env.NODE_ENV !== 'production' && process.env.FOG_MODE_USE_SEEDED_DATA === 'true'));

// ── Zod schema (input validation; TS types erased at runtime) ───────────────
const VerdictRequest = z.object({
  train: z.string().regex(/^\d{3,8}$/, 'train must be 3-8 digits'),
  busTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'busTime must be HH:MM (24-hour)'),
});

// ── Helpers: geography → transferMin ─────────────────────────────────────────
const toRad = (deg: number): number => (deg * Math.PI) / 180;
const haversineKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }): number => {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const transferMinFor = (info: {
  arrivalPoint: { lat: number; lng: number };
  busStand: { lat: number; lng: number };
  travelMode: 'walk' | 'auto' | 'taxi';
}): number => {
  const distKm = haversineKm(info.arrivalPoint, info.busStand);
  const speedKmh = info.travelMode === 'walk' ? 4 : info.travelMode === 'auto' ? 14 : 20;
  return Math.round((distKm / speedKmh) * 60) + 10;
};

// ── In-memory fallback: the original TRAINS object (used when no MONGODB_URI) ─
const TRAINS: Record<string, {
  trainNo: string;
  name: string;
  scheduledArrival: string;
  delayHistory: number[];
  arrivalPoint: { name: string; lat: number; lng: number };
  busStand: { name: string; lat: number; lng: number };
  travelMode: 'walk' | 'auto' | 'taxi';
  nextBus: string;
  taxiOption: string;
}> = {
  '22451': {
    trainNo: '22451',
    name: 'Mumbai-Chandigarh SF',
    scheduledArrival: '14:15',
    delayHistory: [180, 210, 240, 270, 300, 330, 360, 390, 420, 180, 200, 220],
    arrivalPoint: { name: 'Chandigarh Junction', lat: 30.7024, lng: 76.8215 },
    busStand: { name: 'ISBT Sector 43 (HRTC)', lat: 30.7172, lng: 76.7434 },
    travelMode: 'taxi',
    nextBus: 'HRTC 21:30',
    taxiOption: '≈30 min, ₹500',
  },
};

// ── MongoDB connection: one reusable attempt, shared by concurrent requests ─
let connectionAttempt: Promise<typeof mongoose> | null = null;

const isDatabaseReady = (): boolean => mongoose.connection.readyState === 1;

const ensureDatabaseReady = async (): Promise<void> => {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured');
  }

  if (isDatabaseReady()) return;

  if (
    !connectionAttempt ||
    mongoose.connection.readyState === 0 ||
    mongoose.connection.readyState === 3
  ) {
    connectionAttempt = mongoose.connect(MONGODB_URI).catch((error: unknown) => {
      connectionAttempt = null;
      throw error;
    });
  }

  await connectionAttempt;
  if (!isDatabaseReady()) {
    connectionAttempt = null;
    throw new Error('MongoDB connection did not become ready');
  }
};

type DatabaseQueryResult<T> = { ok: true; value: T } | { ok: false };

const runDatabaseQuery = async <T>(query: () => Promise<T>): Promise<DatabaseQueryResult<T>> => {
  try {
    await ensureDatabaseReady();
    return { ok: true, value: await query() };
  } catch (error) {
    const errorType = error instanceof Error ? error.name : 'Unknown error';
    console.error(`Database unavailable (${errorType}); returning HTTP 503.`);
    return { ok: false };
  }
};

// ── App ──────────────────────────────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json());

// ── Route: list all trains ──────────────────────────────────────────────────
app.get('/api/trains', async (_req: Request, res: Response) => {
  if (useSeededData) {
    return res.json(
      Object.values(TRAINS).map(({ trainNo, name, scheduledArrival }) => ({
        trainNo,
        name,
        scheduledArrival,
      })),
    );
  }

  const result = await runDatabaseQuery(async () =>
    Train.find({ trainNo: DEMO_TRAIN_NO }).select('trainNo name scheduledArrival').lean(),
  );
  if (!result.ok) return res.status(503).json({ error: 'Database unavailable' });
  return res.json(result.value);
});

// ── Route: train details + delayStats ───────────────────────────────────────
app.get('/api/trains/:trainNo', async (req: Request<{ trainNo: string }>, res: Response) => {
  if (req.params.trainNo !== DEMO_TRAIN_NO) {
    return res.status(404).json({ error: 'Train not found' });
  }

  let info: any;
  if (useSeededData) {
    info = TRAINS[req.params.trainNo];
  } else {
    const result = await runDatabaseQuery(() =>
      Train.findOne({ trainNo: req.params.trainNo }).lean(),
    );
    if (!result.ok) return res.status(503).json({ error: 'Database unavailable' });
    info = result.value;
  }
  if (!info) return res.status(404).json({ error: 'Train not found' });
  const [p50, p90] = calculateDelayRange(info.delayHistory);
  res.json({
    ...info,
    delayStats: { p50, p90, count: info.delayHistory.length },
    sampleData: useSeededData,
  });
});

// ── Route: verdict ──────────────────────────────────────────────────────────
app.post('/api/verdict', async (req: Request, res: Response) => {
  const parsed = VerdictRequest.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const { train, busTime } = parsed.data;
  if (train !== DEMO_TRAIN_NO) {
    return res.status(404).json({ error: 'Unknown train' });
  }

  let info: any;
  if (useSeededData) {
    info = TRAINS[train];
  } else {
    const result = await runDatabaseQuery(() => Train.findOne({ trainNo: train }));
    if (!result.ok) return res.status(503).json({ error: 'Database unavailable' });
    info = result.value;
  }
  if (!info) return res.status(404).json({ error: 'Unknown train' });

  const transferMin = transferMinFor(info);
  const calculation = calculateVerdict({
    scheduledArrival: info.scheduledArrival,
    busTime,
    delayHistory: info.delayHistory,
    transferMin,
  });

  res.json({
    verdict: calculation.verdict,
    delayRange: calculation.delayRange,
    transferMin,
    arrivalWithDelay: calculation.arrivalWithDelay,
    timeAvailable: calculation.timeAvailable,
    nextBus: info.nextBus,
    taxiOption: info.taxiOption,
    slackMinutes: calculation.slackMinutes,
    sampleData: useSeededData,
  });
});

// ── Only listen when run directly — not when a test imports this file ─────────
if (require.main === module) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`API on http://localhost:${port}`));
}

export default app;

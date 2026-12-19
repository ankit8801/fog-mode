import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Train from './models/Train';
import { z } from 'zod';

dotenv.config();

// ── Runtime guard: if no MONGODB_URI, fall back to seeded TRAINS data ──────
const MONGODB_URI = process.env.MONGODB_URI;

// ── Type: Verdict, exported for downstream consumers ───────────────────────
export type Verdict = 'Safe' | 'Risky' | "You'll miss it";

// ── Zod schema (input validation; TS types erased at runtime) ───────────────
const VerdictRequest = z.object({
  train: z.string().regex(/^\d{3,8}$/, 'train must be 3-8 digits'),
  busTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'busTime must be HH:MM (24-hour)'),
});

// ── Helpers (pure math, unchanged) ────────────────────────────────────────
const toMin = (t: string): number => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

const percentile = (arr: number[], p: number): number => {
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
};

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

const fmtTime = (mins: number): string => {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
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
  '12926': {
    trainNo: '12926',
    name: 'Paschim Express',
    scheduledArrival: '12:20',
    delayHistory: [30, 60, 90, 120, 150, 180, 210, 240, 30, 45, 60],
    arrivalPoint: { name: 'Chandigarh Junction', lat: 30.7024, lng: 76.8215 },
    busStand: { name: 'ISBT Sector 43 (HRTC)', lat: 30.7172, lng: 76.7434 },
    travelMode: 'taxi',
    nextBus: 'HRTC 21:30',
    taxiOption: '≈30 min, ₹500',
  },
};

// ── MongoDB connection (best-effort; never blocks app startup) ───────────────
let dbConnected = false;
if (MONGODB_URI) {
  mongoose
    .connect(MONGODB_URI)
    .then(() => {
      console.log('📡 Connected to MongoDB Atlas');
      dbConnected = true;
    })
    .catch((err) => {
      console.error('❌ MongoDB connection error (app continuing without DB):', err);
      dbConnected = false;
    });
} else {
  console.log(
    'ℹ️  MONGODB_URI not set — using seeded TRAINS fallback (tests, local dev)',
  );
  dbConnected = false;
}

// ── App ──────────────────────────────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json());

// ── Route: list all trains ──────────────────────────────────────────────────
app.get('/api/trains', async (_req: Request, res: Response) => {
  if (dbConnected) {
    const trains = await Train.find({}).select('trainNo name scheduledArrival').lean();
    res.json(trains);
  } else {
    res.json(
      Object.values(TRAINS).map(({ trainNo, name, scheduledArrival }) => ({
        trainNo,
        name,
        scheduledArrival,
      })),
    );
  }
});

// ── Route: train details + delayStats ───────────────────────────────────────
app.get('/api/trains/:trainNo', async (req: Request<{ trainNo: string }>, res: Response) => {
  let info: any;
  if (dbConnected) {
    info = await Train.findOne({ trainNo: req.params.trainNo }).lean();
  } else {
    info = TRAINS[req.params.trainNo];
  }
  if (!info) return res.status(404).json({ error: 'Train not found' });
  const p50 = percentile(info.delayHistory, 50);
  const p90 = percentile(info.delayHistory, 90);
  res.json({
    ...info,
    delayStats: { p50, p90, count: info.delayHistory.length },
    sampleData: !dbConnected,
  });
});

// ── Route: verdict ──────────────────────────────────────────────────────────
app.post('/api/verdict', async (req: Request, res: Response) => {
  const parsed = VerdictRequest.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const { train, busTime } = parsed.data;

  let info: any;
  if (dbConnected) {
    info = await Train.findOne({ trainNo: train });
  } else {
    info = TRAINS[train];
  }
  if (!info) return res.status(404).json({ error: 'Unknown train' });

  const p50 = percentile(info.delayHistory, 50);
  const p90 = percentile(info.delayHistory, 90);
  const transferMin = transferMinFor(info);
  const slack = toMin(busTime) - toMin(info.scheduledArrival) - transferMin;

  const verdict: Verdict =
    slack >= p90 ? 'Safe' : slack >= p50 ? 'Risky' : "You'll miss it";

  const arrivalWithDelayMin = toMin(info.scheduledArrival) + p90;

  res.json({
    verdict,
    delayRange: [p50, p90],
    transferMin,
    arrivalWithDelay: `≈ ${fmtTime(arrivalWithDelayMin)}`,
    timeAvailable: toMin(busTime) - arrivalWithDelayMin,
    nextBus: info.nextBus,
    taxiOption: info.taxiOption,
    slackMinutes: slack,
    sampleData: !dbConnected,
  });
});

// ── Only listen when run directly — not when a test imports this file ─────────
if (require.main === module) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`API on http://localhost:${port}`));
}

export default app;

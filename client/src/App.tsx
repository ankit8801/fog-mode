import { useEffect, useState } from 'react';
import axios from 'axios';
import { motion, useReducedMotion } from 'framer-motion';
import { Toaster, toast } from 'sonner';
import { AlertTriangle, Bus, Calendar, CloudFog, ShieldCheck, TrainFront, X, type LucideIcon } from 'lucide-react';
import BlurText from './components/BlurText';

type TrainOption = { trainNo: string; name: string; scheduledArrival: string };

type VerdictResponse = {
  verdict: string;
  delayRange: [number, number];
  transferMin: number;
  arrivalWithDelay: string;
  timeAvailable: number;
  nextBus: string;
  taxiOption: string;
  slackMinutes: number;
  sampleData: boolean;
};

// Safe → green, Risky → amber, Miss → red
const VERDICT_COLORS: Record<string, string> = {
  Safe: '#22c55e',
  Risky: '#f59e0b',
  "You'll miss it": '#ef4444',
};

const VERDICT_ICONS: Record<string, LucideIcon> = {
  Safe: ShieldCheck,
  Risky: AlertTriangle,
  "You'll miss it": X,
};

const verdictColor = (verdict: string) => VERDICT_COLORS[verdict] ?? '#94a3b8';

function VerdictIcon({ verdict }: { verdict: string }) {
  const Icon = VERDICT_ICONS[verdict] ?? X;
  return <Icon size={16} className="text-slate-400" />;
}

// One plain-English sentence per verdict — no raw stats.
// p90 drives the "running about Xh late" figure.
const verdictCopy = (verdict: string, busTime: string, p90: number) => {
  const late = Math.round((p90 / 60) * 10) / 10;
  if (verdict === 'Safe') {
    return `You'll make the ${busTime} bus with time to spare.`;
  }
  if (verdict === 'Risky') {
    return `You'll probably make it, but the train is running about ${late}h late. Keep a backup.`;
  }
  return `The train is running about ${late}h late — you'll miss the ${busTime} bus.`;
};

function TrainSilhouette() {
  return (
    <svg
      viewBox="0 0 240 60"
      className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 -z-10 opacity-10 text-slate-500"
      style={{ width: '320px', height: '80px' }}
      aria-hidden="true"
    >
      {/* Engine */}
      <rect x="6" y="18" width="36" height="24" rx="2" fill="currentColor" />
      <rect x="2" y="28" width="8" height="14" rx="1" fill="currentColor" />
      {/* Cab windows */}
      <rect x="10" y="20" width="8" height="8" rx="1" fill="#0a0e1a" />
      <rect x="22" y="20" width="8" height="8" rx="1" fill="#0a0e1a" />
      {/* Wheels */}
      <circle cx="14" cy="46" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="34" cy="46" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {/* Carriage 1 */}
      <rect x="44" y="18" width="48" height="24" rx="2" fill="currentColor" />
      <rect x="52" y="20" width="12" height="8" rx="1" fill="#0a0e1a" />
      <rect x="70" y="20" width="12" height="8" rx="1" fill="#0a0e1a" />
      <circle cx="56" cy="46" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="84" cy="46" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {/* Carriage 2 */}
      <rect x="96" y="18" width="48" height="24" rx="2" fill="currentColor" />
      <rect x="104" y="20" width="12" height="8" rx="1" fill="#0a0e1a" />
      <rect x="122" y="20" width="12" height="8" rx="1" fill="#0a0e1a" />
      <circle cx="108" cy="46" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="136" cy="46" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {/* Carriage 3 */}
      <rect x="148" y="18" width="48" height="24" rx="2" fill="currentColor" />
      <rect x="156" y="20" width="12" height="8" rx="1" fill="#0a0e1a" />
      <rect x="174" y="20" width="12" height="8" rx="1" fill="#0a0e1a" />
      <circle cx="160" cy="46" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="188" cy="46" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {/* Carriage 4 (short) */}
      <rect x="200" y="18" width="36" height="24" rx="2" fill="currentColor" />
      <rect x="206" y="20" width="12" height="8" rx="1" fill="#0a0e1a" />
      <circle cx="212" cy="46" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="230" cy="46" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export default function App() {
  // form fields
  const [train, setTrain] = useState('22451');
  const [busTime, setBusTime] = useState('20:00');

  // result
  const [result, setResult] = useState<VerdictResponse | null>(null);
  const [loading, setLoading] = useState(false);

  // the list of trains to show in the dropdown
  const [trains, setTrains] = useState<TrainOption[]>([]);

  const reducedMotion = useReducedMotion();

  // API base URL — from .env, settable for AWS later
  const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  // ── Fetch the train list on page load ──
  useEffect(() => {
    axios.get(`${API}/api/trains`)
      .then((res) => setTrains(res.data))
      .catch(() => toast.error('Could not load trains', { duration: 4000 }));
  }, [API]);

  // ── Submit the verdict form ──
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await axios.post(`${API}/api/verdict`, { train, busTime });
      setResult(res.data);
    } catch (err: any) {
      if (err.response?.status === 404) {
        toast.error('Train not found', { duration: 4000 });
      } else {
        toast.error(err.response?.data?.error || 'Something went wrong', { duration: 4000 });
      }
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative mx-auto max-w-[600px] px-4 py-16">
      {/* full-viewport background: dark base + WebGL fog (toned down) + film grain + static train silhouette + radial vignette */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[#0a0e1a]">
        <DarkVeil color="#334155" opacity={0.18} />
      </div>
      {/* Film grain — 1% opacity data-URI noise */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.01'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'repeat',
        }}
      />
      {/* Static train silhouette — bottom-left, ~10% opacity slate-tinted */}
      <TrainSilhouette />
      {/* Radial vignette so the card stays readable */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 35%, transparent 0%, rgba(2, 6, 23, 0.55) 100%)' }}
      />

      <h1 className="text-slate-200">Fog Mode</h1>
      <p className="mb-8 text-slate-400">Will you make your bus? Enter your train and connection time.</p>

      <form onSubmit={submit} className="flex flex-col gap-3 text-left">
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          <span className="flex items-center gap-1.5">
            <TrainFront size={16} className="text-slate-400" />
            Train
          </span>
          <select
            value={train}
            onChange={(e) => setTrain(e.target.value)}
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500/40"
          >
            {trains.length === 0 && <option value="22451">22451 — Paschim Express · Mumbai → Chandigarh</option>}
            {trains.map((t) => (
              <option key={t.trainNo} value={t.trainNo}>
                {t.trainNo} — {t.name} · Mumbai → Chandigarh
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-slate-300">
          <span className="flex items-center gap-1.5">
            <Bus size={16} className="text-slate-400" />
            Which bus are you catching?
          </span>
          <input
            type="time"
            value={busTime}
            onChange={(e) => setBusTime(e.target.value)}
            required
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500/40"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="self-start rounded-md bg-slate-200 px-4 py-2 text-sm font-medium text-slate-950 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Checking…' : 'Get verdict'}
        </button>
      </form>

      {result && (
        <motion.div
          key={result.verdict}
          initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          className="mt-6 rounded-xl bg-slate-900/70 p-5 text-left backdrop-blur-sm"
          style={{
            borderColor: `${verdictColor(result.verdict)}80`,
            boxShadow: `0 0 24px ${verdictColor(result.verdict)}33`,
          }}
        >
          <div className="flex items-center gap-2">
            <BlurText
              text={result.verdict}
              color={verdictColor(result.verdict)}
              trigger="load"
              className="text-[24px] font-medium"
            />
            <VerdictIcon verdict={result.verdict} />
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-slate-300">
            <CloudFog size={16} className="mt-0.5 shrink-0 text-slate-400" />
            <span>{verdictCopy(result.verdict, busTime, result.delayRange[1])}</span>
          </p>

          {/* Details block */}
          <div className="mt-4 space-y-2 text-sm text-slate-300">
            <p>You'll arrive at Chandigarh {result.arrivalWithDelay}</p>
            <p>
              Your bus leaves {busTime} · you'll have{' '}
              {result.timeAvailable >= 0
                ? `${result.timeAvailable} min`
                : `late by ${Math.abs(result.timeAvailable)} min`}
            </p>
            <p>Transfer: ~{result.transferMin} min (taxi)</p>
          </div>

          {/* Alternatives when Risky or Miss */}
          {(result.verdict === 'Risky' || result.verdict === "You'll miss it") && (
            <div className="mt-4 pt-4 border-t border-slate-700/40 space-y-2 text-sm text-slate-300">
              <p>Next option: {result.nextBus}</p>
              <p>{result.taxiOption}</p>
            </div>
          )}

          {result.sampleData && <p className="mt-2 text-xs text-slate-500">Sample data</p>}
        </motion.div>
      )}

      <Toaster position="top-right" richColors />
    </div>
  );
}

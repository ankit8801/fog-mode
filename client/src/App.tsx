import { useEffect, useState } from 'react';
import axios from 'axios';
import { motion, useReducedMotion, useSpring, useMotionValue } from 'framer-motion';
import { Toaster, toast } from 'sonner';
import { Bus, Calendar, TrainFront } from 'lucide-react';
import WinterTrainBanner from './components/WinterTrainBanner';
import VerdictCard, { type VerdictResult } from './components/VerdictCard';

type TrainOption = { trainNo: string; name: string; scheduledArrival: string };

const today = new Date().toISOString().split('T')[0];

// Separate subtle Motion interaction: a dot that gently floats between train and bus.
// Gated on reducedMotion so it respects user preferences.
function RouteDot() {
  const target = useMotionValue(0);
  const y = useSpring(target, { damping: 12, stiffness: 100 });

  useEffect(() => {
    let frame: number;
    let start = performance.now();
    const loop = (time: number) => {
      const elapsed = (time - start) / 1000;
      target.set(Math.sin(elapsed * 2) * 4);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return (
    <motion.div style={{ y }} className="w-2 h-2 rounded-full bg-orange-500 shadow-sm shrink-0" />
  );
}

export default function App() {
  // form fields
  const [train, setTrain] = useState('22451');
  const [busTime, setBusTime] = useState('20:00');
  const [travelDate, setTravelDate] = useState(today);

  // result
  const [result, setResult] = useState<VerdictResult | null>(null);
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
    <div className="relative mx-auto max-w-[600px] px-4 py-12 min-h-svh flex flex-col items-center">
      {/* Warm light-gray base background */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[#f4f2ec]" />

      {/* Faint atmospheric fog — subtle radial gradient */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: 'radial-gradient(ellipse 60% 50% at 50% 35%, rgba(148, 163, 184, 0.08) 0%, transparent 65%)',
        }}
      />

      {/* Very faint static film grain */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.004'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'repeat',
        }}
      />

      <main className="relative z-10 w-full flex flex-col items-center gap-6">
        {/* Winter hero banner — pixel-art scene, high-contrast heading/subtitle */}
        <WinterTrainBanner />

        {/* Train → bus route motif with a subtle Motion dot interaction */}
        <div className="flex items-center gap-2.5 px-2">
          <TrainFront size={18} className="text-orange-600 shrink-0" />
          <div className="flex-1 h-[1px] bg-slate-200" />
          {!reducedMotion ? (
            <RouteDot />
          ) : (
            <div className="w-2 h-2 rounded-full bg-orange-500 shadow-sm shrink-0" />
          )}
          <div className="flex-1 h-[1px] bg-slate-200" />
          <Bus size={18} className="text-slate-400 shrink-0" />
        </div>

        <form onSubmit={submit} className="w-full flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-left">
            <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <TrainFront size={16} className="text-slate-500" />
              Train
            </span>
            <select
              value={train}
              onChange={(e) => setTrain(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            >
              {trains.length === 0 && <option value="22451">22451 — Paschim Express · Mumbai → Chandigarh</option>}
              {trains.map((t) => (
                <option key={t.trainNo} value={t.trainNo}>
                  {t.trainNo} — {t.name} · Mumbai → Chandigarh
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-left">
            <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <Calendar size={16} className="text-slate-500" />
              Travel date
            </span>
            <input
              type="date"
              value={travelDate}
              onChange={(e) => setTravelDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-left">
            <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <Bus size={16} className="text-slate-500" />
              Which bus are you catching?
            </span>
            <input
              type="time"
              value={busTime}
              onChange={(e) => setBusTime(e.target.value)}
              required
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full self-start rounded-xl bg-orange-600 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
          >
            {loading ? 'Checking…' : 'Get verdict'}
          </button>
        </form>

        {result && (
          <VerdictCard key={result.verdict} result={result} busTime={busTime} />
        )}

        <Toaster position="top-right" richColors />
      </main>
    </div>
  );
}

import { useEffect, useState } from 'react';
import axios from 'axios';
import { motion, useReducedMotion, useSpring, useMotionValue } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { ArrowRight, Bus, Calendar, CloudFog, MapPin, TrainFront } from 'lucide-react';
import WinterTrainBanner from './components/WinterTrainBanner';
import VerdictCard, { type VerdictResult } from './components/VerdictCard';

type TrainDetails = {
  trainNo: string;
  name: string;
  scheduledArrival: string;
  delayStats: { p50: number; p90: number; count: number };
  sampleData: boolean;
};

type TripContext = { travelDate: string; arrivalDate: string; scheduledArrival: string };

const DEMO_TRAIN_NO = '22451';
const TRAIN_DEPARTURE_DATE = '2027-01-25';
const TRAIN_ARRIVAL_DATE = '2027-01-26';

const formatClockTime = (value: string): string => {
  const [hours, minutes] = value.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
};

function RouteDot() {
  const target = useMotionValue(0);
  const y = useSpring(target, { damping: 12, stiffness: 100 });

  useEffect(() => {
    let frame: number;
    const start = performance.now();
    const loop = (time: number) => {
      target.set(Math.sin(((time - start) / 1000) * 2) * 4);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return <motion.div style={{ y }} className="h-2 w-2 shrink-0 rounded-full bg-orange-400 shadow-sm" />;
}

function ConnectionPreview({
  busTime,
  scheduledArrival,
  delayStats,
  sampleData,
  detailsUnavailable,
}: {
  busTime: string;
  scheduledArrival: string;
  delayStats: TrainDetails['delayStats'] | null;
  sampleData: boolean | null;
  detailsUnavailable: boolean;
}) {
  return (
    <section
      aria-label="Connection preview"
      className="flex flex-col rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/90 p-5 shadow-2xl sm:p-8 lg:min-h-[calc(100vh-160px)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-300">Connection preview</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-50">Your transfer window</h2>
        </div>
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
          Ready to check
        </span>
      </div>

      <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5">
        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0B1120]/80 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Train arrival</p>
          <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-slate-100">
            {formatClockTime(scheduledArrival)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Jan 26 · Chandigarh</p>
        </div>
        <div className="flex items-center gap-1 text-orange-400" aria-hidden="true">
          <span className="h-px w-3 bg-orange-400/50 sm:w-5" />
          <ArrowRight size={16} />
          <span className="h-px w-3 bg-orange-400/50 sm:w-5" />
        </div>
        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0B1120]/80 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Manali bus</p>
          <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-slate-100">
            {formatClockTime(busTime)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Jan 26 · ISBT Sector 43</p>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-amber-300/15 bg-amber-300/5 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CloudFog size={20} className="mt-0.5 shrink-0 text-amber-300" />
            <div>
              <p className="text-sm font-semibold text-slate-100">Chandigarh · historical delay pattern</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Historical train-delay samples only — no live train or weather monitoring.
              </p>
            </div>
          </div>
          {delayStats ? (
            <div className="shrink-0 rounded-xl border border-amber-200/10 bg-slate-950/50 px-4 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">P50–P90 delay</p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-amber-200">
                {delayStats.p50}–{delayStats.p90} min
              </p>
              <p className="mt-1 text-[10px] text-slate-500">
                {sampleData ? 'Sample history' : `${delayStats.count} historical records`}
              </p>
            </div>
          ) : (
            <p className="shrink-0 text-xs text-slate-500">
              {detailsUnavailable ? 'Historical profile unavailable' : 'Loading historical profile…'}
            </p>
          )}
        </div>
      </div>

      <div className="mt-auto flex items-start gap-3 border-t border-white/10 pt-5">
        <Bus size={17} className="mt-0.5 shrink-0 text-slate-400" />
        <p className="text-sm leading-relaxed text-slate-400">
          Run the verdict to compare your connection time with the historical delay range and station transfer.
        </p>
      </div>
    </section>
  );
}

export default function App() {
  const [busTime, setBusTime] = useState('15:00');
  const [scheduledArrival, setScheduledArrival] = useState('14:15');
  const [delayStats, setDelayStats] = useState<TrainDetails['delayStats'] | null>(null);
  const [sampleData, setSampleData] = useState<boolean | null>(null);
  const [detailsUnavailable, setDetailsUnavailable] = useState(false);
  const [result, setResult] = useState<VerdictResult | null>(null);
  const [resultTripContext, setResultTripContext] = useState<TripContext | null>(null);
  const [resultRevision, setResultRevision] = useState(0);
  const [loading, setLoading] = useState(false);

  const reducedMotion = useReducedMotion();
  const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  useEffect(() => {
    axios
      .get<TrainDetails>(`${API}/api/trains/${DEMO_TRAIN_NO}`)
      .then(({ data }) => {
        setScheduledArrival(data.scheduledArrival);
        setDelayStats(data.delayStats);
        setSampleData(data.sampleData);
      })
      .catch(() => {
        setDetailsUnavailable(true);
        toast.error('Could not load train details', { duration: 4000 });
      });
  }, [API]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await axios.post(`${API}/api/verdict`, { train: DEMO_TRAIN_NO, busTime });
      setResult(response.data);
      setResultRevision((revision) => revision + 1);
      setResultTripContext({
        travelDate: TRAIN_DEPARTURE_DATE,
        arrivalDate: TRAIN_ARRIVAL_DATE,
        scheduledArrival,
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        toast.error('Train not found', { duration: 4000 });
      } else {
        toast.error(error.response?.data?.error || 'Something went wrong', { duration: 4000 });
      }
      setResult(null);
      setResultTripContext(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dark min-h-screen w-full bg-[#0B1120] text-slate-100">
      <nav className="w-full border-b border-white/10 bg-slate-950/60 px-4 py-3.5 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white shadow-lg shadow-orange-950/30">
              <CloudFog size={19} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-[0.16em] text-slate-100">FOG MODE</p>
              <p className="hidden text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500 sm:block">
                Winter connection planner
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-full border border-amber-300/15 bg-amber-300/5 px-3 py-1.5 text-[10px] font-medium text-amber-100 sm:text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-300" aria-hidden="true" />
            <span className="hidden sm:inline">BDTS → CDG&nbsp;·&nbsp;</span>
            <span>Historical risk · not live</span>
          </div>
        </div>
      </nav>

      <main className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-8 lg:grid-cols-12">
        <section className="min-w-0 space-y-5 lg:col-span-5" aria-label="Trip details">
          <WinterTrainBanner />

          <section
            className="overflow-hidden rounded-3xl border border-white/10 bg-slate-900/75 shadow-xl shadow-black/20"
            aria-label="Reference trip"
          >
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-orange-300">Reference itinerary</p>
                  <h2 className="mt-2 text-xl font-semibold text-slate-50">Train 22451</h2>
                  <p className="mt-1 text-sm text-slate-400">Mumbai–Chandigarh SF</p>
                </div>
                <TrainFront size={20} className="mt-1 shrink-0 text-slate-500" />
              </div>

              <div className="mt-6 flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-bold tracking-widest text-slate-300">BDTS</p>
                  <p className="mt-2 whitespace-nowrap font-mono text-base font-semibold tabular-nums text-slate-50 sm:text-xl">
                    12:00 PM
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Jan 25 · Bandra Terminus</p>
                </div>
                <div className="flex min-w-8 flex-1 items-center text-orange-400" aria-hidden="true">
                  <span className="h-px flex-1 border-t border-dashed border-slate-600" />
                  {!reducedMotion ? <RouteDot /> : <span className="h-2 w-2 shrink-0 rounded-full bg-orange-400" />}
                  <span className="h-px flex-1 border-t border-dashed border-slate-600" />
                  <ArrowRight size={15} className="shrink-0" />
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-bold tracking-widest text-slate-300">CDG</p>
                  <p className="mt-2 whitespace-nowrap font-mono text-base font-semibold tabular-nums text-slate-50 sm:text-xl">
                    {formatClockTime(scheduledArrival)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Jan 26 · Chandigarh</p>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-dashed border-white/10 bg-slate-950/40 px-5 py-4 sm:px-6">
              <MapPin size={16} className="mt-0.5 shrink-0 text-orange-300" />
              <p className="text-xs leading-relaxed text-slate-400">
                Continue from Chandigarh Junction to ISBT Sector 43. The station transfer is included in the verdict.
              </p>
            </div>
          </section>

          <form
            onSubmit={submit}
            className="rounded-3xl border border-white/10 bg-slate-900/75 p-5 shadow-xl shadow-black/20 sm:p-6"
          >
            <label className="flex flex-col gap-2 text-left">
              <span className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <Calendar size={16} className="text-orange-300" />
                Manali bus departure · Jan 26
              </span>
              <input
                type="time"
                value={busTime}
                onChange={(event) => setBusTime(event.target.value)}
                required
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 font-mono tabular-nums text-slate-100 [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-orange-400/40"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-orange-950/30 transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-orange-300/50"
            >
              {loading ? 'Checking…' : 'Get verdict'}
              {!loading && <ArrowRight size={16} />}
            </button>
          </form>
        </section>

        <section className="min-w-0 lg:col-span-7" aria-live="polite">
          {result ? (
            <VerdictCard
              key={resultRevision}
              result={result}
              busTime={busTime}
              travelDate={resultTripContext?.travelDate}
              arrivalDate={resultTripContext?.arrivalDate}
              scheduledArrival={resultTripContext?.scheduledArrival}
            />
          ) : (
            <ConnectionPreview
              busTime={busTime}
              scheduledArrival={scheduledArrival}
              delayStats={delayStats}
              sampleData={sampleData}
              detailsUnavailable={detailsUnavailable}
            />
          )}
        </section>
      </main>

      <Toaster position="top-right" richColors theme="dark" />
    </div>
  );
}

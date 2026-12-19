import { type LucideIcon } from 'lucide-react';
import { Bus, MapPin, TrainFront } from 'lucide-react';
import { motion } from 'framer-motion';

/**
 * Shape mirrors the server's VerdictResponse so the card stays in sync with
 * the API contract (shared/types.ts shape, kept inline here until the types
 * are promoted to shared/).
 */
export interface VerdictResult {
  verdict: 'Safe' | 'Risky' | "You'll miss it";
  delayRange: [number, number];
  transferMin: number;
  arrivalWithDelay: string;
  timeAvailable: number;
  nextBus: string;
  taxiOption: string;
  slackMinutes: number;
  sampleData: boolean;
}

interface VerdictCardProps {
  result: VerdictResult;
  busTime: string;
  scheduledArrival?: string;
}

interface Theme {
  bg: string;
  border: string;
  text: string;
}

const THEMES: Record<string, Theme> = {
  Safe: { bg: '#ECFDF5', border: '#10B981', text: '#065F46' },
  Risky: { bg: '#FFFBEB', border: '#F59E0B', text: '#92400E' },
  "You'll miss it": { bg: '#FEF2F2', border: '#E63946', text: '#991B1B' },
};

function stepMarker(active: boolean, theme: Theme) {
  return (
    <div
      className="relative z-10 w-5 h-5 rounded-full border-2 bg-white"
      style={{
        borderColor: active ? theme.border : '#cbd5e1',
        backgroundColor: active ? theme.border : '#fff',
      }}
    >
      <div
        className="absolute inset-0 rounded-full"
        style={{
          backgroundColor: active ? '#fff' : '#94a3b8',
          transform: active ? 'scale(0.55)' : 'scale(0.35)',
          transition: 'transform 0.2s ease',
        }}
      />
    </div>
  );
}

function AltCard({ icon, label, value, theme }: { icon: LucideIcon; label: string; value: string; theme: Theme }) {
  const Icon = icon;
  return (
    <div
      className="rounded-lg border p-3"
      style={{
        borderColor: '#e2e8f0',
        borderLeftWidth: '4px',
        borderLeftColor: theme.border,
        backgroundColor: theme.bg + '22', // very light tint
      }}
    >
      <div className="flex items-center gap-2 mb-1">
        <Icon size={13} style={{ color: theme.text }} />
        <span className="text-[11px] font-semibold text-slate-700 tracking-tight">{label}</span>
      </div>
      <p className="text-sm text-slate-600 leading-none">{value}</p>
    </div>
  );
}

export default function VerdictCard({ result, busTime, scheduledArrival }: VerdictCardProps) {
  const { verdict, delayRange, transferMin, arrivalWithDelay, timeAvailable, nextBus, taxiOption, sampleData } = result;
  const theme = THEMES[verdict] ?? THEMES.Safe;

  const buffer = timeAvailable >= 0 ? `+${timeAvailable} min buffer` : `${Math.abs(timeAvailable)} min too late`;

  const steps = [
    { label: 'Scheduled Arrival', value: scheduledArrival || '—' },
    {
      label: 'Estimated Arrival',
      value: `${arrivalWithDelay} · +${delayRange[0]}–${delayRange[1]} min`,
    },
    { label: 'Transfer', value: `${transferMin} min` },
    { label: 'Bus Departs', value: busTime },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 280, damping: 26 }}
      className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      style={{ borderLeft: `5px solid ${theme.border}` }}
    >
      {/* Verdict status header */}
      <div className="flex flex-col items-start gap-2 mb-6">
        <div
          className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5"
          style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
        >
          <TrainFront size={13} style={{ color: theme.text }} />
          <span className="font-heading text-sm font-semibold tracking-tight" style={{ color: theme.text }}>
            {verdict}
          </span>
        </div>
        <p className="font-heading text-base" style={{ color: '#0f172a' }}>
          {buffer}
        </p>
        {sampleData && (
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-slate-500 bg-slate-100 border border-slate-200">
            Sample data (p50–p90)
          </span>
        )}
      </div>

      {/* Visual timeline bar */}
      <section className="mb-6">
        <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-3">Journey</p>
        <div className="relative flex items-center px-2">
          <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1px] bg-slate-200" />
          {steps.map((step, i) => (
            <div key={i} className="flex-1 flex flex-col items-center px-1">
              {stepMarker(i === 1, theme)}
              <div className="mt-2 w-[86px] text-[11px] font-medium leading-tight text-center" style={{ color: i === 1 ? theme.text : '#475569' }}>
                {step.label}
              </div>
              <div className="text-[11px] leading-none text-center" style={{ color: i === 1 ? theme.text : '#64748b' }}>
                {step.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Fallback options — highlighted for Risky / miss */}
      {verdict !== 'Safe' && (
        <section className="rounded-xl border p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-3">Fallback options</p>
          <div className="grid grid-cols-2 gap-3">
            <AltCard icon={Bus} label="Next bus" value={nextBus} theme={theme} />
            <AltCard icon={MapPin} label="Taxi" value={taxiOption} theme={theme} />
          </div>
        </section>
      )}
    </motion.div>
  );
}

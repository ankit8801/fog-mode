import { type LucideIcon } from 'lucide-react';
import { Bus, MapPin, TrainFront } from 'lucide-react';
import { motion } from 'motion/react';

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
  travelDate?: string;
  arrivalDate?: string;
  scheduledArrival?: string;
}

interface Theme {
  bg: string;
  border: string;
  text: string;
}

const THEMES: Record<string, Theme> = {
  Safe: { bg: '#052e2b', border: '#34d399', text: '#a7f3d0' },
  Risky: { bg: '#422006', border: '#f59e0b', text: '#fcd34d' },
  "You'll miss it": { bg: '#450a0a', border: '#f87171', text: '#fecaca' },
};

function AltCard({ icon, label, value, theme }: { icon: LucideIcon; label: string; value: string; theme: Theme }) {
  const Icon = icon;
  return (
    <div
      className="rounded-lg border p-3"
      style={{
        borderColor: 'rgba(255,255,255,0.1)',
        borderLeftWidth: '4px',
        borderLeftColor: theme.border,
        backgroundColor: 'rgba(2,6,23,0.45)',
      }}
    >
      <div className="flex items-center gap-2 mb-1">
        <Icon size={13} style={{ color: theme.text }} />
        <span className="text-[11px] font-semibold tracking-tight text-slate-400">{label}</span>
      </div>
      <p className="break-words font-mono text-sm tabular-nums leading-relaxed text-slate-100">{value}</p>
    </div>
  );
}

const formatTripDate = (date: string): string => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

const parseClockMinutes = (value: string): number | null => {
  const match = value.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;

  return hours * 60 + minutes;
};

const formatClockTime = (minutes: number): string => {
  const time = ((minutes % 1440) + 1440) % 1440;
  const hours = Math.floor(time / 60);
  const displayHour = hours % 12 || 12;
  const period = hours < 12 ? 'AM' : 'PM';
  return `${displayHour}:${String(time % 60).padStart(2, '0')} ${period}`;
};

const formatArrivalRange = (
  scheduledArrival: string | undefined,
  arrivalDate: string | undefined,
  arrivalWithDelay: string,
  delayRange: [number, number],
): string => {
  const scheduledMinutes = scheduledArrival ? parseClockMinutes(scheduledArrival) : null;
  if (scheduledMinutes === null) {
    const p90ArrivalMinutes = parseClockMinutes(arrivalWithDelay);
    if (p90ArrivalMinutes === null) return arrivalWithDelay;
    const p50ArrivalMinutes = p90ArrivalMinutes - delayRange[1] + delayRange[0];
    return `${formatClockTime(p50ArrivalMinutes)} – ${formatClockTime(p90ArrivalMinutes)}`;
  }

  const formatEstimatedArrival = (minutes: number): string => {
    const dayOffset = Math.floor(minutes / 1440);
    const time = formatClockTime(minutes);
    if (!arrivalDate) return time;

    const [year, month, day] = arrivalDate.split('-').map(Number);
    const date = new Date(year, month - 1, day + dayOffset);
    const shortDate = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `${shortDate}, ${time}`;
  };

  return `${formatEstimatedArrival(scheduledMinutes + delayRange[0])} – ${formatEstimatedArrival(
    scheduledMinutes + delayRange[1],
  )}`;
};

const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours === 0) return `${remainingMinutes} min`;
  if (remainingMinutes === 0) return `${hours} hr`;
  return `${hours} hr ${remainingMinutes} min`;
};

export default function VerdictCard({
  result,
  busTime,
  travelDate,
  arrivalDate,
  scheduledArrival,
}: VerdictCardProps) {
  const { verdict, delayRange, transferMin, arrivalWithDelay, timeAvailable, nextBus, taxiOption, sampleData } = result;
  const theme = THEMES[verdict] ?? THEMES.Safe;
  const connectionBuffer = timeAvailable - transferMin;
  const verdictDescription = {
    Safe: 'There is enough time, even at the high end of the historical delay range.',
    Risky: 'A typical delay may still leave time, but the high-end estimate puts this connection at risk.',
    "You'll miss it": 'There may not be enough time for a typical historical delay.',
  }[verdict];
  const connectionTiming =
    connectionBuffer >= 0
      ? `At the high end of past delays, you could reach the bus stand about ${formatDuration(connectionBuffer)} before departure.`
      : `At the high end of past delays, you could reach the bus stand about ${formatDuration(-connectionBuffer)} after departure.`;

  const steps = [
    {
      label: 'Scheduled train arrival',
      description: arrivalDate
        ? `At Chandigarh Junction on ${formatTripDate(arrivalDate)}`
        : 'At Chandigarh Junction',
      value: scheduledArrival ? formatClockTime(parseClockMinutes(scheduledArrival) ?? 0) : 'Not available',
    },
    {
      label: 'Estimated train arrival',
      description: 'Historical range, not a trip-date forecast',
      value: formatArrivalRange(scheduledArrival, arrivalDate, arrivalWithDelay, delayRange),
      highlight: true,
    },
    {
      label: 'Chandigarh station → ISBT Sector 43',
      description: 'Estimated taxi ride, including a 10-minute buffer',
      value: `${transferMin} min`,
    },
    { label: 'Bus departs', description: 'Your planned connection', value: formatClockTime(parseClockMinutes(busTime) ?? 0) },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 280, damping: 26 }}
      className="w-full min-w-0 rounded-3xl border border-white/10 bg-slate-900/90 p-5 shadow-2xl shadow-black/30 sm:p-7"
      style={{ borderLeft: `5px solid ${theme.border}` }}
    >
      {/* Verdict status header */}
      <div className="mb-6 flex flex-col items-start gap-3">
        <div
          className="inline-flex items-center gap-2 rounded-full px-3 py-1.5"
          style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
        >
          <TrainFront size={13} style={{ color: theme.text }} />
          <span className="font-heading text-sm font-semibold tracking-tight" style={{ color: theme.text }}>
            {verdict}
          </span>
        </div>
        <p className="text-sm leading-relaxed text-slate-200">
          {verdictDescription}
        </p>
        <p className="text-sm leading-relaxed text-slate-400">{connectionTiming}</p>
        {sampleData && (
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-950/60 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
            Sample delay history
          </span>
        )}
        {travelDate && (
          <p className="text-xs text-slate-400">
            Train departs on <time dateTime={travelDate}>{formatTripDate(travelDate)}</time>
          </p>
        )}
        <p className="text-xs leading-relaxed text-slate-500">
          The timetable is for January 25–26, 2027. Delay estimates use historical samples, not live status or a prediction for these dates.
        </p>
      </div>

      <section className="mb-6" aria-labelledby="journey-heading">
        <h2 id="journey-heading" className="mb-3 text-sm font-semibold text-slate-100">
          Connection details
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {steps.map((step) => (
            <div
              key={step.label}
              className={`min-w-0 rounded-2xl border p-4 ${
                step.highlight ? 'border-orange-300/20 bg-orange-400/5' : 'border-white/10 bg-slate-950/45'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{step.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{step.description}</p>
              </div>
              <p className="mt-4 min-w-0 break-words font-mono text-lg font-semibold tabular-nums text-slate-100">
                {step.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Fallback options — highlighted for Risky / miss */}
      {verdict !== 'Safe' && (
        <section className="rounded-2xl border border-white/10 bg-slate-950/30 p-4 sm:p-5">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Fallback options</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <AltCard icon={Bus} label="Next bus" value={nextBus} theme={theme} />
            <AltCard icon={MapPin} label="Taxi" value={taxiOption} theme={theme} />
          </div>
        </section>
      )}
    </motion.div>
  );
}

export type Verdict = 'Safe' | 'Risky' | "You'll miss it";

export interface VerdictCalculationInput {
  scheduledArrival: string;
  busTime: string;
  delayHistory: number[];
  transferMin: number;
}

export interface VerdictCalculationResult {
  verdict: Verdict;
  delayRange: [number, number];
  arrivalWithDelay: string;
  timeAvailable: number;
  slackMinutes: number;
}

const toMin = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const percentile = (values: number[], p: number): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
};

export const calculateDelayRange = (values: number[]): [number, number] => [
  percentile(values, 50),
  percentile(values, 90),
];

const fmtTime = (minutes: number): string => {
  const time = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;
};

export const calculateVerdict = ({
  scheduledArrival,
  busTime,
  delayHistory,
  transferMin,
}: VerdictCalculationInput): VerdictCalculationResult => {
  const [p50, p90] = calculateDelayRange(delayHistory);
  const delayRange: [number, number] = [p50, p90];
  const slackMinutes = toMin(busTime) - toMin(scheduledArrival) - transferMin;
  const verdict: Verdict =
    slackMinutes >= p90 ? 'Safe' : slackMinutes >= p50 ? 'Risky' : "You'll miss it";
  const arrivalWithDelayMinutes = toMin(scheduledArrival) + p90;

  return {
    verdict,
    delayRange,
    arrivalWithDelay: `≈ ${fmtTime(arrivalWithDelayMinutes)}`,
    timeAvailable: toMin(busTime) - arrivalWithDelayMinutes,
    slackMinutes,
  };
};

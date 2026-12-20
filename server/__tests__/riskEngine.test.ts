import { calculateDelayRange, calculateVerdict } from '../riskEngine';

const delayHistory = [180, 210, 240, 270, 300, 330, 360, 390, 420, 180, 200, 220];

describe('calculateVerdict', () => {
  it.each([
    ['15:00', "You'll miss it", 12],
    ['18:48', 'Risky', 240],
    ['21:18', 'Safe', 390],
  ] as const)('returns %s connection risk at the expected boundary', (busTime, verdict, slackMinutes) => {
    const result = calculateVerdict({
      scheduledArrival: '14:15',
      busTime,
      delayHistory,
      transferMin: 33,
    });

    expect(result.verdict).toBe(verdict);
    expect(result.slackMinutes).toBe(slackMinutes);
  });

  it('uses the existing nearest-rank p50 and p90 percentiles', () => {
    expect(calculateDelayRange(delayHistory)).toEqual([240, 390]);

    const result = calculateVerdict({
      scheduledArrival: '14:15',
      busTime: '20:00',
      delayHistory,
      transferMin: 33,
    });
    expect(result.delayRange).toEqual([240, 390]);
    expect(result.arrivalWithDelay).toBe('≈ 20:45');
    expect(result.timeAvailable).toBe(-45);
  });
});

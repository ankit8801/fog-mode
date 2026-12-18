import request from 'supertest';
import app from '../index';

// 404 handler for unmatched routes: without it, supertest requests to unknown
// URLs hang on an open socket instead of resolving.
app.use((_req: any, res: any) => {
  res.status(404).json({ error: 'Not found' });
});

// Express error handler: supertest resolves requests on error, but an
// unhandled error would leave the socket open. Nothing in these routes throws.
app.use((_err: any, _req: any, res: any, _next: any) => {
  res.status(500).json({ error: _err?.message ?? 'Internal server error' });
});

// Seed: 22451 scheduledArrival '14:15' = 855 min; delayHistory has 12 values
// with p50 = 240, p90 = 390. Default transferMin = 45.

describe('POST /api/verdict', () => {
  it('bus 15:00 -> "You\'ll miss it" with 0 slack', async () => {
    // slack = toMin('15:00') - toMin('14:15') - 45 = 900 - 855 - 45 = 0
    // p50(240) > slack(0), p90(390) > slack(0) => "You'll miss it"
    const res = await request(app)
      .post('/api/verdict')
      .send({ train: '22451', busTime: '15:00' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      verdict: "You'll miss it",
      slackMinutes: 0,
      delayRange: [240, 390],
      sampleData: true,
    });
  });

  it('bus 20:00 -> "Risky"', async () => {
    // slack = 1200 - 855 - 45 = 300; p50(240) <= 300 < p90(390) => "Risky"
    const res = await request(app)
      .post('/api/verdict')
      .send({ train: '22451', busTime: '20:00' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      verdict: 'Risky',
      slackMinutes: 300,
      delayRange: [240, 390],
      sampleData: true,
    });
  });

  it('bus 22:00 -> "Safe"', async () => {
    // slack = 1320 - 855 - 45 = 420; slack(420) >= p90(390) => "Safe"
    const res = await request(app)
      .post('/api/verdict')
      .send({ train: '22451', busTime: '22:00' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      verdict: 'Safe',
      slackMinutes: 420,
      delayRange: [240, 390],
      sampleData: true,
    });
  });

  it('bus 18:15 -> "You\'ll miss it" (boundary, just under p50)', async () => {
    // slack = 1095 - 855 - 45 = 195; slack(195) < p50(240) => "You'll miss it"
    const res = await request(app)
      .post('/api/verdict')
      .send({ train: '22451', busTime: '18:15' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      verdict: "You'll miss it",
      slackMinutes: 195,
      delayRange: [240, 390],
      sampleData: true,
    });
  });

  it('bus 25:00 -> 400 (invalid busTime)', async () => {
    // "25:00" fails the /^([01]\d|2[0-3]):[0-5]\d$/ regex; Zod returns the
    // first issue's message and the route responds 400 without touching TRAINS.
    const res = await request(app)
      .post('/api/verdict')
      .send({ train: '22451', busTime: '25:00' });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: 'busTime must be HH:MM (24-hour)' });
  });

  it('missing train -> 400', async () => {
    // VerdictRequest requires `train` (min length 1); its absence fails
    // safeParse and the route responds 400.
    const res = await request(app)
      .post('/api/verdict')
      .send({ busTime: '20:00' });
    expect(res.status).toBe(400);
  });

  it('unknown train 99999 -> 404', async () => {
    // "99999" passes Zod validation but is not a key of TRAINS, so the
    // route responds 404 "Unknown train" before computing any percentiles.
    const res = await request(app)
      .post('/api/verdict')
      .send({ train: '99999', busTime: '20:00' });
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: 'Unknown train' });
  });
});

describe('GET /api/trains', () => {
  it('returns an array of length 2', async () => {
    // TRAINS has exactly two seeded entries: 22451 and 12926.
    const res = await request(app).get('/api/trains');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(2);
    expect(res.body.map((t: { trainNo: string }) => t.trainNo)).toEqual(
      expect.arrayContaining(['22451', '12926']),
    );
  });
});

describe('GET /api/trains/:trainNo', () => {
  it('22451 -> delayStats { p50: 240, p90: 390, count: 12 }', async () => {
    // delayHistory = [180, 210, 240, 270, 300, 330, 360, 390, 420, 180, 200, 220]
    // sorted     = [180, 180, 200, 210, 220, 240, 270, 300, 330, 360, 390, 420]
    // p50: idx = ceil(0.5 * 12) - 1 = 5  -> sorted[5]  = 240
    // p90: idx = ceil(0.9 * 12) - 1 = 10 -> sorted[10] = 390
    const res = await request(app).get('/api/trains/22451');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      trainNo: '22451',
      scheduledArrival: '14:15',
      sampleData: true,
      delayStats: { p50: 240, p90: 390, count: 12 },
    });
  });

  it('99999 -> 404', async () => {
    // "99999" is not a key of TRAINS, so the route responds 404 "Train not found".
    const res = await request(app).get('/api/trains/99999');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: 'Train not found' });
  });
});

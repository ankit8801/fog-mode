import request from 'supertest';

jest.mock('dotenv', () => ({
  __esModule: true,
  default: { config: jest.fn() },
}));

jest.mock('mongoose', () => ({
  __esModule: true,
  default: {
    connect: jest.fn(),
    connection: { readyState: 0 },
  },
}));

jest.mock('../models/Train', () => ({
  __esModule: true,
  default: {
    find: jest.fn(),
    findOne: jest.fn(),
  },
}));

type TestApp = {
  default: import('express').Express;
};

const loadServer = () => {
  jest.resetModules();
  const app = (require('../index') as TestApp).default;
  const mongoose = require('mongoose').default as {
    connect: jest.Mock;
    connection: { readyState: number };
  };
  const Train = require('../models/Train').default as {
    find: jest.Mock;
    findOne: jest.Mock;
  };

  return { app, mongoose, Train };
};

const setProductionEnvironment = () => {
  process.env.NODE_ENV = 'production';
  delete process.env.MONGODB_URI;
  delete process.env.FOG_MODE_USE_SEEDED_DATA;
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  delete process.env.AWS_EXECUTION_ENV;
};

describe('database availability', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    setProductionEnvironment();
  });

  it('returns 503 instead of seeded data when the configured connection fails, then retries', async () => {
    process.env.MONGODB_URI = 'mongodb://unit-test.invalid';
    const { app, mongoose, Train } = loadServer();

    mongoose.connect
      .mockImplementationOnce(() => {
        mongoose.connection.readyState = 2;
        return Promise.reject(new Error('connection refused')).finally(() => {
          mongoose.connection.readyState = 0;
        });
      })
      .mockImplementationOnce(() => {
        mongoose.connection.readyState = 1;
        return Promise.resolve(mongoose);
      });

    const firstResponse = await request(app).get('/api/trains');
    expect(firstResponse.status).toBe(503);
    expect(firstResponse.body).toEqual({ error: 'Database unavailable' });

    const trains = [{ trainNo: '22451', name: 'Database train' }];
    Train.find.mockReturnValue({
      select: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(trains) }),
    });

    const retryResponse = await request(app).get('/api/trains');
    expect(retryResponse.status).toBe(200);
    expect(retryResponse.body).toEqual(trains);
    expect(mongoose.connect).toHaveBeenCalledTimes(2);
  });

  it('shares an in-flight connection and waits for readiness before querying', async () => {
    process.env.MONGODB_URI = 'mongodb://unit-test.invalid';
    const { app, mongoose, Train } = loadServer();
    let resolveConnection!: (value: unknown) => void;
    let resolveConnectStarted!: () => void;
    const connectStarted = new Promise<void>((resolve) => {
      resolveConnectStarted = resolve;
    });
    const pendingConnection = new Promise((resolve) => {
      resolveConnection = resolve;
    });

    mongoose.connect.mockImplementation(() => {
      mongoose.connection.readyState = 2;
      resolveConnectStarted();
      return pendingConnection;
    });

    const trains = [{ trainNo: '22451', name: 'Database train' }];
    Train.find.mockReturnValue({
      select: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(trains) }),
    });

    const firstResponse = request(app).get('/api/trains').then((response) => response);
    await connectStarted;
    const secondResponse = request(app).get('/api/trains').then((response) => response);
    await new Promise((resolve) => setImmediate(resolve));

    expect(mongoose.connect).toHaveBeenCalledTimes(1);
    expect(Train.find).not.toHaveBeenCalled();

    mongoose.connection.readyState = 1;
    resolveConnection(mongoose);
    const responses = await Promise.all([firstResponse, secondResponse]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(Train.find).toHaveBeenCalledTimes(2);
  });

  it('does not use seeded data in Lambda when MongoDB is not configured', async () => {
    process.env.NODE_ENV = 'test';
    process.env.AWS_LAMBDA_FUNCTION_NAME = 'fog-mode-test';
    const { app, mongoose } = loadServer();

    const response = await request(app).get('/api/trains');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: 'Database unavailable' });
    expect(mongoose.connect).not.toHaveBeenCalled();
  });

  it('allows seeded data in local development only when explicitly opted in', async () => {
    process.env.NODE_ENV = 'development';
    process.env.FOG_MODE_USE_SEEDED_DATA = 'true';
    const { app, mongoose } = loadServer();

    const response = await request(app).get('/api/trains');

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(mongoose.connect).not.toHaveBeenCalled();
  });
});

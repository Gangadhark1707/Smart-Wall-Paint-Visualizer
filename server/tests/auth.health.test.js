const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-jwt-secret-key-at-least-32-chars';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/test_placeholder';
process.env.CLIENT_URL = 'http://localhost:4200';

const app = require('../src/app');
const User = require('../src/models/User.model');
const { AuditLog } = require('../src/models/AuditLog.model');
const bcrypt = require('bcryptjs');

let mongoServer;

jest.setTimeout(60000);

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.connection.close();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 1 API: Health & Authentication', () => {
  test('GET /api/v1/health reports ok when MongoDB is connected', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database.status).toBe('connected');
  });

  test('POST /api/v1/auth/register creates a user and returns JWT', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Painter',
      email: 'alice@example.com',
      password: 'Password123!'
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.role).toBe('user');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.accessToken).toBeTruthy();

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${res.body.data.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('alice@example.com');
  });

  test('POST /api/v1/auth/login rejects invalid credentials and logs admin login', async () => {
    const passwordHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash,
      role: 'admin',
      isActive: true
    });

    const badRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'WrongPassword'
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.success).toBe(false);

    const okRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPass123!'
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.user.role).toBe('admin');

    const logs = await AuditLog.find({ action: 'ADMIN_LOGIN' });
    expect(logs).toHaveLength(1);
    expect(logs[0].actorEmail).toBe('admin@example.com');
  });
});

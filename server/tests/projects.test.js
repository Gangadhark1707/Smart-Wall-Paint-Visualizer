const mongoose = require('mongoose');
const request = require('supertest');
const sharp = require('sharp');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-jwt-secret-key-at-least-32-chars';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/test_placeholder';
process.env.CLIENT_URL = 'http://localhost:4200';

jest.setTimeout(60000);

const app = require('../src/app');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  for (const collection of Object.values(mongoose.connection.collections)) {
    await collection.deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.connection.close();
  if (mongoServer) await mongoServer.stop();
});

async function register(name, email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123!'
  });
  expect(res.status).toBe(201);
  return res.body.data.accessToken;
}

describe('Phase 2 Room Project API', () => {
  test('creates, lists, retrieves and deletes an owner project', async () => {
    const token = await register('Room Owner', 'owner@example.com');
    const png = await sharp({
      create: { width: 320, height: 240, channels: 3, background: '#A0B0A5' }
    }).png().toBuffer();

    const created = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${token}`)
      .field('title', 'Modern Bedroom')
      .field('roomType', 'Bedroom')
      .attach('roomImage', png, { filename: 'room.png', contentType: 'image/png' });

    expect(created.status).toBe(201);
    expect(created.body.data.project.imageUrl).not.toContain('{PROJECT_ID}');
    expect(created.body.data.project.width).toBe(320);
    expect(created.body.data.project.height).toBe(240);
    const projectId = created.body.data.project.id;

    const image = await request(app)
      .get(`/api/v1/projects/${projectId}/image`)
      .set('Authorization', `Bearer ${token}`);
    expect(image.status).toBe(200);
    expect(image.headers['cache-control']).toBe('private, no-store');
    expect(image.headers['content-type']).toContain('image/jpeg');

    const listed = await request(app)
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${token}`);
    expect(listed.status).toBe(200);
    expect(listed.body.data.projects).toHaveLength(1);

    const updated = await request(app)
      .patch(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        wallLayers: [{
          layerId: 'wall-1',
          name: 'Selected Wall',
          visible: true,
          selection: {
            polygons: [{
              polygonId: 'polygon-1',
              mode: 'add',
              closed: true,
              vertices: [
                { x: 0.1, y: 0.1 },
                { x: 0.8, y: 0.1 },
                { x: 0.8, y: 0.7 }
              ]
            }],
            brushStrokes: [],
            width: 320,
            height: 240
          },
          polygons: [{
            polygonId: 'polygon-1',
            mode: 'add',
            closed: true,
            vertices: [
              { x: 0.1, y: 0.1 },
              { x: 0.8, y: 0.1 },
              { x: 0.8, y: 0.7 }
            ]
          }],
          mask: {
            imageUrl: 'inline-selection-mask',
            filename: 'selection-mask.json',
            width: 320,
            height: 240,
            featherPx: 1,
            hasBrushEdits: false
          },
          paint: {
            enabled: true,
            paintType: 'solid',
            colorHex: '#4F7F68',
            finish: 'Matte',
            opacity: 0.65,
            blendMode: 'multiply'
          }
        }]
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.project.wallLayers).toHaveLength(1);

    const reopened = await request(app)
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.project.wallLayers).toHaveLength(1);
    expect(reopened.body.data.project.wallLayers[0].paint.colorHex).toBe('#4F7F68');

    const deleted = await request(app)
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data.deleted).toBe(true);
  });

  test('rejects unauthorized and cross-user project access', async () => {
    const ownerToken = await register('Owner', 'owner2@example.com');
    const otherToken = await register('Other', 'other@example.com');
    const png = await sharp({
      create: { width: 100, height: 100, channels: 3, background: '#FFFFFF' }
    }).png().toBuffer();

    const created = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('title', 'Private Room')
      .field('roomType', 'Living Room')
      .attach('roomImage', png, { filename: 'private.png', contentType: 'image/png' });
    expect(created.status).toBe(201);
    const projectId = created.body.data.project.id;

    const missingAuth = await request(app).get(`/api/v1/projects/${projectId}/image`);
    expect(missingAuth.status).toBe(401);

    const crossUser = await request(app)
      .get(`/api/v1/projects/${projectId}/image`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(crossUser.status).toBe(404);
  });

  test('rejects non-image content and oversized dimensions', async () => {
    const token = await register('Validator', 'validator@example.com');

    const text = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${token}`)
      .field('title', 'Invalid Text')
      .field('roomType', 'Office')
      .attach('roomImage', Buffer.from('not an image'), { filename: 'room.txt', contentType: 'text/plain' });
    expect(text.status).toBe(400);

    const oversized = await sharp({
      create: { width: 8000, height: 5001, channels: 3, background: '#FFFFFF' }
    }).png().toBuffer();

    const dimensions = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${token}`)
      .field('title', 'Too Large')
      .field('roomType', 'Office')
      .attach('roomImage', oversized, { filename: 'large.png', contentType: 'image/png' });
    expect(dimensions.status).toBe(400);
  });
});

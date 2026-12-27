const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-jwt-secret-key-at-least-32-chars';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/test_placeholder';
process.env.CLIENT_URL = 'http://localhost:4200';

const app = require('../src/app');
const User = require('../src/models/User.model');
const { AuditLog } = require('../src/models/AuditLog.model');
const { Color } = require('../src/models/Color.model');
const { Pattern } = require('../src/models/Pattern.model');
const { Project } = require('../src/models/Project.model');
const { registerSchema, loginSchema, updateProfileSchema } = require('../src/validators/auth.validator');
const requireRole = require('../src/middlewares/role.middleware');
const ApiError = require('../src/utils/ApiError');

jest.setTimeout(60000);

describe('Phase 1 Schema, Validator & Middleware Verification (No DB Mock)', () => {
  const sampleObjectId = new mongoose.Types.ObjectId();

  describe('User.model.js', () => {
    test('accepts valid user and hides passwordHash in toSafeJSON()', async () => {
      const user = new User({
        name: 'Alex Rivera',
        email: 'ALEX@EXAMPLE.COM',
        passwordHash: '$2b$12$examplehashvalueexamplehashvalue123456',
        role: 'user'
      });
      await expect(user.validate()).resolves.toBeUndefined();
      expect(user.email).toBe('alex@example.com');
      const safe = user.toSafeJSON();
      expect(safe.passwordHash).toBeUndefined();
      expect(safe.role).toBe('user');
    });

    test('rejects invalid email and unsupported role', async () => {
      const user = new User({
        name: 'A',
        email: 'not-an-email',
        passwordHash: 'hash',
        role: 'superadmin'
      });
      await expect(user.validate()).rejects.toMatchObject({
        errors: {
          name: expect.anything(),
          email: expect.anything(),
          role: expect.anything()
        }
      });
    });
  });

  describe('AuditLog.model.js', () => {
    test('accepts valid audit log event', async () => {
      const log = new AuditLog({
        actorId: sampleObjectId,
        actorEmail: 'admin@wallvisualizer.local',
        action: 'ADMIN_LOGIN',
        targetType: 'auth',
        targetId: sampleObjectId,
        summary: 'Admin signed in'
      });
      await expect(log.validate()).resolves.toBeUndefined();
    });

    test('rejects unknown action enum', async () => {
      const log = new AuditLog({
        actorId: sampleObjectId,
        actorEmail: 'admin@wallvisualizer.local',
        action: 'UNKNOWN_ACTION',
        targetType: 'auth',
        summary: 'Invalid'
      });
      await expect(log.validate()).rejects.toMatchObject({
        errors: {
          action: expect.anything()
        }
      });
    });
  });

  describe('Color.model.js', () => {
    test('computes RGB automatically from hex during validate()', async () => {
      const color = new Color({
        name: 'Sage Mist',
        code: 'sw-1042',
        hex: '#5e7b6f',
        family: 'Greens',
        finish: 'Eggshell',
        createdBy: sampleObjectId
      });

      await expect(color.validate()).resolves.toBeUndefined();
      expect(color.hex).toBe('#5E7B6F');
      expect(color.code).toBe('SW-1042');
      expect(color.rgb).toEqual({ r: 94, g: 123, b: 111 });
    });

    test('rejects malformed hex color', async () => {
      const color = new Color({
        name: 'Bad Hex',
        code: 'BAD-1',
        hex: '#12345',
        family: 'Neutrals',
        createdBy: sampleObjectId
      });

      await expect(color.validate()).rejects.toThrow();
    });
  });

  describe('Pattern.model.js', () => {
    test('accepts valid procedural pattern and rejects missing patternKind', async () => {
      const validPattern = new Pattern({
        name: 'Vertical Pinstripe',
        category: 'Stripes',
        sourceType: 'procedural',
        proceduralConfig: { patternKind: 'vertical-stripes', tileSize: 64, strokeWidth: 12, gap: 12 },
        createdBy: sampleObjectId
      });
      await expect(validPattern.validate()).resolves.toBeUndefined();

      const invalidProcedural = new Pattern({
        name: 'Broken Procedural',
        category: 'Stripes',
        sourceType: 'procedural',
        createdBy: sampleObjectId
      });
      await expect(invalidProcedural.validate()).rejects.toThrow();
    });

    test('requires imageUrl when sourceType is image', async () => {
      const missingImage = new Pattern({
        name: 'Damask Texture',
        category: 'Textured',
        sourceType: 'image',
        createdBy: sampleObjectId
      });
      await expect(missingImage.validate()).rejects.toThrow();
    });
  });

  describe('Project.model.js', () => {
    const buildLayer = (idx) => ({
      layerId: `layer-${idx}`,
      name: `Wall ${idx}`,
      visible: true,
      mask: {
        imageUrl: `/api/v1/uploads/files/masks/${sampleObjectId}-mask.png`,
        filename: `${sampleObjectId}-mask.png`,
        width: 1920,
        height: 1080,
        featherPx: 1,
        hasBrushEdits: false
      },
      polygons: [
        {
          polygonId: 'poly-1',
          mode: 'add',
          closed: true,
          vertices: [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
            { x: 100, y: 100 }
          ]
        }
      ],
      paint: {
        paintType: 'solid',
        colorId: sampleObjectId,
        colorHex: '#5E7B6F',
        finish: 'Matte',
        opacity: 0.85,
        blendMode: 'realistic'
      }
    });

    test('accepts valid project with wallLayers, polygons, and paint settings', async () => {
      const project = new Project({
        userId: sampleObjectId,
        title: 'Living Room Design',
        roomType: 'Living Room',
        originalImage: {
          url: `/api/v1/uploads/files/rooms/${sampleObjectId}-room.jpg`,
          filename: `${sampleObjectId}-room.jpg`,
          width: 1920,
          height: 1080,
          mimeType: 'image/jpeg',
          sizeBytes: 102400
        },
        wallLayers: [buildLayer(1)]
      });
      await expect(project.validate()).resolves.toBeUndefined();
    });

    test('rejects more than 12 wallLayers', async () => {
      const tooManyLayers = new Project({
        userId: sampleObjectId,
        title: 'Overflow Layers',
        originalImage: {
          url: '/api/v1/uploads/files/rooms/a.png',
          filename: 'a.png',
          width: 800,
          height: 600,
          mimeType: 'image/png',
          sizeBytes: 5000
        },
        wallLayers: Array.from({ length: 13 }, (_, i) => buildLayer(i + 1))
      });
      await expect(tooManyLayers.validate()).rejects.toMatchObject({
        errors: {
          wallLayers: expect.anything()
        }
      });
    });
  });

  describe('Zod v4 Auth Validators & RBAC Middleware', () => {
    test('registerSchema and loginSchema validate and reject unknown fields', () => {
      const ok = registerSchema.safeParse({
        name: 'Sam',
        email: 'SAM@TEST.COM',
        password: 'Password123!'
      });
      expect(ok.success).toBe(true);
      expect(ok.data.email).toBe('sam@test.com');

      const badStrict = loginSchema.safeParse({
        email: 'sam@test.com',
        password: 'Password123!',
        role: 'admin'
      });
      expect(badStrict.success).toBe(false);

      const badProfile = updateProfileSchema.safeParse({ newPassword: 'NewPassword123!' });
      expect(badProfile.success).toBe(false);
    });

    test('requireRole middleware blocks non-admin and permits admin', () => {
      const guard = requireRole('admin');
      const nextDenied = jest.fn();
      guard({ user: { role: 'user' } }, {}, nextDenied);
      expect(nextDenied.mock.calls[0][0]).toBeInstanceOf(ApiError);
      expect(nextDenied.mock.calls[0][0].statusCode).toBe(403);

      const nextAllowed = jest.fn();
      guard({ user: { role: 'admin' } }, {}, nextAllowed);
      expect(nextAllowed).toHaveBeenCalledWith();
    });
  });

  describe('Express Health & Protected Route (Disconnected DB State)', () => {
    test('GET /api/v1/health reports 503 degraded honestly when MongoDB is disconnected', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.data.status).toBe('degraded');
      expect(res.body.data.database.status).toBe('disconnected');
    });

    test('GET /api/v1/auth/me rejects missing JWT with 401', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });
});

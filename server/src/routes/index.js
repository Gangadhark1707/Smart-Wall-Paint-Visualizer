const express = require('express');
const { getDbStatus } = require('../config/db');
const authRoutes = require('./auth.routes');
const projectRoutes = require('./project.routes');

const router = express.Router();

router.get('/health', (req, res) => {
  const dbStatus = getDbStatus();
  const isHealthy = dbStatus.readyState === 1;

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    data: {
      status: isHealthy ? 'ok' : 'degraded',
      service: 'smart-wall-paint-visualizer-api',
      version: '1.0.0',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database: {
        status: dbStatus.status,
        name: dbStatus.name
      }
    }
  });
});

router.use('/auth', authRoutes);
router.use('/projects', projectRoutes);

module.exports = router;

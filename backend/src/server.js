// ============================================================================
// SOLARIS AI - Express Backend Entry Point
// ============================================================================

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { testDatabaseConnection } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const propertyRoutes = require('./routes/propertyRoutes');
const telemetryRoutes = require('./routes/telemetryRoutes');
const applianceRoutes = require('./routes/applianceRoutes');
const simulatorRoutes = require('./routes/simulatorRoutes');
const intelligenceRoutes = require('./routes/intelligenceRoutes');
const adminRoutes = require('./routes/adminRoutes');
const technicianRoutes = require('./routes/technicianRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// --- Global Middleware ---
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());

// --- Health Check Route ---
app.get('/api/health', async (_req, res) => {
  try {
    await testDatabaseConnection();
    res.status(200).json({
      status: 'ok',
      service: 'SOLARIS AI API',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      service: 'SOLARIS AI API',
      database: 'disconnected',
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// --- API Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/telemetry', telemetryRoutes);
app.use('/api/appliances', applianceRoutes);
app.use('/api/simulator', simulatorRoutes);
app.use('/api/intelligence', intelligenceRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/technician', technicianRoutes);

// --- 404 Fallback Handler ---
app.use((_req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'API endpoint not found.',
  });
});

// --- Global Error Handler ---
app.use((err, _req, res, _next) => {
  console.error('[SOLARIS API Error]:', err);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Internal server error.',
  });
});

// --- Start Server ---
app.listen(PORT, () => {
  console.log(`SOLARIS AI Backend running on http://localhost:${PORT}`);
});
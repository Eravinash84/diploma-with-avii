const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const { initDatabase } = require('./db');

const publicRoutes = require('./routes/public');
const authRoutes = require('./routes/auth');
const materialsRoutes = require('./routes/materials');
const ordersRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');

function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'bteup-study-hub', timestamp: new Date().toISOString() });
  });

  app.use('/api/v1/public', publicRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/materials', materialsRoutes);
  app.use('/api/v1/orders', ordersRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use((err, _req, res, _next) => {
    if (err && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Uploaded file is too large.' });
    }
    if (err) {
      return res.status(400).json({ error: err.message || 'Bad request.' });
    }
    return res.status(500).json({ error: 'Internal server error.' });
  });

  if (fs.existsSync(config.clientDistDir)) {
    app.use(express.static(config.clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(config.clientDistDir, 'index.html'));
    });
  }

  return app;
}

async function startServer() {
  await initDatabase();
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`Diploma with Avii API & Web running on http://localhost:${config.port}`);
  });
  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };

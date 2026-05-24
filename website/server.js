require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../shared/db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'changeme_secret';

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ─── Middleware: auth ───
function requireAuth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1] || req.query.token;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// ─── Home ───
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Verification route ───
app.get('/verify/:token', (req, res) => {
  const { token } = req.params;
  const record = db.get('verification_tokens').find({ token }).value();

  if (!record) {
    return res.sendFile(path.join(__dirname, 'public', 'verify-error.html'));
  }

  // Check expiry
  if (new Date() > new Date(record.expiresAt)) {
    db.get('verification_tokens').remove({ token }).write();
    return res.sendFile(path.join(__dirname, 'public', 'verify-expired.html'));
  }

  // Mark user as verified
  db.get('users')
    .find({ discordId: record.discordId })
    .assign({ verified: true, verifiedAt: new Date().toISOString() })
    .write();

  // Remove token
  db.get('verification_tokens').remove({ token }).write();

  res.sendFile(path.join(__dirname, 'public', 'verify-success.html'));
});

// ─── Panel login (by server ID) ───
app.get('/panel/:serverId', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'panel-login.html'));
});

app.get('/panel', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'panel-login.html'));
});

// ─── API: Panel login ───
app.post('/api/panel/login', (req, res) => {
  const { serverId, username, password } = req.body;
  const server = db.get('servers').find({ serverId: serverId?.toUpperCase() }).value();

  if (!server) {
    return res.status(404).json({ error: 'Server not found' });
  }

  if (server.username !== username) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const valid = bcrypt.compareSync(password, server.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ serverId: server.serverId, ownerId: server.ownerId }, JWT_SECRET, { expiresIn: '7d' });

  res.json({
    success: true,
    token,
    server: {
      id: server.serverId,
      name: server.name,
      status: server.status,
      ram: server.ram,
      disk: server.disk,
      cpu: server.cpu,
      createdAt: server.createdAt,
    }
  });
});

// ─── API: Get panel dashboard data ───
app.get('/api/panel/dashboard', requireAuth, (req, res) => {
  const server = db.get('servers').find({ serverId: req.user.serverId }).value();
  if (!server) return res.status(404).json({ error: 'Server not found' });

  // Simulated live stats
  const stats = {
    name: server.name,
    serverId: server.serverId,
    status: server.status,
    ram: { used: Math.floor(Math.random() * 300 + 100), total: 512 },
    cpu: Math.floor(Math.random() * 30 + 5),
    disk: { used: Math.floor(Math.random() * 2000 + 500), total: 5120 },
    uptime: Math.floor((Date.now() - new Date(server.createdAt).getTime()) / 1000),
    createdAt: server.createdAt,
    ownerEmail: server.ownerEmail,
  };

  res.json(stats);
});

// ─── API: Server control ───
app.post('/api/panel/control', requireAuth, (req, res) => {
  const { action } = req.body;
  const validActions = ['start', 'stop', 'restart'];
  if (!validActions.includes(action)) return res.status(400).json({ error: 'Invalid action' });

  const newStatus = action === 'stop' ? 'stopped' : 'running';
  db.get('servers').find({ serverId: req.user.serverId }).assign({ status: newStatus }).write();

  res.json({ success: true, status: newStatus, action });
});

// ─── API: Admin stats ───
app.get('/api/admin/stats', (req, res) => {
  const adminPass = req.headers['x-admin-password'];
  if (adminPass !== (process.env.ADMIN_PASSWORD || 'admin123')) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  res.json({
    totalUsers: db.get('users').size().value(),
    verifiedUsers: db.get('users').filter({ verified: true }).size().value(),
    totalServers: db.get('servers').size().value(),
    runningServers: db.get('servers').filter({ status: 'running' }).size().value(),
  });
});

// ─── Start ───
app.listen(PORT, () => {
  console.log(`🌐 Website running on port ${PORT}`);
  console.log(`🔗 Base URL: ${process.env.BASE_URL || `http://localhost:${PORT}`}`);
});

module.exports = app;

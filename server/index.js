const path = require('path');
const express = require('express');
const { getState, setState } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/state', (req, res) => {
  try {
    res.json(getState());
  } catch (err) {
    console.error('Failed to load state', err);
    res.status(500).json({ error: 'Failed to load state' });
  }
});

app.put('/api/state', (req, res) => {
  try {
    setState(req.body);
    res.json({ ok: true });
  } catch (err) {
    console.error('Failed to save state', err);
    res.status(500).json({ error: 'Failed to save state' });
  }
});

app.get('/healthz', (req, res) => res.send('ok'));

app.listen(PORT, () => {
  console.log(`Territory CRM listening on port ${PORT}`);
});

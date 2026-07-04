const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

const DAILY_SLOTS = ['09:00', '09:45', '10:30', '11:15', '13:00', '14:00', '14:45', '15:30', '16:15'];

app.use(express.json());
app.use(express.static(__dirname));

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// ----- Services -----
app.get('/api/services', (req, res) => {
  const services = db.prepare('SELECT * FROM services ORDER BY id').all();
  res.json(services);
});

// ----- Stylists -----
app.get('/api/stylists', (req, res) => {
  const stylists = db.prepare('SELECT * FROM stylists ORDER BY id').all();
  res.json(stylists);
});

// ----- Availability -----
// GET /api/availability?date=YYYY-MM-DD&stylistId=optional
app.get('/api/availability', (req, res) => {
  const { date, stylistId } = req.query;
  if (!date) return res.status(400).json({ error: 'date é obrigatório' });

  const stylists = db.prepare('SELECT id FROM stylists').all().map((s) => s.id);
  const relevantStylists = stylistId ? [Number(stylistId)] : stylists;

  const bookedRows = db
    .prepare('SELECT stylist_id, appointment_time FROM appointments WHERE appointment_date = ?')
    .all(date);

  const bookedSet = new Set(bookedRows.map((r) => `${r.stylist_id}|${r.appointment_time}`));

  const slots = DAILY_SLOTS.map((time) => {
    const freeStylist = relevantStylists.find((sId) => !bookedSet.has(`${sId}|${time}`));
    return { time, available: Boolean(freeStylist) };
  });

  res.json({ date, slots });
});

// ----- Appointments -----
// GET /api/appointments?date=YYYY-MM-DD
app.get('/api/appointments', (req, res) => {
  const date = req.query.date || todayStr();
  const rows = db
    .prepare(
      `SELECT a.id, a.client_name, a.appointment_date, a.appointment_time, a.status,
              s.name AS service_name, s.price_cents,
              st.name AS stylist_name
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN stylists st ON st.id = a.stylist_id
       WHERE a.appointment_date = ?
       ORDER BY a.appointment_time`
    )
    .all(date);
  res.json(rows);
});

// POST /api/appointments { serviceId, stylistId (nullable), date, time, clientName }
app.post('/api/appointments', (req, res) => {
  const { serviceId, stylistId, date, time, clientName } = req.body;

  if (!serviceId || !date || !time || !clientName) {
    return res.status(400).json({ error: 'Campos obrigatórios: serviceId, date, time, clientName' });
  }

  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(serviceId);
  if (!service) return res.status(404).json({ error: 'Serviço não encontrado' });

  const stylists = db.prepare('SELECT id FROM stylists').all().map((s) => s.id);
  const candidates = stylistId ? [Number(stylistId)] : [service.stylist_id, ...stylists];

  const booked = db
    .prepare('SELECT stylist_id FROM appointments WHERE appointment_date = ? AND appointment_time = ?')
    .all(date, time)
    .map((r) => r.stylist_id);

  const chosenStylist = candidates.find((sId) => sId && !booked.includes(sId));

  if (!chosenStylist) {
    return res.status(409).json({ error: 'Não há profissional disponível nesse horário' });
  }

  const result = db
    .prepare(
      `INSERT INTO appointments (service_id, stylist_id, client_name, appointment_date, appointment_time, status)
       VALUES (?, ?, ?, ?, ?, 'confirmed')`
    )
    .run(serviceId, chosenStylist, clientName, date, time);

  const created = db
    .prepare(
      `SELECT a.id, a.client_name, a.appointment_date, a.appointment_time, a.status,
              s.name AS service_name, s.price_cents,
              st.name AS stylist_name
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN stylists st ON st.id = a.stylist_id
       WHERE a.id = ?`
    )
    .get(result.lastInsertRowid);

  res.status(201).json(created);
});

// ----- Stats (owner panel) -----
app.get('/api/stats', (req, res) => {
  const date = req.query.date || todayStr();

  const countRow = db
    .prepare('SELECT COUNT(*) AS n FROM appointments WHERE appointment_date = ?')
    .get(date);

  const revenueRow = db
    .prepare(
      `SELECT COALESCE(SUM(s.price_cents), 0) AS total
       FROM appointments a JOIN services s ON s.id = a.service_id
       WHERE a.appointment_date = ?`
    )
    .get(date);

  const stylistTotal = db.prepare('SELECT COUNT(*) AS n FROM stylists').get().n;
  const bookedRows = db
    .prepare('SELECT stylist_id, appointment_time FROM appointments WHERE appointment_date = ?')
    .all(date);
  const bookedSet = new Set(bookedRows.map((r) => `${r.stylist_id}|${r.appointment_time}`));
  const stylistIds = db.prepare('SELECT id FROM stylists').all().map((s) => s.id);

  let freeSlots = 0;
  for (const time of DAILY_SLOTS) {
    const hasFree = stylistIds.some((sId) => !bookedSet.has(`${sId}|${time}`));
    if (hasFree) freeSlots += 1;
  }

  res.json({
    date,
    count: countRow.n,
    revenueCents: revenueRow.total,
    freeSlots,
  });
});

// ----- Settings -----
app.get('/api/settings/online-booking', (req, res) => {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'online_booking_enabled'").get();
  res.json({ enabled: row.value === '1' });
});

app.put('/api/settings/online-booking', (req, res) => {
  const { enabled } = req.body;
  db.prepare("UPDATE settings SET value = ? WHERE key = 'online_booking_enabled'").run(
    enabled ? '1' : '0'
  );
  res.json({ enabled: Boolean(enabled) });
});

app.listen(PORT, () => {
  console.log(`Debora Hair rodando em http://localhost:${PORT}`);
});

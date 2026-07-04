const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'data.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS stylists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    price_cents INTEGER NOT NULL,
    stylist_id INTEGER REFERENCES stylists(id),
    icon TEXT NOT NULL DEFAULT 'scissors'
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    service_id INTEGER NOT NULL REFERENCES services(id),
    stylist_id INTEGER NOT NULL REFERENCES stylists(id),
    client_name TEXT NOT NULL,
    appointment_date TEXT NOT NULL,
    appointment_time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const stylistCount = db.prepare('SELECT COUNT(*) AS n FROM stylists').get().n;
if (stylistCount === 0) {
  const insertStylist = db.prepare('INSERT INTO stylists (name) VALUES (?)');
  const anaId = insertStylist.run('Ana').lastInsertRowid;
  const biancaId = insertStylist.run('Bianca').lastInsertRowid;

  const insertService = db.prepare(
    'INSERT INTO services (name, duration_minutes, price_cents, stylist_id, icon) VALUES (?, ?, ?, ?, ?)'
  );
  insertService.run('Corte Feminino', 45, 7000, anaId, 'scissors');
  insertService.run('Coloração Completa', 150, 22000, biancaId, 'wave');
  insertService.run('Escova Modelada', 50, 6000, anaId, 'drop');
  insertService.run('Manicure & Pedicure', 70, 8500, biancaId, 'clock');
}

const settingCount = db.prepare('SELECT COUNT(*) AS n FROM settings').get().n;
if (settingCount === 0) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('online_booking_enabled', '1');
}

module.exports = db;

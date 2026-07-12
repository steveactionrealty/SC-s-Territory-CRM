const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'territory.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT,
    address TEXT,
    city TEXT,
    state TEXT,
    zip TEXT,
    phone TEXT,
    email TEXT,
    specialty TEXT,
    temperature TEXT,
    accessNotes TEXT,
    position INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contacts (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT,
    title TEXT,
    phone TEXT,
    email TEXT,
    type TEXT,
    roleCategory TEXT,
    power INTEGER,
    reportsTo TEXT,
    notes TEXT,
    lastContactDate TEXT,
    lastContactMethod TEXT,
    nextTouchpoint TEXT,
    callLog TEXT,
    position INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_contacts_account_id ON contacts(account_id);
`);

const ACCOUNT_FIELDS = ['name', 'address', 'city', 'state', 'zip', 'phone', 'email', 'specialty', 'temperature', 'accessNotes'];
const CONTACT_FIELDS = ['name', 'title', 'phone', 'email', 'type', 'roleCategory', 'power', 'reportsTo', 'notes', 'lastContactDate', 'lastContactMethod', 'nextTouchpoint'];

function getState() {
  const accounts = db.prepare('SELECT * FROM accounts ORDER BY position').all();
  const contacts = db.prepare('SELECT * FROM contacts ORDER BY position').all();

  const contactsByAccount = new Map();
  for (const row of contacts) {
    const contact = {
      id: row.id,
      name: row.name || '',
      title: row.title || '',
      phone: row.phone || '',
      email: row.email || '',
      type: row.type || '',
      roleCategory: row.roleCategory || '',
      power: row.power == null ? '' : row.power,
      reportsTo: row.reportsTo || '',
      notes: row.notes || '',
      lastContactDate: row.lastContactDate || '',
      lastContactMethod: row.lastContactMethod || '',
      nextTouchpoint: row.nextTouchpoint || '',
      callLog: row.callLog ? JSON.parse(row.callLog) : []
    };
    if (!contactsByAccount.has(row.account_id)) contactsByAccount.set(row.account_id, []);
    contactsByAccount.get(row.account_id).push(contact);
  }

  const accountList = accounts.map(row => ({
    id: row.id,
    name: row.name || '',
    address: row.address || '',
    city: row.city || '',
    state: row.state || '',
    zip: row.zip || '',
    phone: row.phone || '',
    email: row.email || '',
    specialty: row.specialty || '',
    temperature: row.temperature || '',
    accessNotes: row.accessNotes || '',
    contacts: contactsByAccount.get(row.id) || []
  }));

  const routeRow = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('route');
  const route = routeRow ? JSON.parse(routeRow.value) : [];

  return { accounts: accountList, route };
}

const replaceState = db.transaction((state) => {
  db.prepare('DELETE FROM contacts').run();
  db.prepare('DELETE FROM accounts').run();

  const insertAccount = db.prepare(`
    INSERT INTO accounts (id, name, address, city, state, zip, phone, email, specialty, temperature, accessNotes, position)
    VALUES (@id, @name, @address, @city, @state, @zip, @phone, @email, @specialty, @temperature, @accessNotes, @position)
  `);
  const insertContact = db.prepare(`
    INSERT INTO contacts (id, account_id, name, title, phone, email, type, roleCategory, power, reportsTo, notes, lastContactDate, lastContactMethod, nextTouchpoint, callLog, position)
    VALUES (@id, @account_id, @name, @title, @phone, @email, @type, @roleCategory, @power, @reportsTo, @notes, @lastContactDate, @lastContactMethod, @nextTouchpoint, @callLog, @position)
  `);

  const accounts = Array.isArray(state.accounts) ? state.accounts : [];
  accounts.forEach((acct, accountIndex) => {
    const row = { id: acct.id, position: accountIndex };
    for (const f of ACCOUNT_FIELDS) row[f] = acct[f] == null ? '' : acct[f];
    insertAccount.run(row);

    const contacts = Array.isArray(acct.contacts) ? acct.contacts : [];
    contacts.forEach((c, contactIndex) => {
      const crow = { id: c.id, account_id: acct.id, position: contactIndex };
      for (const f of CONTACT_FIELDS) crow[f] = c[f] == null ? '' : c[f];
      crow.power = c.power === '' || c.power == null ? null : parseInt(c.power, 10) || null;
      crow.callLog = JSON.stringify(Array.isArray(c.callLog) ? c.callLog : []);
      insertContact.run(crow);
    });
  });

  const route = Array.isArray(state.route) ? state.route : [];
  db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run('route', JSON.stringify(route));
});

function setState(state) {
  replaceState(state);
}

module.exports = { db, getState, setState };

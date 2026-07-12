#!/usr/bin/env node
// Seeds the SQLite database from a JSON file produced by the app's "Export" button.
// Usage: node scripts/migrate.js path/to/export.json

const fs = require('fs');
const path = require('path');
const { setState } = require('../server/db');

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/migrate.js path/to/export.json');
  process.exit(1);
}

const raw = fs.readFileSync(path.resolve(file), 'utf8');
const data = JSON.parse(raw);

if (!Array.isArray(data.accounts)) {
  console.error('Expected the export JSON to have an "accounts" array. Got:', Object.keys(data));
  process.exit(1);
}

setState(data);

const contactCount = data.accounts.reduce((sum, a) => sum + (Array.isArray(a.contacts) ? a.contacts.length : 0), 0);
console.log(`Imported ${data.accounts.length} accounts and ${contactCount} contacts.`);

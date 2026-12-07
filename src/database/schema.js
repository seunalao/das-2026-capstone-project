import { db } from "./connection.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    city TEXT NOT NULL,
    venue TEXT NOT NULL,
    date TEXT NOT NULL,
    organizer_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ticket_tiers (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    name TEXT NOT NULL,
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    capacity INTEGER NOT NULL CHECK (capacity >= 0),
    available INTEGER NOT NULL CHECK (available >= 0),
    FOREIGN KEY (event_id) REFERENCES events(id)
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    reference TEXT UNIQUE NOT NULL,
    tier_id TEXT NOT NULL,
    attendee_id TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (tier_id) REFERENCES ticket_tiers(id)
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE COLLATE NOCASE NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    role TEXT NOT NULL CHECK (
      role IN ('attendee', 'organizer', 'staff')
    ),
    created_at TEXT NOT NULL
  );
`);

// Add new booking columns safely to existing databases.
const migrateBookings = db.transaction(() => {
  const bookingColumns = db
    .prepare("PRAGMA table_info(bookings)")
    .all()
    .map((column) => column.name);

  const newBookingColumns = [
    ["expires_at", "TEXT"],
    ["paid_at", "TEXT"],
    ["payment_transaction_id", "TEXT"],
    ["refund_amount_cents", "INTEGER NOT NULL DEFAULT 0"],
    ["refunded_at", "TEXT"],
  ];

  for (const [column, definition] of newBookingColumns) {
    if (!bookingColumns.includes(column)) {
      db.exec(`ALTER TABLE bookings ADD COLUMN ${column} ${definition}`);
    }
  }
});

migrateBookings.immediate();

// Waitlist entries are ordered by their creation time.
db.exec(`
  CREATE TABLE IF NOT EXISTS waitlist_entries (
    id TEXT PRIMARY KEY,
    tier_id TEXT NOT NULL,
    attendee_id TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    status TEXT NOT NULL DEFAULT 'waiting',
    created_at TEXT NOT NULL,
    FOREIGN KEY (tier_id) REFERENCES ticket_tiers(id)
  );

  CREATE TABLE IF NOT EXISTS waitlist_offers (
    id TEXT PRIMARY KEY,
    waitlist_entry_id TEXT NOT NULL,
    tier_id TEXT NOT NULL,
    attendee_id TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    status TEXT NOT NULL DEFAULT 'offered',
    offered_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (waitlist_entry_id) REFERENCES waitlist_entries(id),
    FOREIGN KEY (tier_id) REFERENCES ticket_tiers(id)
  );

  CREATE INDEX IF NOT EXISTS idx_waitlist_entries_order
  ON waitlist_entries(tier_id, status, created_at);

  CREATE INDEX IF NOT EXISTS idx_waitlist_offers_expiry
  ON waitlist_offers(status, expires_at);
`);

console.log("Database tables and Build 8 migrations created successfully.");

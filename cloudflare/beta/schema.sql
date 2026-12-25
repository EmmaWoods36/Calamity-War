-- Statistics are running totals per day. There is no row per player, visit or match, so there is nothing to link together.
CREATE TABLE IF NOT EXISTS stats (day TEXT NOT NULL, metric TEXT NOT NULL, value TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, metric, value)) WITHOUT ROWID;
-- Feedback a tester chose to send. No name, email, account, IP address or location.
CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, category TEXT NOT NULL, message TEXT NOT NULL, version TEXT NOT NULL, place TEXT NOT NULL, device TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, mailed INTEGER NOT NULL DEFAULT 0);

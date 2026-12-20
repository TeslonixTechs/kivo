import * as SQLite from "expo-sqlite";

const database = SQLite.openDatabaseSync("kivo.db");

database.execSync(`
  CREATE TABLE IF NOT EXISTS profile (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS kits (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TEXT);
  CREATE TABLE IF NOT EXISTS activity (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TEXT);
`);

const parse = (value) => value ? JSON.parse(value) : null;

export const db = {
  profile: {
    get: () => parse(database.getFirstSync("SELECT data FROM profile WHERE id = ?", ["current"])?.data),
    save: (profile) => {
      database.runSync(
        "INSERT OR REPLACE INTO profile (id, data) VALUES (?, ?)",
        ["current", JSON.stringify(profile)],
      );
    },
  },
  kits: {
    all: () => database.getAllSync("SELECT data FROM kits ORDER BY created_at DESC")
      .map((row) => parse(row.data)),
    get: (id) => parse(database.getFirstSync("SELECT data FROM kits WHERE id = ?", [id])?.data),
    save: (kit) => {
      database.runSync(
        "INSERT OR REPLACE INTO kits (id, data, created_at) VALUES (?, ?, ?)",
        [kit.id, JSON.stringify(kit), kit.createdAt || ""],
      );
    },
    remove: (id) => database.runSync("DELETE FROM kits WHERE id = ?", [id]),
  },
  activity: {
    all: () => database.getAllSync("SELECT data FROM activity ORDER BY created_at DESC")
      .map((row) => parse(row.data)),
    add: (item) => {
      const saved = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        createdAt: new Date().toISOString(),
        ...item,
      };
      database.runSync(
        "INSERT INTO activity (id, data, created_at) VALUES (?, ?, ?)",
        [saved.id, JSON.stringify(saved), saved.createdAt],
      );
      return saved;
    },
  },
  reset: () => {
    database.execSync("DELETE FROM profile; DELETE FROM kits; DELETE FROM activity;");
  },
};

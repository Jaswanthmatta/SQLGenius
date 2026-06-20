import pg from 'pg';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DATABASE_URL = process.env.DATABASE_URL;
let isPostgres = false;
let pgPool = null;
let sqliteDb = null;

if (DATABASE_URL) {
  console.log('Database Config: Connecting to PostgreSQL/Supabase...');
  pgPool = new pg.Pool({
    connectionString: DATABASE_URL,
    ssl: DATABASE_URL.includes('supabase') || DATABASE_URL.includes('render') || DATABASE_URL.includes('neon') || DATABASE_URL.includes('localhost') === false
      ? { rejectUnauthorized: false }
      : false,
  });
  isPostgres = true;
} else {
  console.log('Database Config: No DATABASE_URL found. Using local SQLite.');
  const dbPath = process.env.VERCEL
    ? '/tmp/sqlite.db'
    : path.resolve(__dirname, 'sqlite.db');
  sqliteDb = new sqlite3.Database(dbPath);
  isPostgres = false;
}

// Convert $1, $2 placeholders to ? for SQLite and execute
function sqliteQuery(text, params = []) {
  return new Promise((resolve, reject) => {
    // Replace $1, $2, etc. with ?
    const convertedText = text.replace(/\$\d+/g, '?');
    
    const isSelect = convertedText.trim().toUpperCase().startsWith('SELECT');
    if (isSelect) {
      sqliteDb.all(convertedText, params, (err, rows) => {
        if (err) {
          console.error('SQLite Select Error:', err, 'SQL:', convertedText);
          reject(err);
        } else {
          resolve({ rows });
        }
      });
    } else {
      sqliteDb.run(convertedText, params, function (err) {
        if (err) {
          console.error('SQLite Run Error:', err, 'SQL:', convertedText);
          reject(err);
        } else {
          resolve({ rows: [], lastID: this.lastID, changes: this.changes });
        }
      });
    }
  });
}

export const db = {
  isPostgres,
  async query(text, params = []) {
    if (isPostgres) {
      try {
        return await pgPool.query(text, params);
      } catch (err) {
        console.error('PostgreSQL Query Error:', err);
        throw err;
      }
    } else {
      return sqliteQuery(text, params);
    }
  },
  async initialize() {
    const createTableQuery = isPostgres
      ? `CREATE TABLE IF NOT EXISTS query_history (
          id SERIAL PRIMARY KEY,
          prompt TEXT NOT NULL,
          generated_sql TEXT NOT NULL,
          explanation TEXT,
          schema_used TEXT,
          dialect TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );`
      : `CREATE TABLE IF NOT EXISTS query_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          prompt TEXT NOT NULL,
          generated_sql TEXT NOT NULL,
          explanation TEXT,
          schema_used TEXT,
          dialect TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );`;
    
    try {
      await this.query(createTableQuery);
      console.log('Database initialized successfully.');
    } catch (err) {
      console.error('Database initialization failed:', err);
    }
  }
};
export default db;

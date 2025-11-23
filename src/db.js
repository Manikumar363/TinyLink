const { Pool } = require('pg');

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL in environment');
  process.exit(1);
}

// Configure SSL for Neon (cloud) vs local Postgres
const isNeon = DATABASE_URL.includes('neon.tech');
const poolConfig = {
  connectionString: DATABASE_URL,
};

// Only add SSL config if using Neon or if sslmode is in the URL
if (isNeon || DATABASE_URL.includes('sslmode=require')) {
  poolConfig.ssl = { rejectUnauthorized: false };
}

const pool = new Pool(poolConfig);

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool
};

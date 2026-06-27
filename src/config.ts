import { strict as assert } from 'node:assert';

export interface Config {
  libre: {
    email: string;
    password: string;
    lluVersion: string;
  };
  db: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
  };
  pollIntervalMs: number;
}

export function loadConfig(): Config {
  const {
    LIBRE_EMAIL,
    LIBRE_PASSWORD,
    LIBRE_LLU_VERSION,
    DB_HOST,
    DB_PORT,
    DB_USER,
    DB_PASSWORD,
    DB_NAME,
    POLL_INTERVAL_MIN,
  } = process.env;

  assert(LIBRE_EMAIL, 'LIBRE_EMAIL is required');
  assert(LIBRE_PASSWORD, 'LIBRE_PASSWORD is required');
  assert(DB_HOST, 'DB_HOST is required');
  assert(DB_USER, 'DB_USER is required');
  assert(DB_PASSWORD, 'DB_PASSWORD is required');
  assert(DB_NAME, 'DB_NAME is required');

  return {
    libre: {
      email: LIBRE_EMAIL,
      password: LIBRE_PASSWORD,
      lluVersion: LIBRE_LLU_VERSION || '4.16.0',
    },
    db: {
      host: DB_HOST,
      port: parseInt(DB_PORT || '3306', 10),
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
    },
    pollIntervalMs: parseInt(POLL_INTERVAL_MIN || '10', 10) * 60_000,
  };
}

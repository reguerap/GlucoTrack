import mysql from 'mysql2/promise';
import type { Config } from './config.js';

export async function createPool(config: Config['db']) {
  const pool = mysql.createPool({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    waitForConnections: true,
    connectionLimit: 5,
  });

  // Verify connectivity on startup
  const conn = await pool.getConnection();
  conn.release();
  return pool;
}

// --- Patient ---

export async function upsertPatient(
  pool: mysql.Pool,
  patient: { patientId: string; firstName: string; lastName: string; country: string }
): Promise<void> {
  await pool.execute(
    `INSERT INTO patients (patient_id, first_name, last_name, country)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       first_name = VALUES(first_name),
       last_name = VALUES(last_name),
       country = VALUES(country)`,
    [patient.patientId, patient.firstName, patient.lastName, patient.country]
  );
}

// --- Sensor ---

export async function upsertSensor(
  pool: mysql.Pool,
  sensor: { serialNumber: string; activatedAt: string; warmupMinutes: number; patientType: number | null }
): Promise<void> {
  await pool.execute(
    `INSERT INTO sensors (serial_number, activated_at, warmup_minutes, patient_type)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       activated_at = VALUES(activated_at),
       warmup_minutes = VALUES(warmup_minutes),
       patient_type = VALUES(patient_type)`,
    [sensor.serialNumber, sensor.activatedAt, sensor.warmupMinutes, sensor.patientType]
  );
}

// --- Patient Targets ---

export async function upsertTargets(
  pool: mysql.Pool,
  targets: { patientId: string; targetLow: number; targetHigh: number }
): Promise<void> {
  // INSERT IGNORE — only inserts if this combination doesn't exist yet
  await pool.execute(
    `INSERT IGNORE INTO patient_targets (patient_id, target_low, target_high)
     VALUES (?, ?, ?)`,
    [targets.patientId, targets.targetLow, targets.targetHigh]
  );
}

// --- Readings ---

export interface ReadingRow {
  patientId: string;
  factoryTimestamp: string;
  timestamp: string;
  value: number;
  trendArrow: number | null;
  trendMessage: string | null;
  measurementColor: number | null;
  isHigh: boolean;
  isLow: boolean;
  type: number;
  source: 'history' | 'logbook';
  rawJson: string;
}

export async function insertReadings(pool: mysql.Pool, readings: ReadingRow[]): Promise<number> {
  if (readings.length === 0) return 0;

  const sql = `
    INSERT IGNORE INTO readings
      (patient_id, factory_timestamp, timestamp, value, trend_arrow, trend_message,
       measurement_color, is_high, is_low, type, source, raw_json)
    VALUES ?
  `;

  const values = readings.map(r => [
    r.patientId,
    r.factoryTimestamp,
    r.timestamp,
    r.value,
    r.trendArrow,
    r.trendMessage,
    r.measurementColor,
    r.isHigh,
    r.isLow,
    r.type,
    r.source,
    r.rawJson,
  ]);

  const [result] = await pool.query(sql, [values]);
  return (result as any).affectedRows;
}

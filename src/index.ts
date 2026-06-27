import { LibreLinkClient } from 'libre-link-unofficial-api';
import { loadConfig } from './config.js';
import { createPool, upsertPatient, upsertSensor, upsertTargets, insertReadings, type ReadingRow } from './db.js';

const config = loadConfig();

const client = new LibreLinkClient({
  email: config.libre.email,
  password: config.libre.password,
  lluVersion: config.libre.lluVersion,
});

const pool = await createPool(config.db);
console.log('[glucotrack] Connected to MariaDB');

await client.login();
console.log('[glucotrack] Logged into LibreLink');

async function poll() {
  try {
    const [history, logbook] = await Promise.all([
      client.history(),
      client.logbook(),
    ]);

    // Extract metadata from the first history reading's _options
    const options = history[0]?._options;
    if (options) {
      // Upsert patient
      await upsertPatient(pool, {
        patientId: options.patientId,
        firstName: options.firstName,
        lastName: options.lastName,
        country: options.country,
      });

      // Upsert sensor
      if (options.sensor?.sn) {
        await upsertSensor(pool, {
          serialNumber: options.sensor.sn,
          activatedAt: new Date(options.sensor.a * 1000).toISOString().slice(0, 19).replace('T', ' '),
          warmupMinutes: options.sensor.w ?? 60,
          patientType: options.sensor.pt ?? null,
        });
      }

      // Upsert targets
      await upsertTargets(pool, {
        patientId: options.patientId,
        targetLow: options.targetLow,
        targetHigh: options.targetHigh,
      });
    }

    // Map readings
    const readings: ReadingRow[] = [
      ...history.map((r: any) => toRow(r, options?.patientId ?? '', 'history')),
      ...logbook.map((r: any) => toRow(r, options?.patientId ?? '', 'logbook')),
    ];

    const inserted = await insertReadings(pool, readings);
    console.log(
      `[glucotrack] ${new Date().toISOString()} — fetched ${readings.length}, inserted ${inserted} new`
    );
  } catch (err) {
    console.error('[glucotrack] Poll error:', err);

    // Re-login on auth-related errors
    if (err instanceof Error && (err.message.includes('auth') || err.message.includes('401'))) {
      try {
        await client.login();
        console.log('[glucotrack] Re-authenticated');
      } catch (loginErr) {
        console.error('[glucotrack] Re-login failed:', loginErr);
      }
    }
  }
}

function toRow(reading: any, patientId: string, source: 'history' | 'logbook'): ReadingRow {
  return {
    patientId,
    factoryTimestamp: formatTimestamp(reading._raw.FactoryTimestamp),
    timestamp: formatTimestamp(reading._raw.Timestamp),
    value: reading.value,
    trendArrow: reading._raw.TrendArrow ?? null,
    trendMessage: reading._raw.TrendMessage ?? null,
    measurementColor: reading.measurementColor ?? null,
    isHigh: reading.isHigh,
    isLow: reading.isLow,
    type: reading._raw.type ?? 0,
    source,
    rawJson: JSON.stringify(reading._raw),
  };
}

function formatTimestamp(libre: string): string {
  // LibreLink format: "6/27/2026 6:36:07 PM" → "2026-06-27 18:36:07"
  // Parse manually to avoid timezone-dependent behavior
  const [datePart, timePart, ampm] = libre.split(' ');
  const [month, day, year] = datePart!.split('/');
  let [hours, minutes, seconds] = timePart!.split(':').map(Number);

  if (ampm?.toUpperCase() === 'PM' && hours !== 12) hours! += 12;
  if (ampm?.toUpperCase() === 'AM' && hours === 12) hours = 0;

  return `${year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')} ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// Initial poll on startup
await poll();

// Schedule subsequent polls
setInterval(poll, config.pollIntervalMs);
console.log(`[glucotrack] Polling every ${config.pollIntervalMs / 60_000} min`);

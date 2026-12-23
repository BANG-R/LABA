import { Pool, types, type PoolClient } from "pg";

export type Row = Record<string, unknown>;
export type Parameter = string | number | bigint | null;
export interface DatabaseSession {
  all(sql: string, values?: Parameter[]): Promise<Row[]>;
  get(sql: string, values?: Parameter[]): Promise<Row | undefined>;
  run(sql: string, values?: Parameter[]): Promise<void>;
}

// PostgreSQL bigint values must remain exact when used by the existing rupiah calculations.
types.setTypeParser(20, (value: string) => {
  const number = Number(value);
  if (!Number.isSafeInteger(number))
    throw new Error("Nilai database melebihi batas aman");
  return number;
});

const shared = globalThis as unknown as {
  labaPostgres?: Pool;
  labaLocalQueue?: Promise<unknown>;
};

export function configurationError(code: string) {
  return Object.assign(new Error("Konfigurasi database belum siap"), { code });
}

export function postgresPool() {
  if (shared.labaPostgres) return shared.labaPostgres;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw configurationError("DB_CONFIG_MISSING");
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw configurationError("DB_CONFIG_INVALID");
  }
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.password ||
    /PASSWORD_DATABASE|YOUR.PASSWORD/i.test(url.password)
  ) {
    throw configurationError("DB_CONFIG_INVALID");
  }
  // Keep TLS certificate verification enabled. An optional Supabase root CA can be provided.
  // Remove URL ssl options so they cannot override this explicit TLS configuration.
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"])
    url.searchParams.delete(key);
  shared.labaPostgres = new Pool({
    connectionString: url.toString(),
    max: 2,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 15000,
    allowExitOnIdle: true,
    ssl: {
      rejectUnauthorized: true,
      ...(process.env.DATABASE_SSL_CA
        ? { ca: process.env.DATABASE_SSL_CA.replace(/\\n/g, "\n") }
        : {}),
    },
  });
  // Do not log connection strings or driver error messages, which may include credentials.
  shared.labaPostgres.on("error", () =>
    console.error("LABA: koneksi database idle terputus"),
  );
  return shared.labaPostgres;
}

const tables = "products|sales|sale_items|stock_movements|expenses|settings";
function postgresSql(query: string) {
  let index = 0;
  // Only the fixed, parameterized service queries pass through this adapter.
  return query
    .replace(/\?/g, () => "$" + ++index)
    .replace(
      new RegExp("\\b(FROM|JOIN|INTO|UPDATE)\\s+(" + tables + ")\\b", "gi"),
      "$1 laba.$2",
    );
}
function postgresSession(client: PoolClient): DatabaseSession {
  const all = async (sql: string, values: Parameter[] = []) =>
    (await client.query(postgresSql(sql), values)).rows as Row[];
  return {
    all,
    get: async (sql, values) => (await all(sql, values))[0],
    run: async (sql, values) => {
      await all(sql, values);
    },
  };
}

async function localSession<T>(
  work: (db: DatabaseSession) => Promise<T>,
  write: boolean,
) {
  const previous = shared.labaLocalQueue ?? Promise.resolve();
  let release!: () => void;
  shared.labaLocalQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    const { database } = await import("./sqlite.ts");
    const native = database();
    const session: DatabaseSession = {
      all: async (sql, values = []) => native.prepare(sql).all(...values),
      get: async (sql, values = []) => native.prepare(sql).get(...values),
      run: async (sql, values = []) => {
        native.prepare(sql).run(...values);
      },
    };
    if (write) native.exec("BEGIN IMMEDIATE");
    try {
      const result = await work(session);
      if (write) native.exec("COMMIT");
      return result;
    } catch (error) {
      if (write) native.exec("ROLLBACK");
      throw error;
    }
  } finally {
    release();
  }
}

async function withDatabase<T>(
  work: (db: DatabaseSession) => Promise<T>,
  write: boolean,
): Promise<T> {
  if (!process.env.DATABASE_URL) {
    // Never silently fall back to an ephemeral SQLite file in a serverless deployment.
    if (process.env.VERCEL) throw configurationError("DB_CONFIG_MISSING");
    return localSession(work, write);
  }
  const client = await postgresPool().connect();
  try {
    await client.query(
      write ? "BEGIN" : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY",
    );
    // Current application serves one business. Serialize mutations across function instances
    // to preserve stock, request idempotency, and refund invariants from BEGIN IMMEDIATE.
    if (write) await client.query("SELECT pg_advisory_xact_lock(1279345217)");
    const result = await work(postgresSession(client));
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
export const readDatabase = <T>(work: (db: DatabaseSession) => Promise<T>) =>
  withDatabase(work, false);
export const writeDatabase = <T>(work: (db: DatabaseSession) => Promise<T>) =>
  withDatabase(work, true);
export async function closePostgres() {
  const pool = shared.labaPostgres;
  shared.labaPostgres = undefined;
  if (pool) await pool.end();
}

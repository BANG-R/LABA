import type { Pool, PoolClient } from "pg";

export type Row = Record<string, unknown>;
export type Parameter = string | number | bigint | null;
export interface DatabaseSession {
  all(sql: string, values?: Parameter[]): Promise<Row[]>;
  get(sql: string, values?: Parameter[]): Promise<Row | undefined>;
  run(sql: string, values?: Parameter[]): Promise<void>;
}

const shared = globalThis as unknown as {
  labaPostgres?: Pool;
  labaLocalQueue?: Promise<unknown>;
};

export function configurationError(code: string) {
  return Object.assign(new Error("Konfigurasi database belum siap"), { code });
}

export async function postgresPool(): Promise<Pool> {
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
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
    url.searchParams.delete(key);
  }

  // Lazy-load pg only when DATABASE_URL is configured so local SQLite tests need no pg runtime.
  const pgModule = await import("pg");
  pgModule.types.setTypeParser(20, (value: string) => {
    const number = Number(value);
    if (!Number.isSafeInteger(number)) {
      throw new Error("Nilai database melebihi batas aman");
    }
    return number;
  });

  shared.labaPostgres = new pgModule.Pool({
    connectionString: url.toString(),
    max: 3,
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
  shared.labaPostgres.on("error", () =>
    console.error("LABA: koneksi database idle terputus"),
  );
  return shared.labaPostgres;
}

const tables = [
  "platform_config",
  "businesses",
  "outlets",
  "users",
  "sessions",
  "products",
  "sales",
  "sale_items",
  "stock_movements",
  "expenses",
  "purchase_invoices",
  "purchase_items",
  "subscription_requests",
  "support_tickets",
  "audit_logs",
  "settings",
].join("|");

function postgresSql(query: string) {
  let index = 0;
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
    if (process.env.VERCEL) throw configurationError("DB_CONFIG_MISSING");
    return localSession(work, write);
  }
  const pool = await postgresPool();
  const client = await pool.connect();
  try {
    await client.query(
      write ? "BEGIN" : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY",
    );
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

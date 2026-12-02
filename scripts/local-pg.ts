import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import fs from "node:fs";
import path from "node:path";

async function main() {
  const dataDir = path.resolve(process.cwd(), "prisma", "pgdata");
  fs.mkdirSync(dataDir, { recursive: true });

  console.log(`Starting local PostgreSQL (PGlite) backed by ${dataDir}...`);
  const db = new PGlite(dataDir);
  await db.waitReady;

  const port = Number(process.env.PGPORT || 5432);
  const host = process.env.PGHOST || "127.0.0.1";

  const server = new PGLiteSocketServer({
    db,
    host,
    port,
    maxConnections: 25,
    idleTimeout: 0,
  });

  await server.start();
  console.log(`PostgreSQL wire server listening at postgresql://postgres:postgres@${host}:${port}/postgres?sslmode=disable`);

  const shutdown = async () => {
    console.log("Shutting down local PostgreSQL server...");
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Failed to start local PostgreSQL server:", err);
  process.exit(1);
});

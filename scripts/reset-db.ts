import { Pool } from "pg";
import { configs } from "../src/app/configs";

const pool = new Pool({
  connectionString: configs.databaseUrl,
});

async function resetDB() {
  console.log("⏳ Resetting database public schema (dropping old tables & types)...");
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  console.log("✅ Database public schema reset successfully! Ready for fresh migration.");
  await pool.end();
}

resetDB().catch((err) => {
  console.error("❌ Failed to reset database:", err);
  process.exit(1);
});

import { MongoClient } from "mongodb";
import { mongoConnectionString } from "../src/db.ts";

const timeout = process.argv.includes("--wait") ? 30_000 : 3000;
const client = new MongoClient(mongoConnectionString(), { serverSelectionTimeoutMS: timeout });
const checks = client.db().collection<{ _id: string; at: Date }>("setup_checks");
const id = crypto.randomUUID();

try {
  await client.connect();
  await client.db().command({ ping: 1 });
  await checks.insertOne({ _id: id, at: new Date() });
  if (!(await checks.findOne({ _id: id }))) {
    throw new Error("The database check could not read back its temporary record.");
  }
  await checks.deleteOne({ _id: id });
  console.log(`MongoDB ready: ${client.db().databaseName} (ping, write, read, delete passed).`);
} catch (error) {
  console.error("MongoDB check failed. Start Podman and run `bun run db:up`.");
  console.error(error instanceof Error ? error.message : "Unknown database error.");
  process.exitCode = 1;
} finally {
  await client.close();
}

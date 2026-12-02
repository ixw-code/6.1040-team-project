import { afterAll, beforeAll } from "bun:test";
import { MongoClient, type Db } from "mongodb";
import { mongoConnectionString } from "../../src/db.ts";

export function useMongoTestDb(name: string): () => Db {
  let client: MongoClient | undefined;
  let db: Db | undefined;

  beforeAll(async () => {
    client = new MongoClient(mongoConnectionString(), { serverSelectionTimeoutMS: 3000 });
    try {
      await client.connect();
    } catch (error) {
      throw new Error("MongoDB test connection failed. Check your connection string and run `bun run db:up`.", {
        cause: error,
      });
    }
    // Each suite gets a disposable database so test writes and cleanup stay isolated.
    db = client.db(`${name}_test_${crypto.randomUUID()}`);
  });

  afterAll(async () => {
    try {
      await db?.dropDatabase();
    } finally {
      await client?.close();
    }
  });

  return () => {
    if (!db) throw new Error("The test database was not initialized.");
    return db;
  };
}

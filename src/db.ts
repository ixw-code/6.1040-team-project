import { MongoClient, type Db } from "mongodb";

let db: Db | undefined;

export function mongoConnectionString(): string {
  const url = process.env.MONGODB_URI?.trim() || process.env.MONGODB_URL?.trim();
  if (!url) throw new Error("Set MONGODB_URI or MONGODB_URL to connect to MongoDB.");
  return url;
}

export function getDb(): Db {
  return db ??= new MongoClient(mongoConnectionString(), { serverSelectionTimeoutMS: 3000 }).db();
}

import dns from "dns";
import { MongoClient, type Db } from "mongodb";

const DEFAULT_DB_NAME = "nk_wedding_hall";

declare global {
  // Preserve MongoClient across hot reloads in Next.js development mode
  // eslint-disable-next-line no-var
  var _nkHallMongoClientPromise: Promise<MongoClient> | undefined;
}

function getMongoUri(): string {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "Missing MONGO_URI environment variable. Add MONGO_URI to .env.local."
    );
  }
  return uri;
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!global._nkHallMongoClientPromise) {
    const uri = getMongoUri();
    if (uri.startsWith("mongodb+srv://")) {
      try {
        dns.setServers(["8.8.8.8", "1.1.1.1"]);
      } catch {
        // Fallback to default system DNS if setServers is unsupported
      }
    }
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    });
    global._nkHallMongoClientPromise = client.connect();
  }
  return global._nkHallMongoClientPromise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(DEFAULT_DB_NAME);
}

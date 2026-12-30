import dns from "dns";
import fs from "fs";
import path from "path";
import { MongoClient, type Db } from "mongodb";

const DEFAULT_DB_NAME = "nk_wedding_hall";

declare global {
  // Preserve MongoClient across hot reloads in Next.js development mode
  // eslint-disable-next-line no-var
  var _nkHallMongoClientPromiseV2: Promise<MongoClient> | undefined;
}

function readEnvLocalMongoUri(): string | null {
  try {
    const envPath = path.join(process.cwd(), ".env.local");
    if (!fs.existsSync(envPath)) return null;
    const raw = fs.readFileSync(envPath, "utf-8");
    const match = raw.match(/^\s*MONGO_URI\s*=\s*(.+)\s*$/m);
    return match ? match[1].trim().replace(/^["']|["']$/g, "") : null;
  } catch {
    return null;
  }
}

function getMongoUri(): string {
  // In dev mode, prefer fresh .env.local URI if process.env still holds an older SRV string
  const envUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (process.env.NODE_ENV !== "production") {
    const freshLocal = readEnvLocalMongoUri();
    if (freshLocal) return freshLocal;
  }
  if (!envUri) {
    throw new Error(
      "Missing MONGO_URI environment variable. Add MONGO_URI to .env.local."
    );
  }
  return envUri;
}

async function resolveSrvUriIfNeeded(uri: string): Promise<string> {
  if (!uri.startsWith("mongodb+srv://")) return uri;
  try {
    const parsed = new URL(uri);
    const resolver = new dns.promises.Resolver();
    resolver.setServers(["8.8.8.8", "1.1.1.1"]);

    const [srvRecords, txtRecords] = await Promise.all([
      resolver.resolveSrv(`_mongodb._tcp.${parsed.hostname}`),
      resolver.resolveTxt(parsed.hostname).catch(() => [] as string[][]),
    ]);

    if (!srvRecords.length) return uri;

    const hosts = srvRecords.map((r) => `${r.name}:${r.port}`).join(",");
    const params = new URLSearchParams(parsed.searchParams);
    params.set("tls", "true");
    for (const chunk of txtRecords) {
      const txtParams = new URLSearchParams(chunk.join(""));
      txtParams.forEach((v, k) => {
        if (!params.has(k)) params.set(k, v);
      });
    }

    const auth = parsed.username
      ? `${encodeURIComponent(decodeURIComponent(parsed.username))}:${encodeURIComponent(decodeURIComponent(parsed.password))}@`
      : "";
    const pathname =
      parsed.pathname && parsed.pathname !== "/"
        ? parsed.pathname
        : `/${DEFAULT_DB_NAME}`;
    return `mongodb://${auth}${hosts}${pathname}?${params.toString()}`;
  } catch {
    return uri;
  }
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!global._nkHallMongoClientPromiseV2) {
    global._nkHallMongoClientPromiseV2 = (async () => {
      const rawUri = getMongoUri();
      const resolvedUri = await resolveSrvUriIfNeeded(rawUri);
      const client = new MongoClient(resolvedUri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
      });
      return client.connect();
    })().catch((err) => {
      global._nkHallMongoClientPromiseV2 = undefined;
      throw err;
    });
  }
  return global._nkHallMongoClientPromiseV2;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(DEFAULT_DB_NAME);
}

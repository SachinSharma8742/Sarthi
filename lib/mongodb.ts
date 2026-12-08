import { MongoClient, type Db } from "mongodb"

const options = {
  tls: true,
  tlsAllowInvalidCertificates: false,
  tlsAllowInvalidHostnames: false,
  serverSelectionTimeoutMS: 5000,
  connectTimeoutMS: 10000,
  maxPoolSize: 10,
  minPoolSize: 0,
}

const globalWithMongo = global as typeof globalThis & {
  _mongoClientPromise?: Promise<MongoClient>
}

function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error('Invalid/Missing environment variable: "MONGODB_URI"')
  }

  if (!globalWithMongo._mongoClientPromise) {
    const client = new MongoClient(uri, options)
    globalWithMongo._mongoClientPromise = client.connect()
  }

  return globalWithMongo._mongoClientPromise
}

export default getClientPromise

export async function getDatabase(): Promise<Db> {
  try {
    console.log("[v0] Connecting to MongoDB tourist_tracker database...")
    const client = await getClientPromise()
    const db = client.db("tourist_tracker")
    console.log("[v0] MongoDB connection successful to tourist_tracker database")
    return db
  } catch (error) {
    console.error("[v0] MongoDB connection failed:", error)
    if (error instanceof Error) {
      console.error("[v0] Error details:", {
        message: error.message,
        name: error.name,
      })
    }
    throw error
  }
}

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  try {
    console.log("[v0] Connecting to MongoDB tourist_tracker database...")
    const client = await getClientPromise()
    const db = client.db("tourist_tracker")
    console.log("[v0] MongoDB connection successful to tourist_tracker database")
    return { client, db }
  } catch (error) {
    console.error("[v0] MongoDB connection failed:", error)
    if (error instanceof Error) {
      console.error("[v0] Error details:", {
        message: error.message,
        name: error.name,
      })
    }
    throw error
  }
}

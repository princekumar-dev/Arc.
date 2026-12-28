import mongoose from 'mongoose'

export async function connectDB() {
  const uri = process.env.MONGODB_URI
  const dbName = process.env.DB_NAME || 'arc'

  if (!uri) {
    throw new Error('MONGODB_URI is missing in backend/.env')
  }

  mongoose.set('strictQuery', true)
  const conn = await mongoose.connect(uri, {
    dbName,
    serverSelectionTimeoutMS: 10000,
  })

  console.log(`[db] Connected to MongoDB Atlas -> database "${conn.connection.name}"`)
  return conn
}

export async function disconnectDB() {
  await mongoose.disconnect()
}

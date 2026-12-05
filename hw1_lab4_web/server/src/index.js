import 'dotenv/config'
import mongoose from 'mongoose'
import app from './app.js'

const port = Number(process.env.PORT ?? 3001)
const mongoUri = process.env.MONGODB_URI?.trim()

if (!mongoUri) {
  console.error('Startup error: MONGODB_URI is required. Copy .env.example to server/.env and set the MongoDB URI.')
  process.exitCode = 1
} else {
  try {
    await mongoose.connect(mongoUri)
    app.listen(port, () => {
      console.log(`HW1 API listening on http://localhost:${port}`)
    })
  } catch (error) {
    console.error(`Startup error: MongoDB connection failed (${error.name ?? 'Error'}). Check MongoDB availability and server/.env.`)
    process.exitCode = 1
  }
}

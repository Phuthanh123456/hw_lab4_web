import 'dotenv/config'
import mongoose from 'mongoose'
import { Profile } from './models/Profile.js'

const demoProfiles = [
  {
    _id: new mongoose.Types.ObjectId('64b000000000000000000001'),
    name: 'Linh',
    age: 27,
    bio: 'Thường chọn quán cà phê theo playlist đang bật, rồi ở lại đến khi nhân viên xếp ghế.',
    imageUrl: '',
    order: 1,
  },
  {
    _id: new mongoose.Types.ObjectId('64b000000000000000000002'),
    name: 'Quân',
    age: 29,
    bio: 'Có một bảng tính xếp hạng bánh mì trong thành phố. Đang tìm thêm tiêu chí chấm điểm.',
    imageUrl: '',
    order: 2,
  },
  {
    _id: new mongoose.Types.ObjectId('64b000000000000000000003'),
    name: 'Vy',
    age: 26,
    bio: 'Cuối tuần thích đi xem triển lãm nhỏ và kể lại câu chuyện phía sau bức tranh.',
    imageUrl: '',
    order: 3,
  },
  {
    _id: new mongoose.Types.ObjectId('64b000000000000000000004'),
    name: 'Minh',
    age: 30,
    bio: 'Nấu mì lúc nửa đêm khá ổn, nhưng vẫn đang học cách luộc trứng lòng đào.',
    imageUrl: '',
    order: 4,
  },
]

async function seed() {
  const mongoUri = process.env.MONGODB_URI?.trim()
  if (!mongoUri) {
    console.error('Seed error: MONGODB_URI is required. Copy .env.example to server/.env and set the MongoDB URI.')
    process.exitCode = 1
    return
  }

  await mongoose.connect(mongoUri)
  let inserted = 0

  for (const profile of demoProfiles) {
    const { _id, ...fields } = profile
    const result = await Profile.updateOne(
      { _id },
      { $setOnInsert: fields },
      { upsert: true },
    )
    inserted += result.upsertedCount
  }

  console.log(`Seed complete: ${inserted} inserted, ${demoProfiles.length - inserted} already present.`)
}

seed()
  .catch((error) => {
    console.error(`Seed failed (${error.name ?? 'Error'}). Check MongoDB availability and server/.env.`)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect()
  })

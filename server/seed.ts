import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Train from './models/Train';

dotenv.config();

const TRAINS_TO_SEED = [
  {
    trainNo: '22451',
    name: 'Mumbai-Chandigarh SF',
    scheduledArrival: '14:15',
    delayHistory: [180, 210, 240, 270, 300, 330, 360, 390, 420, 180, 200, 220],
    arrivalPoint: { name: 'Chandigarh Junction', lat: 30.7024, lng: 76.8215 },
    busStand: { name: 'ISBT Sector 43 (HRTC)', lat: 30.7172, lng: 76.7434 },
    travelMode: 'taxi',
    nextBus: 'HRTC 21:30',
    taxiOption: '≈30 min, ₹500',
  },
  {
    trainNo: '12926',
    name: 'Paschim Express',
    scheduledArrival: '12:20',
    delayHistory: [30, 60, 90, 120, 150, 180, 210, 240, 30, 45, 60],
    arrivalPoint: { name: 'Chandigarh Junction', lat: 30.7024, lng: 76.8215 },
    busStand: { name: 'ISBT Sector 43 (HRTC)', lat: 30.7172, lng: 76.7434 },
    travelMode: 'taxi',
    nextBus: 'HRTC 21:30',
    taxiOption: '≈30 min, ₹500',
  },
];

async function seed() {
  try {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI not found in .env');

    await mongoose.connect(uri);
    console.log('Connected to Atlas for seeding...');

    // Clear existing data so we don't get duplicates
    await Train.deleteMany({});
    
    // Insert our trains
    await Train.insertMany(TRAINS_TO_SEED);
    
    console.log('Database seeded successfully! 🌱');
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exit(1);
  }
}

seed();
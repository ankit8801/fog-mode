import mongoose, { Schema, Document } from 'mongoose';

// Point sub-document for geography
export interface IPoint {
  name: string;
  lat: number;
  lng: number;
}

// Extended train with transfer geography
export interface ITrain extends Document {
  trainNo: string;
  name: string;
  scheduledArrival: string;
  delayHistory: number[];
  arrivalPoint: IPoint;
  busStand: IPoint;
  travelMode: 'walk' | 'auto' | 'taxi';
  nextBus: string;
  taxiOption: string;
}

const PointSchema: Schema = new Schema(
  {
    name: { type: String, required: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { _id: false },
);

const TrainSchema: Schema = new Schema({
  trainNo: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  scheduledArrival: { type: String, required: true },
  delayHistory: { type: [Number], default: [] },
  arrivalPoint: { type: PointSchema, required: true },
  busStand: { type: PointSchema, required: true },
  travelMode: { type: String, enum: ['walk', 'auto', 'taxi'], required: true },
  nextBus: { type: String, required: true },
  taxiOption: { type: String, required: true },
});

export default mongoose.model<ITrain>('Train', TrainSchema);
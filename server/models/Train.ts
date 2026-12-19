import mongoose, { Schema, Document } from 'mongoose';

// This matches our AGENTS.md interface
export interface ITrain extends Document {
  trainNo: string;
  name: string;
  scheduledArrival: string;
  delayHistory: number[];
}

const TrainSchema: Schema = new Schema({
  trainNo: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  scheduledArrival: { type: String, required: true },
  delayHistory: { type: [Number], default: [] }
});

export default mongoose.model<ITrain>('Train', TrainSchema);
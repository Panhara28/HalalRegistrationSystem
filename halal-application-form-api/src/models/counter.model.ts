import { Document, model, Schema } from "mongoose";

export interface ICounter {
  _id: string;
  seq: number;
}

export type CounterDocument = Document & ICounter;

const schema = new Schema<CounterDocument>({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export default model<CounterDocument>("counters", schema, "counters");

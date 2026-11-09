import CounterModel from "../models/counter.model";

// Counter-sequence pattern (template: business-registration-old-api's
// utils/utils.ts getValueForNextSequence/pad).
export async function getValueForNextSequence(name: string): Promise<number> {
  const counter = await CounterModel.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );
  return counter.seq;
}

export function pad(num: number, size: number): string {
  let s = String(num);
  while (s.length < size) s = "0" + s;
  return s;
}

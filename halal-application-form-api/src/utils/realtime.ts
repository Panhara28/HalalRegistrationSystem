import { EventEmitter } from "events";

// In-process pub/sub for pushing a user's own notifications to them live
// (SSE), instead of making the admin app poll. One Node process only — fine
// for this deployment (no horizontal scaling / separate worker processes);
// if that ever changes, this would need to move to Redis pub/sub or similar
// so every process sees every publish.
const emitter = new EventEmitter();
emitter.setMaxListeners(0);

const channel = (userId: string) => `user:${userId}`;

export function publishToUser(userId: string, payload: unknown) {
  emitter.emit(channel(userId), payload);
}

// Returns an unsubscribe function.
export function subscribeToUser(userId: string, handler: (payload: unknown) => void): () => void {
  const event = channel(userId);
  emitter.on(event, handler);
  return () => emitter.off(event, handler);
}

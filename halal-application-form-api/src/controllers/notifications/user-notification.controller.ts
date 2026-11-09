import { Request, Response } from "express";
import mongoose from "mongoose";
import UserNotificationModel, { UserNotificationType } from "../../models/user-notification.model";
import CommonUtil from "../../utils/common";
import { publishToUser, subscribeToUser } from "../../utils/realtime";

// Notifies an internal user. Never throws — a failed notification mustn't
// fail the action that triggered it. Also pushes it live to that user's
// open SSE connection(s) (see `stream` below) so the admin app doesn't have
// to wait for its next poll.
export async function notifyUser(
  userId: mongoose.Types.ObjectId | string,
  requestId: mongoose.Types.ObjectId | string,
  type: UserNotificationType,
  data: Record<string, unknown> = {},
) {
  try {
    const notification = await UserNotificationModel.create({
      user: userId,
      type,
      request: requestId,
      data,
    });
    publishToUser(String(userId), notification.toObject());
  } catch (error) {
    console.error("notifyUser failed:", error);
  }
}

// Server-Sent Events: pushes the signed-in user's own notifications to them
// live. EventSource can't send an Authorization header, so the admin app
// uses plain `fetch` + a stream reader instead (same Bearer-token auth as
// every other request) — see components/layout/new-request-alert.tsx.
export const stream = (req: Request, res: Response) => {
  const userId = String(req.loginUser!._id);

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // disable nginx response buffering, if ever fronted by one
  res.flushHeaders();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  send("ready", { at: new Date().toISOString() });

  const unsubscribe = subscribeToUser(userId, (notification) => send("notification", notification));
  // Keeps the connection from being dropped as idle by a proxy/load balancer.
  const keepAlive = setInterval(() => res.write(": ping\n\n"), 25_000);

  req.on("close", () => {
    clearInterval(keepAlive);
    unsubscribe();
    res.end();
  });
};

// Latest notifications for the signed-in internal user, plus the unread count.
export const list = async (req: Request, res: Response) => {
  try {
    const user = req.loginUser!._id;
    const [notifications, unread] = await Promise.all([
      UserNotificationModel.find({ user }).sort({ createdAt: -1 }).limit(20).lean(),
      UserNotificationModel.countDocuments({ user, read_at: null }),
    ]);
    return CommonUtil.success(res, "Success", { notifications, unread });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const markRead = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid notification id");
    await UserNotificationModel.updateOne(
      { _id: id, user: req.loginUser!._id, read_at: null },
      { $set: { read_at: new Date() } },
    );
    return CommonUtil.success(res, "Success");
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const markAllRead = async (req: Request, res: Response) => {
  try {
    await UserNotificationModel.updateMany(
      { user: req.loginUser!._id, read_at: null },
      { $set: { read_at: new Date() } },
    );
    return CommonUtil.success(res, "Success");
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

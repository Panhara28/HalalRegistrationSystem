import NotificationEditor from "@/components/notifications/notification-editor";

export default async function EditNotificationPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  return <NotificationEditor templateKey={key} />;
}

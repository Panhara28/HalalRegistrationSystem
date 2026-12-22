import ActivityDetail from "@/components/activities-log/activity-detail";

export default async function ActivityDetailPage({
  params,
}: {
  params: Promise<{ kind: string; id: string }>;
}) {
  const { kind, id } = await params;
  return <ActivityDetail kind={kind} id={id} />;
}

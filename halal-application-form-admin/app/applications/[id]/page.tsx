import RecordDetail from "@/components/record-review/record-detail";

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RecordDetail kind="applications" id={id} />;
}

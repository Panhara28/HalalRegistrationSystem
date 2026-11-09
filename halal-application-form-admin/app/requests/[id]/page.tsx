import RecordDetail from "@/components/record-review/record-detail";

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecordDetail kind="requests" id={id} />;
}

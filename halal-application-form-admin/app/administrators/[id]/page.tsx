import AdministratorDetail from "@/components/administrators/administrator-detail";

export default async function AdministratorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdministratorDetail id={id} />;
}

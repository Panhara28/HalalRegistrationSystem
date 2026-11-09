import RoleEdit from "@/components/role-permission/role-edit";

export default async function RoleEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RoleEdit id={id} />;
}

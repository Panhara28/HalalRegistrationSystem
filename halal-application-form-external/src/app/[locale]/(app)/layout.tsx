import AppLayout from "@/components/layout/AppLayout";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function AppGroupLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get("moc_access_token")?.value;
  const { locale } = await params;

  if (!token) {
    redirect(`/${locale}/auth/login`);
  }

  return <AppLayout>{children}</AppLayout>;
}

import { setRequestLocale } from "next-intl/server";
import ProfileForm from "@/components/profile/ProfileForm";

type Props = { params: Promise<{ locale: string }> };

export default async function ProfilePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ProfileForm />;
}

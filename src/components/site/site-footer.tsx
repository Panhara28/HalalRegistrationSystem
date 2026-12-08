import Link from "next/link";
import { Globe, Mail, MapPin, Phone, Play } from "lucide-react";
import { ImageSlot } from "@/components/site/image-slot";
import { contact, copyright, footerLinks, org } from "@/lib/content";
import { siteImages } from "@/lib/site-images";

export function SiteFooter() {
  return (
    <footer className="mt-6 text-white">
      <div className="relative overflow-hidden bg-brand">
        {siteImages.footerWatermark && (
          <div className="pointer-events-none absolute inset-0 opacity-10" aria-hidden>
            <ImageSlot src={siteImages.footerWatermark} alt="" fit="contain" />
          </div>
        )}
        <div className="container-site relative grid gap-8 py-8 md:grid-cols-[1fr_auto]">
          <div>
            <div className="flex items-center gap-3">
              <div className="size-20 shrink-0 overflow-hidden rounded-full bg-white">
                <ImageSlot src={siteImages.mocLogo} alt="Ministry of Commerce logo" sizes="64px" fit="contain" />
              </div>
              <div className="leading-tight">
                <p className="font-moul text-lg">{org.ministryKm}</p>
                <p className="text-base font-bold tracking-wide">{org.ministryEn}</p>
                <p className="mt-1 font-moul text-lg">{org.departmentKm}</p>
                <p className="text-sm font-semibold tracking-wide">{org.departmentEn}</p>
              </div>
            </div>

            <ul className="mt-5 space-y-3 text-[17px]">
              <li className="flex gap-3">
                <MapPin className="mt-1 size-4 shrink-0" aria-hidden />
                <span className="max-w-[460px] leading-8">{contact.address}</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="size-4 shrink-0" aria-hidden />
                <a href="tel:+855719693363" className="font-semibold hover:underline">
                  {contact.phone}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="size-4 shrink-0" aria-hidden />
                <a href={`mailto:${contact.email}`} className="hover:underline">
                  {contact.email}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Globe className="size-4 shrink-0" aria-hidden />
                <a href={`https://${contact.website}`} target="_blank" rel="noreferrer" className="hover:underline">
                  {contact.website}
                </a>
              </li>
            </ul>
          </div>

          <div className="md:border-l md:border-white/40 md:pr-16 md:pl-8">
            <h3 className="text-2xl font-bold">{footerLinks.title}</h3>
            <ul className="mt-3 space-y-3 text-[17px]">
              {footerLinks.items.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="flex items-center gap-3 hover:underline">
                    <Play className="size-2.5 fill-white" aria-hidden />
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className="bg-brand-deep py-3 text-center text-base">{copyright}</div>
    </footer>
  );
}

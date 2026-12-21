"use client";

import { Globe, Mail, MapPin, Phone, PhoneCall } from "lucide-react";
import { FooterLinks } from "@/components/site/footer-links";
import { ImageSlot } from "@/components/site/image-slot";
import { useContent, useLang } from "@/lib/i18n";
import { siteImages } from "@/lib/site-images";

export function SiteFooter() {
  const { contact, copyright, footerLinks, org } = useContent();
  const { lang } = useLang();
  return (
    <footer className="relative mt-10 text-white">
      {/* Kbach ornament: sits on the footer's top edge, flush with the right side of the page */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/kbach.png"
        alt=""
        aria-hidden
        className="pointer-events-none absolute right-0 bottom-full z-10 w-[150px] md:w-[220px]"
      />
      <div
        className="relative overflow-hidden bg-brand bg-cover bg-bottom bg-no-repeat"
        style={siteImages.footerWatermark ? { backgroundImage: `url(${siteImages.footerWatermark})` } : undefined}
      >
        <div className="container-wide relative grid gap-8 py-8 md:grid-cols-[1fr_auto]">
          <div>
            <div className="flex items-center gap-3">
              <div className="size-20 shrink-0 overflow-hidden rounded-full bg-white md:size-24">
                <ImageSlot src={siteImages.mocLogo} alt="Ministry of Commerce logo" sizes="96px" fit="contain" />
              </div>
              <div className="leading-tight">
                <p className={`${lang === "km" ? "font-moul" : "font-sans font-bold"} text-2xl md:text-[28px]`}>{org.ministryKm}</p>
                <p className="mt-1.5 font-sans text-xl font-bold md:text-2xl">{org.departmentKm}</p>
              </div>
            </div>

            <ul className="mt-5 grid gap-x-10 gap-y-3 text-[18px] md:text-[22px] lg:grid-cols-[auto_auto] lg:justify-start">
              <li className="flex gap-3 lg:col-span-2">
                <MapPin className="mt-1 size-4 shrink-0" aria-hidden />
                <span className="leading-8">{contact.address}</span>
              </li>
              <li className="flex items-center gap-3">
                <PhoneCall className="size-4 shrink-0" aria-hidden />
                <a href="tel:1266" className="hover:underline">
                  {footerLinks.hotline}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="size-4 shrink-0" aria-hidden />
                <a href="tel:+855719693363" className="font-semibold hover:underline">
                  {contact.phone}
                </a>
                {contact.phoneNote && <span>{contact.phoneNote}</span>}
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
            <h3 className="text-4xl font-bold">{footerLinks.title}</h3>
            <FooterLinks />
          </div>
        </div>
      </div>
      <div className="bg-brand-deep py-3 text-center text-xl">{copyright}</div>
    </footer>
  );
}

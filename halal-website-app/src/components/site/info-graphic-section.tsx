import Image from "next/image";

/**
 * Benefits, application process and notices, supplied by the Halal team as one finished
 * graphic. The separate Benefits / Process / Notices components are kept in case the
 * sections are ever rebuilt as live text again.
 */
export function InfoGraphicSection() {
  return (
    // No side padding: the graphic has its own white margins, which line it up with the panels.
    <section className="w-full py-4 md:py-6">
      <Image
        src="/images/benefits-process-notices-v2.jpg"
        alt="អត្ថប្រយោជន៍នៃការប្រើប្រាស់ស្លាកសញ្ញាហាឡាលកម្ពុជា ដំណើរការនៃការដាក់ពាក្យស្នើសុំស្លាកសញ្ញាហាឡាលកម្ពុជា និងសេចក្តីជូនដំណឹង"
        width={4135}
        height={2284}
        // The original file: resizing and recompressing blurs the small text in the graphic.
        unoptimized
        className="h-auto w-full"
      />
    </section>
  );
}

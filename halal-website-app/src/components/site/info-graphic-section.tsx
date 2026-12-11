import Image from "next/image";

/**
 * Benefits, application process and notices, supplied by the Halal team as one finished
 * graphic. The separate Benefits / Process / Notices components are kept in case the
 * sections are ever rebuilt as live text again.
 */
export function InfoGraphicSection() {
  return (
    <section className="container-wide py-8 md:py-10">
      <Image
        src="/images/benefits-process-notices.jpg"
        alt="អត្ថប្រយោជន៍នៃការប្រើប្រាស់ស្លាកសញ្ញាហាឡាលកម្ពុជា ដំណើរការនៃការដាក់ពាក្យស្នើសុំស្លាកសញ្ញាហាឡាលកម្ពុជា និងសេចក្តីជូនដំណឹង"
        width={3781}
        height={2449}
        sizes="100vw"
        className="h-auto w-full"
      />
    </section>
  );
}

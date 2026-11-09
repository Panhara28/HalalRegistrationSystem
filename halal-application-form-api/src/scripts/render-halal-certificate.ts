// Renders the Halal certificate for the CONFIREL sample to a PDF + one PNG per
// page, for comparing against the Ministry's original.
// Usage: npx ts-node src/scripts/render-halal-certificate.ts [outDir]
import fs from "fs";
import path from "path";
import {
  buildHalalCertificatePdf,
  buildHalalCertificatePngs,
} from "../documents/halal-certificate.document";
import { CONFIREL_SAMPLE } from "../documents/halal-certificate.sample";

(async () => {
  const out = process.argv[2] || path.join(process.cwd(), "tmp");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(
    path.join(out, "halal-certificate.pdf"),
    await buildHalalCertificatePdf(CONFIREL_SAMPLE),
  );
  const pngs = await buildHalalCertificatePngs(CONFIREL_SAMPLE, 2);
  pngs.forEach((png, i) =>
    fs.writeFileSync(path.join(out, `halal-certificate-p${i + 1}.png`), png),
  );
  console.log(`Wrote PDF + ${pngs.length} page PNG(s) to ${out}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

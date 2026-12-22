import os from "os";

// Where the QR code on a certificate points: the public certificate page of
// this API, at an address a phone on the same Wi-Fi can reach. Set
// CERTIFICATE_QR_BASE_URL (e.g. http://192.168.1.11:4000) to fix it; otherwise
// it is this machine's LAN IPv4 address and the API's port.
function lanAddress(): string {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list ?? []) {
      if (
        a.family === "IPv4" &&
        !a.internal &&
        /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(a.address)
      ) {
        return a.address;
      }
    }
  }
  return "localhost";
}

export function certificateQrBaseUrl(): string {
  const fixed = process.env.CERTIFICATE_QR_BASE_URL?.trim();
  if (fixed) return fixed.replace(/\/+$/, "");
  return `http://${lanAddress()}:${process.env.PORT || 4000}`;
}

export const certificateQrUrl = (requestId: unknown) =>
  `${certificateQrBaseUrl()}/v1/public/certificates/${String(requestId)}`;

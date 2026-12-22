import fs from "fs";
import path from "path";
import QRCode from "qrcode";
import { Canvas, loadImage } from "skia-canvas";
import { Column, Font, Row, Span, Table, TableCell, TableRow, Text, sone } from "sone";
import { CERT_NUMBER_SUFFIX_EN, CERT_NUMBER_SUFFIX_KM } from "../utils/certificate-number";

// The Cambodia Halal Product Technical Standard Certificate — an A4 portrait
// PDF laid out to match the Ministry's issued certificate, on its letterhead
// (assets/certificate, from HALAL_Letterhead-OUTLINE.pdf):
//   page 1   the certificate, on the letterhead with both emblems
//   page 2   the annex: company block + the licensed-products table
//   page 3+  the table continues on the plain frame, header row repeated.
// Signatures and seals are applied to the printed certificate, so their space
// is left blank.
// Rendered with sone (a canvas layout engine) on skia-canvas — the same stack
// as the training certificates in the tms project. Layout is in PDF points
// (skia writes one canvas unit as one point), so the page is exactly A4.

export interface CertificateDate {
  day?: string;
  month?: string;
  year?: string;
}

// Signature / seal image bytes (PNG, JPG or WEBP) of one approver.
export interface StampImages {
  signature?: Buffer;
  seal?: Buffer;
  // The signer's printed name, under their signature and seal.
  nameKh?: string;
  nameEn?: string;
}
// President of HICIRAC (Oknha Expert), right-hand block; Minister of Commerce,
// Chairman of CHSC (Cabinet), left-hand block.
export interface CertificateStamps {
  oknha?: StampImages;
  cabinet?: StampImages;
}

export interface HalalCertificate {
  certNumberKhmer?: string; // លេខៈ ០០១/២៧ ពណ.ន.ហឡ — dotted until numbered
  certNumberEn?: string; // No. 001/27 MOC.D/HA
  company: {
    nameKhmer: string;
    nameEn: string; // page 1 (upper case in the original)
    annexNameEn?: string; // annex company name, if written differently
    productTypeKhmer: string;
    productTypeEn: string;
    headOfficeAddressKhmer: string;
    headOfficeAddressEn: string;
    factoryAddressKhmer: string;
    factoryAddressEn: string;
    factoryNameKhmer?: string;
    factoryNameEn?: string;
    telNo?: string;
    factoryTelNo?: string;
    email?: string;
    contactNo?: string;
    registerNo?: string; // e.g. "003/2019"
  };
  registerNo?: string; // លេខចុះបញ្ជី / Register No
  expiringDate?: CertificateDate;
  issuingDate?: CertificateDate;
  annexCertNo?: string;
  // Annex 2: an "Amendment of products list" page for a section F amendment —
  // just the annex (no certificate page), listing the products it added, under
  // the same certificate number as Annex 1.
  amendment?: boolean;
  // Which annex it is (2 for the first amendment, 3 for the next, ...).
  annexNo?: number;
  // The approvers' signature and seal images, drawn once they have approved.
  stamps?: CertificateStamps;
  // Printed as a QR code at the foot of the certificate page; scanning it
  // opens this certificate.
  qrUrl?: string;
  products: Array<{
    no: number;
    brand?: string;
    nameKhmer: string;
    nameEn: string;
    registerNo: string;
  }>;
}

// ── Page geometry (measured from the issued certificate) ──
const PAGE_WIDTH = 595; // whole points so pages never spill onto a blank one
const PAGE_HEIGHT = 842;
const MARGIN_TOP = 52;
const MARGIN_SIDE = 51;
const MARGIN_BOTTOM = 62;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_SIDE * 2;
const CONTENT_HEIGHT = PAGE_HEIGHT - MARGIN_TOP - MARGIN_BOTTOM;

const BLACK = "#000000";

const MUOL = "Khmer OS Muol Light";
const SIEMREAP = "Khmer OS Siemreap";
const TIMES = "Times New Roman";

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const LETTERHEAD_DIR = path.join(process.cwd(), "assets", "certificate");
// Times New Roman isn't redistributable, so it's taken from the system (or
// assets/fonts if someone drops it there). Otherwise Tinos — bundled, OFL,
// metric-compatible with Times New Roman so widths and line breaks match
// (the Docker image has no system fonts at all).
const TIMES_CANDIDATES = [
  [path.join(FONT_DIR, "TimesNewRoman.ttf"), path.join(FONT_DIR, "TimesNewRoman-Bold.ttf")],
  [
    "/System/Library/Fonts/Supplemental/Times New Roman.ttf",
    "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf",
  ],
  [
    "/usr/share/fonts/truetype/msttcorefonts/Times_New_Roman.ttf",
    "/usr/share/fonts/truetype/msttcorefonts/Times_New_Roman_Bold.ttf",
  ],
  [path.join(FONT_DIR, "Tinos-Regular.ttf"), path.join(FONT_DIR, "Tinos-Bold.ttf")],
];

let fontsReady: Promise<void> | null = null;
function loadFonts() {
  fontsReady ??= (async () => {
    await Font.load(MUOL, path.join(FONT_DIR, "KhmerOS_muollight.ttf"));
    await Font.load(SIEMREAP, path.join(FONT_DIR, "KhmerOS_siemreap.ttf"));
    const times = TIMES_CANDIDATES.find(([regular]) => fs.existsSync(regular));
    if (times)
      await Font.load(
        TIMES,
        times.filter((f) => fs.existsSync(f)),
      );
  })();
  return fontsReady;
}

// ── Text helpers ─────────────────────────────────────────────────────────────
const kh = (text: string, size: number, color = BLACK) =>
  Text(text).font(SIEMREAP).size(size).color(color).lineHeight(1.55);
const muol = (text: string, size: number, color = BLACK) =>
  Text(text).font(MUOL).size(size).color(color).lineHeight(1.6);
const en = (text: string, size: number, color = BLACK) =>
  Text(text).font(TIMES).size(size).color(color).lineHeight(1.2);

// Khmer runs (including Khmer digits) in the Khmer font, everything else in
// Times, so user-entered values never hit a font that lacks the glyphs.
const KHMER_RUN = /([ក-៿᧠-᧿]+(?:\s+[ក-៿᧠-᧿]+)*)/;
const mixedSpans = (text: string, khFont = SIEMREAP) =>
  text
    .split(KHMER_RUN)
    .filter(Boolean)
    .map((run) => (KHMER_RUN.test(run) ? Span(run).font(khFont) : Span(run).font(TIMES)));
// A whole value rendered with mixedSpans at one size.
const mixed = (text: string, size: number, khFont = SIEMREAP, color = BLACK) =>
  Text(...mixedSpans(text ?? "", khFont))
    .size(size)
    .color(color)
    .lineHeight(1.5);

// A dot leader of roughly `width` points — the source's convention for blank
// fields (register no., dates, certificate no.).
function dots(width: number, size: number) {
  return ".".repeat(Math.max(3, Math.floor(width / (size * 0.25))));
}
// The value when set, otherwise a dot leader.
const orDots = (value: string | undefined, width: number, size: number) =>
  value && value.trim() ? value : dots(width, size);

const ENGLISH_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// ── Dates ────────────────────────────────────────────────────────────────────
const KHMER_MONTHS = [
  "មករា",
  "កុម្ភៈ",
  "មីនា",
  "មេសា",
  "ឧសភា",
  "មិថុនា",
  "កក្កដា",
  "សីហា",
  "កញ្ញា",
  "តុលា",
  "វិច្ឆិកា",
  "ធ្នូ",
];
const khmerDigits = (value: string | number) =>
  String(value).replace(/\d/g, (d) => "០១២៣៤៥៦៧៨៩"[Number(d)]);
const isFullDate = (d: CertificateDate | undefined): d is Required<CertificateDate> =>
  !!d?.day && !!d?.year && Number(d?.month) >= 1 && Number(d?.month) <= 12;
const englishDateText = (d: CertificateDate | undefined) =>
  isFullDate(d) ? `${Number(d.day)} - ${ENGLISH_MONTHS[Number(d.month) - 1]} - ${d.year}` : "";

// Dot leaders are always set in Times: Khmer fonts draw a wider dot.
const leader = (width: number, size: number) => Span(dots(width, size)).font(TIMES);

// "ថ្ងៃទី ២ ខែ កញ្ញា ឆ្នាំ ២០២៦", with a dot leader for whatever isn't set.
const khmerDateSpans = (d: CertificateDate | undefined, size: number, scale = 1) => {
  const full = isFullDate(d);
  return [
    Span("ថ្ងៃទី"),
    full ? Span(` ${khmerDigits(Number(d.day))} `) : leader(38 * scale, size),
    Span("ខែ"),
    full ? Span(` ${KHMER_MONTHS[Number(d.month) - 1]} `) : leader(46 * scale, size),
    Span("ឆ្នាំ"),
    full ? Span(` ${khmerDigits(d.year)}`) : leader(38 * scale, size),
  ];
};

// ── Page 1: the certificate ──────────────────────────────────────────────────
function certificatePage(c: HalalCertificate) {
  const LABEL_W = 107;
  const labelRow = (
    labelKh: string,
    labelEn: string,
    valueKh: string,
    valueEn: string,
    tailKh?: string,
    tailEn?: string,
    gap = 0,
  ) =>
    Column(
      Row(
        kh(labelKh, 10.5).width(LABEL_W),
        mixed(valueKh, 9).flex(1).margin(2, 0, 0, 0),
        tailKh ? kh(tailKh, 9).width(200).margin(2, 0, 0, 0) : null,
      ),
      Row(
        en(labelEn, 9).width(LABEL_W),
        mixed(valueEn, 9).flex(1),
        tailEn ? en(tailEn, 9).width(200) : null,
      ),
    ).gap(gap);

  const signer = (lines: Array<{ text: string; muol?: boolean }>) =>
    Column(
      ...lines.map((l, i) =>
        l.muol
          ? muol(l.text, 8.8).align("center")
          : en(l.text, 10.5)
              .weight("bold")
              .align("center")
              .margin(lines[i - 1]?.muol ? 3 : 0, 0, 0, 0),
      ),
    )
      .flex(1)
      .alignItems("center");

  const small = (...spans: Parameters<typeof Text>) =>
    Text(...spans)
      .font(SIEMREAP)
      .size(7)
      .color(BLACK)
      .lineHeight(1.5);
  const smallEn = (label: string, value: string, width: number) =>
    Text(Span(label), value ? Span(value).size(8) : leader(width, 6.5))
      .font(TIMES)
      .size(6.5)
      .color(BLACK)
      .lineHeight(1.5);

  return Column(
    // The letterhead's emblems and heading sit above this.
    Column().height(116),
    Column(
      Text(
        Span("លេខៈ"),
        c.certNumberKhmer ? Span(` ${c.certNumberKhmer} `).font(TIMES) : leader(62, 10),
        Span(CERT_NUMBER_SUFFIX_KM),
      )
        .font(SIEMREAP)
        .size(10)
        .color(BLACK)
        .lineHeight(1.4),
      en(`No. ${orDots(c.certNumberEn, 62, 9)} ${CERT_NUMBER_SUFFIX_EN}`, 9),
    ).margin(0, 0, 0, 7),
    Column(
      muol("វិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្ដង់ដារផលិតផលហាឡាលកម្ពុជា", 11).align("center"),
      en("THE CERTIFICATE OF CAMBODIA HALAL PRODUCT TECHNICAL STANDARD", 10.6)
        .weight("bold")
        .align("center"),
    ).margin(2, 0, 0, 0),
    Column(kh("សូមបញ្ជាក់ថា៖", 9), en("This is to certify that:", 9)).margin(17, 0, 0, 35),
    Column(
      mixed(c.company.nameKhmer, 11, MUOL).lineHeight(1.6).align("center"),
      mixed(c.company.nameEn, 11.2).lineHeight(1.2).align("center"),
    ).margin(12, 0, 0, 0),
    Column(
      labelRow(
        "ប្រភេទផលិតផល ៖",
        "Type of Products:",
        c.company.productTypeKhmer,
        c.company.productTypeEn,
        "(មានជូនភ្ជាប់នូវបញ្ជីផលិតផល)",
        "(In accordance with the detail-list enclosed herewith.)",
        11,
      ),
      labelRow(
        "អាសយដ្ឋានក្រុមហ៊ុន៖",
        "Head Office Located at:",
        c.company.headOfficeAddressKhmer,
        c.company.headOfficeAddressEn,
      ),
      labelRow(
        "អាសយដ្ឋានកន្លែងផលិត៖",
        "Factory Located at:",
        c.company.factoryAddressKhmer,
        c.company.factoryAddressEn,
      ),
    )
      .gap(9)
      .margin(24, 0, 0, 0),
    Column(
      kh("ពិតជាត្រឹមត្រូវតាមច្បាប់សាសនាឥស្លាមប្រាកដមែន។", 9),
      en("Fully complied with Islamic Laws.", 9).margin(10, 0, 0, 0),
    ).margin(13, 0, 0, 0),
    Column(
      kh(
        "គណៈកម្មាធិការត្រួតពិនិត្យផលិតផលហាឡាលកម្ពុជា អនុញ្ញាតឱ្យប្រើប្រាស់ស្លាកសញ្ញាហាឡាល។",
        9,
      ).align("center"),
      Text(
        Span("Cambodian Halal Steering Committee therefore allows to use "),
        Span("HALAL").weight("bold"),
        Span(" Logo."),
      )
        .font(TIMES)
        .size(9)
        .color(BLACK)
        .align("center"),
    ).margin(6, 0, 0, 0),
    Row(
      signer([
        { text: "ឧ.រដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម និងជាប្រធាន", muol: true },
        { text: "គណៈកម្មាធិការត្រួតពិនិត្យផលិតផលហាឡាលកម្ពុជា", muol: true },
        { text: "F. Minister of Commerce" },
        { text: "Chairman of Cambodian Halal Steering Committee" },
      ]),
      signer([
        { text: "ចាងហ្វាង នៃគណៈដឹកនាំជាន់ខ្ពស់នៃសាសនាឥស្លាមកម្ពុជា", muol: true },
        { text: "និងជា ប្រធានក្រុមឯកទេសផលិតផលហាឡាល", muol: true },
        { text: "President, Highest Council for Islamic" },
        { text: "Religious Affairs Cambodia," },
        { text: "Head of Halal Technical Working Group" },
      ]),
    ).margin(6, 0, 0, 0),
    // The signatures and seals go in the gap above these; pinned to the same
    // place at the foot of the page however long the addresses above run.
    Row(
      // The left half stays empty: register no. and both dates sit in the right column.
      Column().flex(1),
      Column(
        Text(
          Span("លេខចុះបញ្ជី / Register No: ").font(SIEMREAP).size(7),
          c.registerNo ? Span(c.registerNo).font(TIMES).size(8) : leader(85, 7),
        )
          .color(BLACK)
          .lineHeight(1.5),
        small(Span("ថ្ងៃចេញវិញ្ញាបនបត្រ ៖ "), ...khmerDateSpans(c.issuingDate, 7)),
        smallEn("Issuing Date: ", englishDateText(c.issuingDate), 160),
        small(Span("មានសុពលភាពដល់ ៖ "), ...khmerDateSpans(c.expiringDate, 7)),
        smallEn("Expiring Date: ", englishDateText(c.expiringDate), 160),
      )
        .flex(1)
        .gap(3),
    )
      .gap(24)
      .position("absolute")
      .top(659)
      .left(0)
      .width(CONTENT_WIDTH),
  )
    .width(CONTENT_WIDTH)
    .height(CONTENT_HEIGHT);
}

// ── Annex ───────────────────────────────────────────────────────────────────
const BORDER = 0.4;
// Collapsed borders, like Word: each cell draws only its right and bottom
// edge; the table draws the top and left.
const cell = (...children: Parameters<typeof TableCell>) =>
  TableCell(...children)
    .borderWidth(0, BORDER, BORDER, 0)
    .borderColor(BLACK)
    .padding(2, 4, 3, 4);
const table = (rows: Parameters<typeof Table>, withTop = true) =>
  Table(...rows)
    .spacing(0)
    .borderWidth(withTop ? BORDER : 0, 0, 0, BORDER)
    .borderColor(BLACK)
    .width(CONTENT_WIDTH);

// Column widths (pt) of the company block and the products table.
const COL_A = 145;
const COL_B = 142;
const COL_C = 115;
const COL_D = CONTENT_WIDTH - COL_A - COL_B - COL_C;
const COL_NO = 27;
const COL_REG = COL_D;
const COL_NAME = CONTENT_WIDTH - COL_NO - COL_REG;
// The name area is split into Brand | Khmer name | Latin name.
const COL_BRAND = Math.round(COL_NAME * 0.24);
const COL_KHMER = Math.round(COL_NAME * 0.38);
const COL_LATIN = COL_NAME - COL_BRAND - COL_KHMER;

const pair = (
  labelKh: string,
  valueKh: string | undefined,
  labelEn: string,
  valueEn: string | undefined,
) =>
  Column(
    Text(Span(labelKh), Span(valueKh ? ` ${valueKh}` : "").size(10))
      .font(SIEMREAP)
      .size(9)
      .color(BLACK)
      .lineHeight(1.5),
    Text(Span(labelEn), Span(valueEn ? ` ${valueEn}` : "").size(9))
      .font(TIMES)
      .size(8.5)
      .color(BLACK)
      .lineHeight(1.35),
  );

const KHMER_DIGITS = ["០", "១", "២", "៣", "៤", "៥", "៦", "៧", "៨", "៩"];
const khmerNumber = (n: number) =>
  String(n)
    .split("")
    .map((d) => KHMER_DIGITS[Number(d)])
    .join("");

function annexHeader(c: HalalCertificate) {
  const size = 11;
  return Column(
    Column().height(128),
    muol(
      c.amendment
        ? "បញ្ជីកែប្រែផលិតផលដែលទទួលបានការអនុញ្ញាតប្រើប្រាស់ស្លាកសញ្ញាហាឡាលកម្ពុជា"
        : "បញ្ជីផលិតផលដែលទទួលបានការអនុញ្ញាតប្រើប្រាស់ស្លាកសញ្ញាហាឡាលកម្ពុជា",
      11,
    ).align("center"),
    en(
      c.amendment
        ? "AMENDMENT OF PRODUCTS LIST LICENSED TO USE THE CAMBODIA HALAL LOGO"
        : "PRODUCTS LIST LICENSED TO USE  THE CAMBODIA HALAL LOGO",
      11,
    )
      .weight("bold")
      .align("center"),
    Text(
      Span(
        c.amendment
          ? `ឧបសម្ព័ន្ធ ${khmerNumber(c.annexNo ?? 2)} នៃវិញ្ញាបនបត្រលេខ : `
          : "ឧបសម្ព័ន្ធនៃវិញ្ញាបនបត្រលេខ : ",
      ),
      c.annexCertNo ? Span(`${c.annexCertNo} `).font(TIMES) : leader(100, size),
      Span(" ចុះ"),
      ...khmerDateSpans(c.issuingDate, size, 0.8),
    )
      .font(SIEMREAP)
      .size(size)
      .color(BLACK)
      .lineHeight(1.5)
      .align("center")
      .margin(8, 0, 0, 0),
    en(
      `Annex ${c.amendment ? `${c.annexNo ?? 2} ` : ""}of Certificate No : ${orDots(c.annexCertNo, 100, 10.5)} Issued Date${
        isFullDate(c.issuingDate) ? ` ${englishDateText(c.issuingDate)}` : dots(100, 10.5)
      }`,
      10.5,
    )
      .align("center")
      .margin(0, 0, 10, 0),
  ).width(CONTENT_WIDTH);
}

function companyBlock(c: HalalCertificate) {
  const co = c.company;
  const address = (labelKh: string, valueKh: string, valueEn: string) => [
    Text(Span(labelKh), Span(valueKh)).font(SIEMREAP).size(9).color(BLACK).lineHeight(1.5),
    Text(Span("Address: "), Span(valueEn).size(9))
      .font(TIMES)
      .size(8.5)
      .color(BLACK)
      .lineHeight(1.5),
  ];
  return table([
    TableRow(
      cell(pair("ឈ្មោះក្រុមហ៊ុន:  ", co.nameKhmer, "Company name: ", co.annexNameEn ?? co.nameEn))
        .colspan(3)
        .width(COL_A + COL_B + COL_C),
      cell(
        kh("លេខចុះបញ្ជីរបស់ក្រុមហ៊ុន", 7.5).align("center").lineHeight(1.5),
        en("Company’s Register No.", 8).align("center"),
      )
        .rowspan(2)
        .width(COL_D),
    ),
    TableRow(
      cell(...address("អាសយដ្ឋានក្រុមហ៊ុន : ", co.headOfficeAddressKhmer, co.headOfficeAddressEn))
        .colspan(2)
        .width(COL_A + COL_B),
      cell(pair("លេខទូរស័ព្ទក្រុមហ៊ុន", undefined, "Tel No. ", co.telNo)).width(COL_C),
    ),
    TableRow(
      cell(
        pair(
          "ឈ្មោះរោងចក្រ : ",
          co.factoryNameKhmer ?? co.nameKhmer,
          "Factory(Name): ",
          co.factoryNameEn ?? co.annexNameEn ?? co.nameEn,
        ),
      ).width(COL_A),
      cell(...address("អាសយដ្ឋានរោងចក្រ:  ", co.factoryAddressKhmer, co.factoryAddressEn))
        .colspan(2)
        .width(COL_B + COL_C),
      cell(en(co.registerNo ?? "", 10).align("center"))
        .rowspan(3)
        .width(COL_D),
    ),
    TableRow(
      cell(pair("លេខទូរស័ព្ទរោងចក្រ", undefined, "Tel No: ", co.factoryTelNo ?? co.telNo)).width(
        COL_A,
      ),
      cell(pair("អ៊ីម៉ែល", undefined, "E-mail: ", co.email)).width(COL_B),
      cell(pair("លេខទូរស័ព្ទទំនាក់ទំនង", undefined, "Contact No", co.contactNo)).width(COL_C),
    ),
    TableRow(
      cell(
        kh("បរិយាយពីផលិតផល ដែលអនុញ្ញាតឱ្យប្រើប្រាស់ស្លាកសញ្ញាហាឡាលកម្ពុជា", 8.5)
          .align("center")
          .lineHeight(1.4),
        en("Detail list of products which allowed to utilize Cambodia Halal Logo", 8).align(
          "center",
        ),
      )
        .colspan(3)
        .width(COL_A + COL_B + COL_C),
    ),
  ]);
}

// The products table header — repeated at the top of every page it spans.
function productHeaderRow() {
  return TableRow(
    cell(kh("ល.រ", 8).lineHeight(1.5), en("No.", 8)).width(COL_NO),
    cell(kh("ម៉ាក", 8).align("center").lineHeight(1.5), en("Brand", 8).align("center")).width(
      COL_BRAND,
    ),
    cell(
      kh("ឈ្មោះផលិតផល (ខ្មែរ)", 8).align("center").lineHeight(1.5),
      en("Name of Products (Khmer)", 8).align("center"),
    ).width(COL_KHMER),
    cell(
      kh("ឈ្មោះផលិតផល (ឡាតាំង)", 8).align("center").lineHeight(1.5),
      en("Name of Products (Latin)", 8).align("center"),
    ).width(COL_LATIN),
    cell(
      kh("លេខចុះបញ្ជីរបស់", 8).align("center").lineHeight(1.5),
      kh("ផលិតផល", 8).align("center").lineHeight(1.5),
      en("Products Register No.", 8).align("center"),
    ).width(COL_REG),
  );
}

// One product per row: the brand, the Khmer name and the Latin name each have
// their own column so they line up down the table.
function productRow(p: HalalCertificate["products"][number]) {
  const text = (value?: string, width = COL_BRAND) =>
    cell(mixed(value?.trim() ?? "", 10))
      .width(width)
      .paddingBottom(9);
  return TableRow(
    cell(en(String(p.no), 10).align("center")).width(COL_NO),
    text(p.brand, COL_BRAND),
    text(p.nameKhmer, COL_KHMER),
    text(p.nameEn, COL_LATIN),
    cell(en(p.registerNo, 10).align("center")).width(COL_REG),
  );
}

// Measured height (pt) of a node laid out at the content width.
async function heightOf(node: Parameters<typeof Column>[number]) {
  const canvas = await sone(Column(node).width(CONTENT_WIDTH)).canvas();
  return canvas.height;
}

// Annex 2's closing lines: register no. and the issuing / expiring dates.
function amendmentFooter(c: HalalCertificate) {
  const small = (labelKh: string, labelEn: string, value: string) =>
    Text(
      Span(`${labelKh} `).font(SIEMREAP),
      Span(`/ ${labelEn} ${value || dots(80, 8)}`).font(TIMES),
    )
      .size(8)
      .color(BLACK)
      .lineHeight(1.5)
      .margin(6, 0, 0, 0);
  return Row(
    Column(
      small("លេខចុះបញ្ជី", "Register No:", c.registerNo ?? ""),
      small("កាលបរិច្ឆេទផុតកំណត់", "Expiring Date:", englishDateText(c.expiringDate)),
    ).flex(1),
    Column(small("ថ្ងៃចេញវិញ្ញាបនបត្រ", "Issuing Date:", englishDateText(c.issuingDate))).flex(1),
  )
    .gap(24)
    .margin(40, 0, 0, 0)
    .width(CONTENT_WIDTH);
}

// How far down each annex page's products table ends (pt from the top of the
// content area), keyed by the page's content — read when the seals are drawn.
const tableEnds = new WeakMap<object, number>();

// Splits the annex over as many pages as it needs: page 2 opens with the
// title and company block; every page starts the products table with its
// header row; "Total N Items" follows the last row.
async function annexPages(c: HalalCertificate) {
  const total = Column(
    en(`Total ${c.products.length} Item${c.products.length === 1 ? "" : "s"}`, 9).margin(
      12,
      0,
      0,
      0,
    ),
    c.amendment ? amendmentFooter(c) : null,
  );
  const pages: ReturnType<typeof Column>[] = [];
  let rows = [...c.products];
  let first = true;
  while (first || rows.length) {
    const lead = first ? [annexHeader(c), companyBlock(c)] : [];
    const build = (n: number, withTotal: boolean) =>
      // Right under the company block the products table shares its top edge.
      Column(
        ...lead,
        table([productHeaderRow(), ...rows.slice(0, n).map(productRow)], !first),
        withTotal ? total : null,
      ).width(CONTENT_WIDTH);
    // The same page without "Total N Items": where the products table ends.
    const tableEnd = (n: number) =>
      heightOf(
        Column(
          ...lead,
          table([productHeaderRow(), ...rows.slice(0, n).map(productRow)], !first),
        ).width(CONTENT_WIDTH),
      );
    let n = 0;
    while (
      n < rows.length &&
      (await heightOf(build(n + 1, n + 1 === rows.length))) <= CONTENT_HEIGHT
    )
      n++;
    if (n === 0 && rows.length) n = 1; // a single row taller than a page still goes somewhere
    const last = n === rows.length;
    const built = build(n, last);
    tableEnds.set(built, await tableEnd(n));
    pages.push(built);
    rows = rows.slice(n);
    first = false;
  }
  return pages;
}

// Where the signers' printed names start on the certificate page: nothing is
// stamped below this line, so no seal covers a name.
const NAMES_Y = 664;
// The certificate page's QR code: level with the register no.
const QR_SIZE = 54;
// Centred in the bottom row's left column (half the content width, less the
// row's 24pt gap).
const QR_X = MARGIN_SIDE + (CONTENT_WIDTH - 24) / 4 - QR_SIZE / 2;
// Clear of the Minister's printed name above it; bottom edge where it was.
const QR_Y = MARGIN_TOP + 667;
// Seal sizes (pt): on the certificate page, and on the annex pages (the
// Minister's, the President's).
const CERT_SEAL = 132;
// The President of HICIRAC's seal on the certificate page is bigger.
const CERT_SEAL_PRESIDENT = 150;
// How far (pt) the signatures on the certificate page sit left of the spot
// that overlaps a third of their seal; the seals don't move.
const SIGN_SHIFT_LEFT = 26;
const ANNEX_SEAL_MINISTER = CERT_SEAL;
const ANNEX_SEAL_PRESIDENT = CERT_SEAL_PRESIDENT;

const page = (content: Parameters<typeof Column>[number]) =>
  Column(content)
    .padding(MARGIN_TOP, MARGIN_SIDE, MARGIN_BOTTOM, MARGIN_SIDE)
    .width(PAGE_WIDTH)
    .height(PAGE_HEIGHT);

// Draws an image to fit a box (keeping its proportions), centred in it.
function drawContained(
  ctx: ReturnType<Canvas["getContext"]>,
  image: Awaited<ReturnType<typeof loadImage>> | null,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const rect = containedRect(image, x, y, w, h);
  if (!image || !rect) return;
  // "multiply": the ink darkens what is under it, so the text stays readable.
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
}

// Where drawContained puts an image: fitted to the box, centred in it.
function containedRect(
  image: Awaited<ReturnType<typeof loadImage>> | null,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  if (!image) return null;
  const scale = Math.min(w / image.width, h / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  return { x: x + (w - dw) / 2, y: y + (h - dh) / 2, w: dw, h: dh };
}

// One canvas page per certificate page: the letterhead, then the text on top
// (kept as vector text in the PDF).
// `part` splits a certificate into its two files: just the certificate page, or
// just the annex (Annex 1). Without it, both together.
export type CertificatePart = "certificate" | "annex";
// `annex2` (an amendment annex) is added after the other pages.
async function renderPages(
  c: HalalCertificate,
  part?: CertificatePart,
  annexes: HalalCertificate[] = [],
) {
  await loadFonts();
  const [header, continuation] = await Promise.all([
    loadImage(path.join(LETTERHEAD_DIR, "letterhead-header.png")),
    loadImage(path.join(LETTERHEAD_DIR, "letterhead-continuation.png")),
  ]);
  const contents = c.amendment
    ? await annexPages(c)
    : part === "certificate"
      ? [certificatePage(c)]
      : part === "annex"
        ? await annexPages(c)
        : [certificatePage(c), ...(await annexPages(c))];
  // Emblems on the first two pages of the full file; a lone annex starts with them.
  const emblemPages = c.amendment || part === "annex" ? 1 : part === "certificate" ? 1 : 2;
  // Each amendment annex starts on a fresh page with the emblems.
  const emblemAt = new Set<number>();
  for (const annex of annexes) {
    emblemAt.add(contents.length);
    contents.push(...(await annexPages(annex)));
  }
  const contentHeights = await Promise.all(contents.map((content) => heightOf(content)));
  const layers = await Promise.all(
    contents.map((content) =>
      sone(page(content), { width: PAGE_WIDTH, height: PAGE_HEIGHT }).canvas(),
    ),
  );
  const output = new Canvas(PAGE_WIDTH, PAGE_HEIGHT);
  const stamps = c.stamps ?? {};
  const [cabinetSignature, cabinetSeal, oknhaSignature, oknhaSeal] = await Promise.all(
    [
      stamps.cabinet?.signature,
      stamps.cabinet?.seal,
      stamps.oknha?.signature,
      stamps.oknha?.seal,
    ].map((bytes) => (bytes ? loadImage(bytes).catch(() => null) : null)),
  );
  // The signers' printed names, side by side under the stamps: the Minister's
  // (Cabinet) in blue under the title រដ្ឋលេខាធិការ, the President's (Oknha Expert) in
  // red after the title អ្នកឧកញ៉ា.
  const NAME_BLUE = "#1a3fb5";
  const NAME_RED = "#d0101c";
  const nameOf = (
    s: StampImages | undefined,
    color: string,
    title: { above?: string; before?: string },
  ) => {
    if (!s || !(s.nameKh || s.nameEn)) return Column().width(230);
    // With a Khmer name the title leads it; with only a Latin name the title
    // leads that, in the same row.
    const khmer = [title.before, s.nameKh].filter(Boolean).join(" ");
    const latin =
      s.nameEn && title.before && !s.nameKh
        ? Text(Span(`${title.before} `).font(MUOL).size(10), Span(s.nameEn).font(TIMES).size(12))
            .color(color)
            .weight("bold")
            .align("center")
        : s.nameEn
          ? en(s.nameEn, 12, color).weight("bold").align("center")
          : null;
    return Column(
      // The row above the name; blank on the other side so the names line up.
      title.above
        ? Text(title.above).font(MUOL).size(10).color(color).align("center")
        : Text(" ").font(MUOL).size(10).align("center"),
      s.nameKh ? Text(khmer).font(MUOL).size(10).color(color).align("center") : null,
      latin,
    )
      .width(230)
      .alignItems("center");
  };
  // The QR code sits in the blank bottom-left of the certificate page, under
  // the Minister's block, beside the register no. and dates.
  const qr = c.qrUrl
    ? await loadImage(await QRCode.toBuffer(c.qrUrl, { margin: 1, width: 300 }))
    : null;
  const names =
    stamps.cabinet?.nameKh || stamps.cabinet?.nameEn || stamps.oknha?.nameKh || stamps.oknha?.nameEn
      ? await sone(
          Row(
            nameOf(stamps.cabinet, NAME_BLUE, { above: "រដ្ឋលេខាធិការ" }),
            Column().width(15),
            nameOf(stamps.oknha, NAME_RED, { before: "អ្នកឧកញ៉ា" }),
          ).padding(0, 0, 0, 60),
          { width: PAGE_WIDTH, height: 74 },
        ).canvas()
      : null;
  layers.forEach((layer, i) => {
    const ctx = i === 0 ? output.getContext("2d") : output.newPage(PAGE_WIDTH, PAGE_HEIGHT);
    // The first two pages carry the emblems, the rest only the frame.
    ctx.drawImage(
      i < emblemPages || emblemAt.has(i) ? header : continuation,
      0,
      0,
      PAGE_WIDTH,
      PAGE_HEIGHT,
    );
    ctx.drawCanvas(layer, 0, 0);
    // Signatures and seals go on top of the text, like the real stamps.
    const onCertificatePage = i === 0 && !c.amendment && part !== "annex";
    if (onCertificatePage) {
      // Minister of Commerce (left block), President of HICIRAC (right block).
      // The seal is drawn first and the signature on top of it, covering a
      // third of the seal's width. Both stay above the printed names (which
      // start at NAMES_Y), so nothing is stamped over a name.
      const sign = (
        signature: typeof cabinetSignature,
        seal: typeof cabinetSeal,
        x: number,
        y: number,
        w: number,
        h: number,
        size: number,
      ) => {
        const signed = containedRect(signature, x, y, w, h);
        // Seal: centred where a CERT_SEAL one would be, with its right third
        // under the signature's left end; a bigger seal grows around that
        // centre and upwards, never down onto the names.
        const centreX = (signed?.x ?? x) + CERT_SEAL / 3 - CERT_SEAL / 2;
        drawContained(ctx, seal, centreX - size / 2, NAMES_Y - 2 - size, size, size);
        // The signature sits a little to the left of that, over the seal.
        drawContained(ctx, signature, x - SIGN_SHIFT_LEFT, y, w, h);
      };
      sign(cabinetSignature, cabinetSeal, 150, 582, 180, 80, CERT_SEAL);
      sign(oknhaSignature, oknhaSeal, 418, 582, 142, 78, CERT_SEAL_PRESIDENT);
      if (names) ctx.drawCanvas(names, 0, NAMES_Y);
      if (qr) ctx.drawImage(qr, QR_X, QR_Y, QR_SIZE, QR_SIZE);
    } else {
      // Annex pages: the Minister's seal sits on the last row of the products
      // table — half on that row, half below it — and half over the Brand
      // column, half over the Khmer name column. The President's seal stays at
      // the right-hand side, level with the Minister's.
      const tableBottom =
        MARGIN_TOP + (tableEnds.get(contents[i] as object) ?? contentHeights[i] ?? CONTENT_HEIGHT);
      // Both seals share one centre line: the table's bottom edge.
      const centreY = Math.min(tableBottom, PAGE_HEIGHT - 8 - ANNEX_SEAL_PRESIDENT / 2);
      const brandEdge = MARGIN_SIDE + COL_NO + COL_BRAND;
      drawContained(
        ctx,
        cabinetSeal,
        brandEdge - ANNEX_SEAL_MINISTER / 2,
        centreY - ANNEX_SEAL_MINISTER / 2,
        ANNEX_SEAL_MINISTER,
        ANNEX_SEAL_MINISTER,
      );
      drawContained(
        ctx,
        oknhaSeal,
        PAGE_WIDTH - 200,
        centreY - ANNEX_SEAL_PRESIDENT / 2,
        ANNEX_SEAL_PRESIDENT,
        ANNEX_SEAL_PRESIDENT,
      );
    }
  });
  return { output, pageCount: layers.length };
}

// The full certificate as one PDF.
export async function buildHalalCertificatePdf(
  c: HalalCertificate,
  part?: CertificatePart,
  annexes?: HalalCertificate | HalalCertificate[],
): Promise<Buffer> {
  const { output } = await renderPages(c, part, annexes ? [annexes].flat() : []);
  return output.toBuffer("pdf");
}

// One PNG per page — for previews and visual comparison with the original.
// density must be a whole number (skia-canvas).
export async function buildHalalCertificatePngs(
  c: HalalCertificate,
  density = 2,
): Promise<Buffer[]> {
  const { output, pageCount } = await renderPages(c);
  return Promise.all(
    Array.from({ length: pageCount }, (_, i) => output.toBuffer("png", { page: i + 1, density })),
  );
}

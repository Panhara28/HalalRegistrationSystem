import CounterModel from "../models/counter.model";
import { REF_KEYS, flattenBusinessData } from "./halal-cert";
import { phnomPenhYear } from "./certificate-number";
import { registerNoFor } from "../documents/halal-certificate.from-request";

// Product Register No. = "CHCS {company} {category} {product}", e.g.
// "CHCS 003 011 002":
//   company  - one running number per company (certificate record), the
//              first time any of its products gets a number.
//   category - the Codex food category's top-level number (11.0 -> 011);
//              000 when the product has no food category.
//   product  - a running number across all of the company's products.
// Numbers are only ever assigned to products that have none, so a saved or
// hand-typed number never changes.
const pad3 = (n: number) => String(n).padStart(3, "0");

// The company's number is the nth company to get one in that calendar year
// (Phnom Penh time), so it restarts every year: 003/2019 is the third of 2019.
async function companyNumber(companyKey: string): Promise<{ seq: number; year: number }> {
  const id = `register-company:${companyKey}`;
  const yearId = `register-company-year:${companyKey}`;
  const read = async () => {
    const [n, y] = await Promise.all([
      CounterModel.findById(id).lean(),
      CounterModel.findById(yearId).lean(),
    ]);
    return n && y ? { seq: n.seq, year: y.seq } : null;
  };
  const existing = await read();
  if (existing) return existing;
  const year = phnomPenhYear(new Date());
  const next = await CounterModel.findOneAndUpdate(
    { _id: `register-company-seq-${year}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  ).lean();
  // $setOnInsert: if two requests race, the first number written wins.
  await CounterModel.updateOne({ _id: id }, { $setOnInsert: { seq: next!.seq } }, { upsert: true });
  await CounterModel.updateOne({ _id: yearId }, { $setOnInsert: { seq: year } }, { upsert: true });
  return (await read())!;
}

const categoryNumber = (code?: string) => {
  const n = parseInt(String(code ?? "").split(".")[0] ?? "", 10);
  return Number.isFinite(n) ? n : 0;
};

export type RegisterNoRow = { category: string; name: string; register_no: string };

export async function withGeneratedRegisterNos(request: {
  single_id: string;
  reference?: unknown;
  product_register_nos?: RegisterNoRow[];
}): Promise<{ rows: RegisterNoRow[]; changed: boolean; companyRegisterNo: string | null }> {
  const products = flattenBusinessData(
    (request.reference as Record<string, unknown>)?.[REF_KEYS.businessData],
  );
  let company: { seq: number; year: number } | null = null;
  let changed = false;
  const rows: RegisterNoRow[] = [];
  for (const p of products) {
    let registerNo = registerNoFor(request.product_register_nos, p.category, p.name);
    if (!registerNo) {
      company ??= await companyNumber(String(request.single_id));
      const counter = await CounterModel.findOneAndUpdate(
        { _id: `register-product:${request.single_id}` },
        { $inc: { seq: 1 } },
        { new: true, upsert: true },
      ).lean();
      registerNo = `CHCS ${pad3(company.seq)} ${pad3(categoryNumber(p.food_code))} ${pad3(counter!.seq)}`;
      changed = true;
    }
    rows.push({ category: p.category, name: p.name, register_no: registerNo });
  }
  // A company that already has a number keeps it even when no product is new.
  company ??= (await CounterModel.findById(`register-company:${request.single_id}`).lean())
    ? await companyNumber(String(request.single_id))
    : null;
  const companyRegisterNo = company ? `${pad3(company.seq)}/${company.year}` : null;
  return { rows, changed, companyRegisterNo };
}

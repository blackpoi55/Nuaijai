// แพ็คของ (เช่น box_plus_x5 = กล่องสุ่มบัตรตีบวก 5 กล่อง) ขายบนเว็บเป็นสินค้าแยก
// แต่ในเกมรู้จักแค่ของชิ้นเดียว → ตอนส่งให้เกมแตกเป็น id ซ้ำตามจำนวน (เกมให้ของตามจำนวน id)
// gacha_xN ไม่แตก: เกมรู้จักแพ็คกาชาเองอยู่แล้ว

const PACK = /^(?!gacha_)(.+)_x(\d+)$/;

export function packOf(passKey: string): { base: string; n: number } | null {
  const m = passKey.match(PACK);
  if (!m) return null;
  const n = Number(m[2]);
  return n >= 2 && n <= 500 ? { base: m[1], n } : null;
}

/** แพ็ครวมพาสหลายอย่าง (โค้ดเดียวได้ครบ) — เกมไม่รู้จักรหัสนี้ ตอนส่งให้เกมแตกเป็นพาสจริงทีละอัน */
export const BUNDLES: Record<string, { keys: string[]; icon: string }> = {
  farmworker_all: {
    keys: ["farmworker_mining", "farmworker_wood", "farmworker_orchard", "farmworker_herbs", "farmworker_beach"],
    icon: "/bundles/farmworker-2.webp",
  },
  nyt_all: {
    keys: ["nyt_soda", "nyt_siamsi", "nyt_bell", "nyt_crown", "chair_nytpan", "nyt_pack", "car_nytlamb"],
    icon: "/bundles/newyear.webp",
  },
};

/** id ที่ส่งให้เกม: แพ็คแตกเป็นของชิ้นเดียวตามจำนวน • แพ็ครวมแตกเป็นพาสทุกอันในแพ็ค */
export function forGame(passKeys: string[]): string[] {
  return passKeys.flatMap((k) => {
    if (Object.hasOwn(BUNDLES, k)) return BUNDLES[k].keys;
    const p = packOf(k);
    return p ? Array.from({ length: p.n }, () => p.base) : [k];
  });
}

/** พาสที่จะซ้ำกันถ้ารวมในโค้ดเดียว (คนหนึ่งมีพาสได้ชิ้นเดียว) เช่น ซื้อพาสเดี่ยวพร้อมแพ็ครวมที่มีพาสนั้นอยู่แล้ว */
export function hasDuplicatePass(items: { passKey: string; kind?: string; qty: number }[]): boolean {
  const keys = forGame(items.filter((i) => i.kind === "pass").flatMap((i) => Array.from({ length: i.qty }, () => i.passKey)));
  return new Set(keys).size < keys.length;
}

/** ความคุ้มของแพ็ค (บาท) เทียบซื้อทีละชิ้น: full = ราคาซื้อแยก, save = ประหยัด, each = ตกชิ้นละ */
export function packDeal(p: { passKey: string; priceRobux: number; compareRobux: number | null }, rate: number) {
  if (!p.compareRobux) return null;
  const full = Math.ceil(p.compareRobux / rate);
  const pay = Math.ceil(p.priceRobux / rate);
  const save = full - pay;
  if (save <= 0) return null;
  const bundle = Object.hasOwn(BUNDLES, p.passKey) ? BUNDLES[p.passKey] : null;
  const n = bundle?.keys.length ?? packOf(p.passKey)?.n ?? null;
  return { full, pay, save, off: Math.round((save / full) * 100), n, bundle: !!bundle, unit: n && !bundle ? Math.ceil(p.compareRobux / n / rate) : null, each: n ? pay / n : null };
}

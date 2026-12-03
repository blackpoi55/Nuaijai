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

/** id ที่ส่งให้เกม: แพ็คแตกเป็นของชิ้นเดียวตามจำนวน */
export function forGame(passKeys: string[]): string[] {
  return passKeys.flatMap((k) => {
    const p = packOf(k);
    return p ? Array.from({ length: p.n }, () => p.base) : [k];
  });
}

/** ความคุ้มของแพ็ค (บาท) เทียบซื้อทีละชิ้น: full = ราคาซื้อแยก, save = ประหยัด, each = ตกชิ้นละ */
export function packDeal(p: { passKey: string; priceRobux: number; compareRobux: number | null }, rate: number) {
  if (!p.compareRobux) return null;
  const full = Math.ceil(p.compareRobux / rate);
  const pay = Math.ceil(p.priceRobux / rate);
  const save = full - pay;
  if (save <= 0) return null;
  const n = packOf(p.passKey)?.n ?? null;
  return { full, pay, save, off: Math.round((save / full) * 100), n, unit: n ? Math.ceil(p.compareRobux / n / rate) : null, each: n ? pay / n : null };
}

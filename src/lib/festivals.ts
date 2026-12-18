// หน้าตาของแต่ละเทศกาล (ดูจากรหัสพาสในเกม: lp_ = ลอยกระทง, xp_ = คริสต์มาส, hw_ = ฮาโลวีน, มีคำว่า nyt = ปีใหม่)
// เทศกาลใหม่ = เพิ่มบรรทัดที่นี่ ไม่งั้นจะใช้หน้าตา "ลิมิเต็ด" ทั่วไป
export type Festival = { key: string; name: string; emoji: string; c1: string; c2: string };

const LIST: (Festival & { match: RegExp })[] = [
  // ปีใหม่ 2570 (NYToys ในเกม): nyt_soda … chair_nytpan, car_nytlamb และแพ็ครวม nyt_all
  { match: /(^|_)nyt/, key: "newyear", name: "ปีใหม่", emoji: "🎆", c1: "#ffc94d", c2: "#b48cff" },
  { match: /^lp_/, key: "loykrathong", name: "ลอยกระทง", emoji: "🏮", c1: "#ff7a3d", c2: "#ffd36e" },
  { match: /^xp_/, key: "christmas", name: "คริสต์มาส", emoji: "🎄", c1: "#ff5a6a", c2: "#9edcff" },
  { match: /^hw_/, key: "halloween", name: "ฮาโลวีน", emoji: "🎃", c1: "#ff8c32", c2: "#b07cf5" },
];

const GENERIC: Festival = { key: "limited", name: "ลิมิเต็ด", emoji: "⏳", c1: "#e2c27d", c2: "#f3e3bd" };

export function festivalOf(passKey: string): Festival {
  const f = LIST.find((x) => x.match.test(passKey));
  if (!f) return GENERIC;
  const { key, name, emoji, c1, c2 } = f; // ส่งให้ client component ได้ (RegExp ส่งไม่ได้)
  return { key, name, emoji, c1, c2 };
}

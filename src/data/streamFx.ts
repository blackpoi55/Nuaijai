// 🎬 แคตตาล็อกเอฟเฟกต์สตรีมเมอร์ของ "เหนื่อยใจ" — ออกแบบเฉพาะเกมนี้ (ทะเล เกาะ อาชีพ เทศกาลไทย)
//
// ☠️ ชื่อ kind / mode ในไฟล์นี้ต้องตรงกับ add-on StreamFx ในเกมเป๊ะ ๆ — เปลี่ยนที่นี่ต้องไปเปลี่ยนในเกมด้วย
// ☠️ ค่าตัวเลขทุกตัวถูก clamp สองชั้น: ที่นี่ (ตอนเซฟการ์ด) และในเกมอีกครั้ง — เกมไม่เชื่อเว็บ
// ☠️ ห้ามมีเอฟเฟกต์ที่ "ให้ของ/ให้เงิน" เด็ดขาด · ห้ามรับข้อความจากคนดู (ข้อความลอยใช้ของที่สตรีมเมอร์พิมพ์เองล่วงหน้าเท่านั้น)
//
// safe = true  → ตลกล้วน ไม่แตะการบังคับ/ความเร็ว ปล่อยได้ทุกที่ รวมถึงในดวล แรงค์ เหว สงคราม
// safe = false → ไปยุ่งกับการเดิน การมองเห็น หรือย้ายตัว ถ้าอยู่ในสนามปิดให้ "ดองไว้" แล้วเด้งตอนออกมา
// ready = false → ซ่อนจากหน้าเว็บ (ยังไม่ได้ทำในเกม)

export type FxField =
  | { key: string; type: "range"; label: string; unit: string; min: number; max: number; def: number; showIf?: [string, string] }
  | { key: string; type: "choice"; label: string; def: string; options: [string, string][]; showIf?: [string, string] }
  | { key: string; type: "text"; label: string; def: string; max: number; showIf?: [string, string] };

export type FxSpec = {
  group: string;
  icon: string;
  label: string;
  hint: string;
  safe: boolean;
  ready?: boolean;
  fields: FxField[];
};

export const FX_GROUPS: { id: string; label: string; blurb: string }[] = [
  { id: "sea", label: "🌊 ทะเล", blurb: "ของจากน้ำ — คนรอบ ๆ เห็นหมด" },
  { id: "island", label: "🏝️ เกาะกับป่า", blurb: "ธรรมชาติบนเกาะเล่นงาน" },
  { id: "body", label: "🧍 ตัวละคร", blurb: "เล่นกับร่างกาย คนรอบ ๆ เห็นหมด" },
  { id: "job", label: "🎣 อาชีพกับของในเกม", blurb: "ล้อของที่เล่นอยู่ทุกวัน" },
  { id: "fest", label: "🎉 เทศกาลไทย", blurb: "สงกรานต์ ลอยกระทง และอื่น ๆ" },
  { id: "screen", label: "📺 ป่วนจอ", blurb: "เห็นแค่จอของคุณคนเดียว คนอื่นเล่นปกติ" },
  { id: "control", label: "🎮 ป่วนการบังคับ", blurb: "คุมตัวเองไม่ค่อยได้ (ดองไว้ตอนอยู่ในสนาม)" },
];

const sec = (min: number, max: number, def: number): FxField => ({ key: "sec", type: "range", label: "นาน", unit: "วิ", min, max, def });
const times = (min: number, max: number, def: number): FxField => ({ key: "times", type: "range", label: "ซ้ำ", unit: "ครั้ง", min, max, def });

export const FX: Record<string, FxSpec> = {
  // ───────────────────────────── 🌊 ทะเล ─────────────────────────────
  wave: {
    group: "sea", icon: "🌊", label: "คลื่นยักษ์ซัด", safe: true,
    hint: "คลื่นจริงก่อตัวจากทะเลแล้วซัดกลิ้งไปกับพื้น ลุกขึ้นมาตัวเปียกมีสาหร่ายติดหัว",
    fields: [{ key: "power", type: "choice", label: "ขนาดคลื่น", def: "big", options: [["small", "🌊 ระลอกเล็ก"], ["big", "🌊 คลื่นใหญ่"], ["huge", "🌊 คลื่นยักษ์"]] }],
  },
  squid: {
    group: "sea", icon: "🦑", label: "หมึกพ่นหมึก", safe: true,
    hint: "หมึกยักษ์โผล่จากน้ำพ่นหมึกดำใส่เต็มตัว ดำปี๋ทั้งตัว หยดลงพื้นเป็นแอ่ง",
    fields: [sec(5, 30, 12)],
  },
  crab: {
    group: "sea", icon: "🦀", label: "ปูหนีบ", safe: true,
    hint: "ปูทะเลไต่ขึ้นมาหนีบจมูก สะบัดยังไงก็ไม่หลุด ตัวละครร้องโอ๊ย",
    fields: [sec(4, 20, 8)],
  },
  fishslap: {
    group: "sea", icon: "🐟", label: "ปลาตบหน้า", safe: true,
    hint: "ปลาเป็น ๆ เด้งขึ้นมาตบหน้าซ้ายขวาสลับกัน หน้าแดงเป็นรอยปลา",
    fields: [times(2, 10, 5), { key: "fish", type: "choice", label: "ปลา", def: "random", options: [["random", "🎲 สุ่ม"], ["tuna", "🐟 ปลาทู"], ["squid", "🦑 ปลาหมึก"], ["puffer", "🐡 ปลาปักเป้า"], ["eel", "🐍 ปลาไหล"]] }],
  },
  sharkbite: {
    group: "sea", icon: "🦈", label: "ฉลามคาบหาย", safe: false,
    hint: "ฉลามพุ่งขึ้นมาคาบแล้วดำน้ำหายไป ครู่เดียวโผล่กลับที่เดิมตัวเปียกมีรอยฟัน",
    fields: [],
  },
  jelly: {
    group: "sea", icon: "🪼", label: "แมงกะพรุนไฟ", safe: false,
    hint: "แมงกะพรุนเรืองแสงพันตัว ชาไปทั้งร่าง ขยับช้าเหมือนอยู่ในวุ้น",
    fields: [sec(4, 15, 7)],
  },
  seaweed: {
    group: "sea", icon: "🌿", label: "สาหร่ายพันขา", safe: false,
    hint: "สาหร่ายโผล่จากพื้นพันขาไว้ เดินต่อได้แต่ลากกอสาหร่ายไปด้วยทั้งกอ",
    fields: [sec(5, 25, 10)],
  },
  tide: {
    group: "sea", icon: "💧", label: "น้ำขึ้นเฉพาะตัว", safe: false,
    hint: "น้ำทะเลขึ้นสูงถึงอกเฉพาะรอบตัวคุณ ต้องว่ายน้ำอยู่กลางลานทั้งที่คนอื่นเดินปกติ",
    fields: [sec(5, 25, 10)],
  },

  // ─────────────────────────── 🏝️ เกาะกับป่า ───────────────────────────
  coconut: {
    group: "island", icon: "🥥", label: "มะพร้าวหล่นใส่", safe: true,
    hint: "มะพร้าวร่วงใส่หัวติด ๆ กัน มีดาวหมุนรอบหัวแล้วนั่งลงกุมหัว",
    fields: [times(1, 8, 3)],
  },
  bees: {
    group: "island", icon: "🐝", label: "ผึ้งแตกรัง", safe: false,
    hint: "รังผึ้งหล่นแตก ฝูงผึ้งรุมเป็นก้อนดำ ตัวละครวิ่งหนีเองรอบ ๆ ปัดมือไปด้วย",
    fields: [sec(4, 15, 8)],
  },
  birdpoo: {
    group: "island", icon: "🐦", label: "นกขี้ใส่", safe: true,
    hint: "ฝูงนกนางนวลบินผ่านหัวแล้วทิ้งระเบิดขาวใส่เต็มหัวเต็มไหล่",
    fields: [times(1, 10, 4)],
  },
  monkey: {
    group: "island", icon: "🐒", label: "ลิงขโมยของบนหัว", safe: true,
    hint: "ลิงกระโดดมาคว้าหมวก/ของบนหัวแล้วหนีขึ้นต้นไม้ไปแลบลิ้นใส่ เดี๋ยวก็โยนคืน",
    fields: [sec(5, 25, 12)],
  },
  rain: {
    group: "island", icon: "🌧️", label: "ฝนตกใส่คนเดียว", safe: true,
    hint: "เมฆฝนก้อนเดียวลอยตามหัวไปทุกที่ ฝนตกใส่คุณคนเดียวทั้งที่แดดออก",
    fields: [sec(10, 60, 25), { key: "thunder", type: "choice", label: "ฟ้าร้อง", def: "on", options: [["on", "⛈️ มีฟ้าร้อง"], ["off", "🌧️ ฝนเงียบ ๆ"]] }],
  },
  mud: {
    group: "island", icon: "🟤", label: "โคลนถล่ม", safe: true,
    hint: "โคลนไหลมาคลุมทั้งตัวเหลือแต่ตากะพริบ ค่อย ๆ ไหลลงจนหมด",
    fields: [sec(5, 25, 10)],
  },
  leafpile: {
    group: "island", icon: "🍂", label: "ใบไม้ทับ", safe: true,
    hint: "ใบไม้แห้งร่วงพรูทับจนเป็นกองพะเนิน โผล่แค่หัว",
    fields: [sec(4, 20, 8)],
  },
  sandstorm: {
    group: "island", icon: "🏜️", label: "พายุทราย", safe: false,
    hint: "ลมหอบทรายหมุนรอบตัว มองไม่เห็นทาง ทรายเกาะเต็มตัวตอนจบ",
    fields: [sec(4, 15, 7)],
  },

  // ──────────────────────────── 🧍 ตัวละคร ────────────────────────────
  zap: {
    group: "body", icon: "⚡", label: "ฟ้าผ่าตัวไหม้", safe: true,
    hint: "เมฆดำรวมหัว ฟ้าผ่าลงซ้ำ ๆ ช็อตจนชักแล้วล้ม ลุกมาตัวดำเกรียม ผมฟู ควันลอยออกหู",
    fields: [times(1, 5, 3)],
  },
  puff: {
    group: "body", icon: "🎈", label: "ตัวพองลม", safe: true,
    hint: "ตัวพองเป็นลูกโป่งกลม ๆ ลอยสูงนิดหน่อย แล้วลมรั่วพุ่งหมุนก่อนยุบกลับ",
    fields: [sec(4, 15, 7)],
  },
  flat: {
    group: "body", icon: "🫓", label: "โดนทับแบน", safe: true,
    hint: "ของหนักหล่นทับจนแบนเป็นแผ่น ค่อย ๆ เด้งพองกลับเหมือนการ์ตูน",
    fields: [sec(3, 12, 5)],
  },
  bighead: {
    group: "body", icon: "🗿", label: "หัวโตคอเอียง", safe: true,
    hint: "หัวใหญ่ขึ้นเรื่อย ๆ จนคอรับไม่ไหว เดินเอียงไปข้างหนึ่ง",
    fields: [sec(5, 30, 12)],
  },
  stink: {
    group: "body", icon: "🤢", label: "ตัวเหม็น", safe: true,
    hint: "ควันเขียวลอยจากตัว แมลงวันบินวน คนที่เดินผ่านขึ้นไอคอนปิดจมูก",
    fields: [sec(10, 60, 25)],
  },
  pig: {
    group: "body", icon: "🐷", label: "กลายเป็นหมูอู๊ด", safe: false,
    hint: "ร่างกลายเป็นหมูอ้วน เดินสี่ขา เสียงอู๊ดแทนเสียงพูด",
    fields: [sec(10, 60, 20)],
  },
  spirit: {
    group: "body", icon: "👻", label: "ผีเข้า", safe: false,
    hint: "ตัวโปร่งแสงเรืองเขียว ลอยเหนือพื้นนิดหนึ่ง ทิ้งเงาจาง ๆ ไว้ข้างหลัง",
    fields: [sec(5, 25, 10)],
  },
  stone: {
    group: "body", icon: "🪨", label: "กลายเป็นหิน", safe: false,
    hint: "ตัวแข็งเป็นรูปปั้นหินสีเทา ขยับไม่ได้ มีนกบินมาเกาะหัวแล้วบินไป",
    fields: [sec(3, 12, 5)],
  },
  scale: {
    group: "body", icon: "🔍", label: "ตัวจิ๋ว / ตัวยักษ์", safe: false,
    hint: "หดจนเล็กกว่าปูหรือใหญ่จนหัวชนยอดไม้",
    fields: [
      { key: "mode", type: "choice", label: "ขนาด", def: "tiny", options: [["tiny", "🐜 ตัวจิ๋ว"], ["giant", "🦕 ตัวยักษ์"]] },
      sec(5, 30, 12),
    ],
  },
  melt: {
    group: "body", icon: "🫠", label: "ตัวละลาย", safe: false,
    hint: "ร่างละลายไหลเป็นกองเหลว ๆ กับพื้น แล้วค่อย ๆ ก่อตัวกลับขึ้นมา",
    fields: [sec(4, 15, 7)],
  },

  // ─────────────────────── 🎣 อาชีพกับของในเกม ───────────────────────
  hooked: {
    group: "job", icon: "🎣", label: "เบ็ดเกี่ยวลาก", safe: false,
    hint: "เบ็ดลอยมาจากไหนไม่รู้ เกี่ยวหลังเสื้อแล้วลากถอยหลังไปไกล ๆ ก่อนปลดออก",
    fields: [],
  },
  forgefail: {
    group: "job", icon: "🔨", label: "ตีเหล็กพลาด", safe: true,
    hint: "ค้อนช่างลอยมาตีหัวแทนเหล็ก ประกายไฟกระจาย หน้าดำเป็นเขม่า",
    fields: [times(1, 6, 3)],
  },
  potboom: {
    group: "job", icon: "🍳", label: "หม้อระเบิด", safe: true,
    hint: "หม้อต้มระเบิดตูม หน้าดำ ผมฟู มีหม้อครอบหัวค้างไว้",
    fields: [sec(5, 25, 10)],
  },
  rockpile: {
    group: "job", icon: "⛏️", label: "ขุดเจอแต่หิน", safe: true,
    hint: "หินร่วงลงมาทับเป็นกองพะเนินสูงท่วมหัว แล้วพังลงกองกับพื้น",
    fields: [sec(4, 20, 8)],
  },
  slipgrip: {
    group: "job", icon: "🤲", label: "ของหลุดมือ", safe: false,
    hint: "ของที่ถืออยู่หลุดกระเด็นลอยวนรอบตัว เก็บไม่ทันสักที แล้วค่อยกลับเข้ามือ",
    fields: [sec(4, 15, 8)],
  },
  kitepull: {
    group: "job", icon: "🪁", label: "ว่าวลากขึ้นฟ้า", safe: false,
    hint: "ว่าวดึงลอยขึ้นสูงจนเห็นทั้งเกาะ แล้วร่อนลงช้า ๆ อย่างปลอดภัย",
    fields: [sec(5, 20, 10)],
  },

  // ───────────────────────── 🎉 เทศกาลไทย ─────────────────────────
  songkran: {
    group: "fest", icon: "💦", label: "สาดน้ำสงกรานต์", safe: true,
    hint: "ขันน้ำกับปืนฉีดสาดใส่รัว ๆ จากทุกทิศ ตัวเปียกโชกหยดน้ำไหล",
    fields: [sec(5, 25, 10)],
  },
  powder: {
    group: "fest", icon: "🤍", label: "ประแป้งดินสอพอง", safe: true,
    hint: "มือลอยมาป้ายแป้งเต็มหน้าเต็มคอ ขาวโพลนทั้งหัว",
    fields: [sec(10, 60, 30)],
  },
  krathong: {
    group: "fest", icon: "🪷", label: "กระทงครอบหัว", safe: true,
    hint: "กระทงใบตองจุดเทียนครอบหัวไว้ เทียนยังติดอยู่ ดอกไม้ร่วงทีละดอก",
    fields: [sec(10, 60, 25)],
  },
  firework: {
    group: "fest", icon: "🎆", label: "พลุแตกใส่", safe: true,
    hint: "พลุยิงขึ้นจากตัวแล้วแตกเป็นดอกใหญ่เหนือหัว สว่างทั้งลาน",
    fields: [
      { key: "color", type: "choice", label: "สี", def: "rainbow", options: [["rainbow", "🌈 เจ็ดสี"], ["gold", "✨ ทอง"], ["pink", "💗 ชมพู"], ["blue", "💙 ฟ้า"], ["green", "💚 เขียว"]] },
      times(1, 8, 4),
    ],
  },
  lantern: {
    group: "fest", icon: "🏮", label: "โคมลอยดึงขึ้นฟ้า", safe: false,
    hint: "โคมลอยหลายใบผูกตัวแล้วพาลอยขึ้นช้า ๆ ไฟอุ่น ๆ ส่องลงมา ก่อนปล่อยร่อนลง",
    fields: [sec(6, 25, 12)],
  },
  mask: {
    group: "fest", icon: "👺", label: "ผีตาโขนครอบหัว", safe: true,
    hint: "หน้ากากผีตาโขนสีจัดครอบหัว แล้วตัวละครเต้นตามจังหวะเอง",
    fields: [sec(8, 40, 15)],
  },

  // ──────────────────────── 📺 ป่วนจอ (เห็นคนเดียว) ────────────────────────
  underwater: {
    group: "screen", icon: "🤿", label: "จอเป็นใต้น้ำ", safe: false,
    hint: "ภาพกลายเป็นสีฟ้าเขียว มีฟองลอยขึ้น เสียงอู้อี้เหมือนหัวจมน้ำ",
    fields: [sec(5, 30, 12)],
  },
  fog: {
    group: "screen", icon: "🌫️", label: "หมอกลงจัด", safe: false,
    hint: "หมอกขาวหนาจนมองเห็นแค่ไม่กี่ก้าวข้างหน้า",
    fields: [sec(5, 30, 12)],
  },
  flip: {
    group: "screen", icon: "🙃", label: "กล้องกลับหัว", safe: false,
    hint: "ภาพพลิกกลับหัว เดินยังไงก็งง",
    fields: [sec(4, 20, 8)],
  },
  lens: {
    group: "screen", icon: "💧", label: "น้ำเกาะเลนส์", safe: true,
    hint: "หยดน้ำกระเด็นเกาะจอแล้วค่อย ๆ ไหลลง เหมือนกล้องโดนน้ำสาด",
    fields: [sec(5, 25, 10)],
  },
  bugscreen: {
    group: "screen", icon: "🐛", label: "แมลงเกาะจอ", safe: true,
    hint: "แมลงตัวเล็กเดินไปมาบนจอ ปัดเท่าไหร่ก็ไม่ไป",
    fields: [sec(5, 25, 10), { key: "many", type: "range", label: "จำนวน", unit: "ตัว", min: 1, max: 12, def: 4 }],
  },
  oldfilm: {
    group: "screen", icon: "🎞️", label: "ฟิล์มหนังเก่า", safe: true,
    hint: "ภาพขาวดำ มีเส้นขีดกับเม็ดฝุ่น กระตุกเป็นจังหวะ",
    fields: [sec(5, 30, 12)],
  },
  nightvision: {
    group: "screen", icon: "🥽", label: "กล้องมองกลางคืน", safe: true,
    hint: "จอเขียวเรืองพร้อมสัญญาณรบกวน เหมือนส่องกล้องกลางคืน",
    fields: [sec(5, 30, 12)],
  },
  firstperson: {
    group: "screen", icon: "👁️", label: "บังคับมุมมองบุคคลที่ 1", safe: false,
    hint: "ล็อกเป็นมุมมองตา ซูมออกไม่ได้",
    fields: [sec(10, 60, 20)],
  },
  quake: {
    group: "screen", icon: "📳", label: "จอสั่นแผ่นดินไหว", safe: true,
    hint: "จอสั่นสะเทือนเป็นระลอก พร้อมเสียงครืน ๆ",
    fields: [{ key: "power", type: "range", label: "แรง", unit: "", min: 1, max: 3, def: 2 }, sec(2, 10, 4)],
  },
  emojirain: {
    group: "screen", icon: "🎉", label: "ฝนอีโมจิ", safe: true,
    hint: "อีโมจิร่วงเต็มจอเป็นสายฝน",
    fields: [
      { key: "emoji", type: "choice", label: "อีโมจิ", def: "mix", options: [["mix", "🎲 คละ"], ["🐟", "🐟"], ["🥥", "🥥"], ["🌊", "🌊"], ["😂", "😂"], ["💩", "💩"], ["🔥", "🔥"], ["💖", "💖"], ["🪷", "🪷"], ["🐷", "🐷"], ["⭐", "⭐"]] },
      sec(3, 15, 6),
    ],
  },

  // ──────────────────────── 🎮 ป่วนการบังคับ ────────────────────────
  seasick: {
    group: "control", icon: "🥴", label: "เมาเรือ", safe: false,
    hint: "เดินเป๋ซ้ายขวาเอง คุมทิศไม่ค่อยอยู่ จอโคลงตาม",
    fields: [sec(5, 25, 10)],
  },
  soap: {
    group: "control", icon: "🧼", label: "เหยียบสบู่", safe: false,
    hint: "พื้นลื่นเป็นน้ำแข็ง ไถลเลยทุกครั้งที่จะหยุด",
    fields: [sec(5, 25, 10)],
  },
  hop: {
    group: "control", icon: "🦘", label: "กระโดดไม่หยุด", safe: false,
    hint: "ตัวละครกระโดดเองรัว ๆ หยุดไม่ได้",
    fields: [sec(5, 25, 10)],
  },
  reverse: {
    group: "control", icon: "↔️", label: "สลับซ้ายขวา", safe: false,
    hint: "กดเดินซ้ายกลายเป็นขวา กดหน้ากลายเป็นหลัง",
    fields: [sec(5, 25, 10)],
  },
  weight: {
    group: "control", icon: "🪨", label: "ตัวหนัก / ตัวเบา", safe: false,
    hint: "หนักจนเดินลากขาแทบไม่ขยับ หรือเบาจนก้าวทีลอยไปไกล",
    fields: [
      { key: "mode", type: "choice", label: "แบบ", def: "heavy", options: [["heavy", "🪨 หนักอึ้ง"], ["light", "🪶 เบาหวิว"]] },
      sec(5, 25, 10),
    ],
  },
  randomwarp: {
    group: "control", icon: "📍", label: "วาร์ปสุ่มบนเกาะ", safe: false,
    hint: "หายวับไปโผล่อีกมุมของเกาะแบบสุ่ม (ไม่โผล่ในน้ำลึกหรือที่อันตราย)",
    fields: [],
  },
  magnet: {
    group: "control", icon: "🧲", label: "แม่เหล็กดูด", safe: false,
    hint: "ถูกดูดเข้าหาผู้เล่นที่อยู่ใกล้ที่สุดเรื่อย ๆ สลัดไม่หลุด",
    fields: [sec(5, 20, 8)],
  },
};

export const FX_KINDS = Object.keys(FX);

/** เอฟเฟกต์ที่โชว์บนหน้าเว็บ (ตัดอันที่ยังไม่ได้ทำในเกมออก) */
export const fxOpen = (k: string) => Boolean(FX[k]) && FX[k].ready !== false;

export function fxLabel(kind: string) {
  const f = FX[kind];
  return f ? `${f.icon} ${f.label}` : kind;
}

export function defaultParams(kind: string): Record<string, string | number> {
  const spec = FX[kind];
  if (!spec) return {};
  return Object.fromEntries(spec.fields.map((f) => [f.key, f.def]));
}

/** ตรวจ/ตัดค่าตามสเปก — ค่าที่ไม่รู้จักถูกทิ้ง ค่าที่เกินช่วงถูกหนีบ */
export function cleanParams(kind: string, p: unknown): Record<string, string | number> {
  const spec = FX[kind];
  if (!spec) return {};
  const src = (p ?? {}) as Record<string, unknown>;
  const out: Record<string, string | number> = {};
  for (const f of spec.fields) {
    const v = src[f.key];
    if (f.type === "choice") {
      out[f.key] = f.options.some(([val]) => val === v) ? (v as string) : f.def;
    } else if (f.type === "text") {
      out[f.key] = Array.from(String(v ?? f.def).replace(/[\r\n\t]+/g, " ")).slice(0, f.max).join("");
    } else {
      const n = Number(v);
      out[f.key] = Number.isFinite(n) ? Math.round(Math.min(f.max, Math.max(f.min, n))) : f.def;
    }
  }
  return out;
}

/** ช่องที่ต้องโชว์ตามค่าที่เลือกอยู่ (showIf) */
export function visibleFields(kind: string, p: Record<string, string | number>) {
  const spec = FX[kind];
  if (!spec) return [];
  return spec.fields.filter((f) => !f.showIf || String(p[f.showIf[0]]) === f.showIf[1]);
}

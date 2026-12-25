/**
 * Words of the stories of `NodeParts`: made up for the stories from the mock of ORV-376. Nobody
 * gave these answers and no model wrote them. The app's own words come with the node.
 */
export const nodePartsFixtures = {
  th: {
    title: "ถ้อยคำของแบรนด์",
    input: "ข้อความ",
    labels: {
      lead: "วิสัยทัศน์และพันธกิจ",
      lines: "ค่านิยม",
      text: "น้ำเสียง ประโยคตัวอย่าง",
      numbered: "สารหลัก",
    },
    missing: "ยังไม่มีร่าง",
    more: (count: number) => `และอีก ${count} ข้อ`,
    marks: { waiting: "รอให้คุณตรวจ", done: "เสร็จแล้ว", changed: "ต้องดูใหม่" },
    vision: "ทุกเช้าของคนทำงานเริ่มได้ทันเวลา โดยไม่ต้องต่อคิวนานจนเข้างานสาย",
    mission: "คั่วกาแฟเองทีละน้อย เพื่อคนทำงานแถวซอยที่อยากได้กาแฟดี ๆ ก่อนเข้าออฟฟิศ",
    values: ["ใส่ใจตั้งแต่การคั่ว", "ตรงเวลาของคนทำงาน", "บอกก่อนลงมือ", "ให้ดูของจริงก่อน"],
    voice: "เข้าซอยยินดีต้อนรับ วันนี้อยากเริ่มเช้าด้วยกาแฟแบบไหน",
    messages: [
      "คั่วเองทีละน้อย",
      "ทักมาสั่งล่วงหน้าได้ มาถึงก็หยิบเลย",
      "ถ่ายรูปอะไหล่ที่เสียให้ดูก่อนเปลี่ยน",
      "อู่ซ่อมมอเตอร์ไซค์ในหมู่บ้าน",
      "อาบน้ำตัดขนหมาแมวถึงบ้าน",
    ],
    reason: "ขั้นก่อนหน้าเปลี่ยนไป",
    state: "ต้องดูใหม่",
    made: "AI ร่าง คุณเป็นคนเลือก",
    open: "เปิดเพื่อร่างใหม่",
  },
  en: {
    title: "Brand words",
    input: "Text",
    labels: {
      lead: "Vision and mission",
      lines: "Values",
      text: "Voice, a sample sentence",
      numbered: "Key messages",
    },
    missing: "No draft yet",
    more: (count: number) => `and ${count} more`,
    marks: { waiting: "Waits for your check", done: "Done", changed: "Out of date" },
    vision: "New parents spend their evenings with the baby, not at the stove.",
    mission:
      "We cook dinners, pack them in glass boxes and bring them to new parents in our neighbourhood.",
    values: [
      "Familiar food first",
      "We come back for the boxes",
      "Neighbours first",
      "Write down every change",
    ],
    voice: "Hello from Warm Doorstep, glad you stopped by.",
    messages: [
      "Cooked dinners in glass boxes",
      "We cook what your family likes",
      "We collect the empty boxes",
      "We fix it while you are at your desk",
      "Maths help for teenagers",
    ],
    reason: "An earlier step changed",
    state: "Out of date",
    made: "Drafted by AI, chosen by you",
    open: "Open to draft again",
  },
} as const;

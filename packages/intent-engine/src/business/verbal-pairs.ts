/**
 * The closed table of names of one thing in two scripts (ORV-376 tech notes section 4). A form that
 * is found is held when an answer holds any name of its group. A thing that is not here is held in
 * its own script alone, which is no fault of the code. Bare "free" is left out on purpose: "sugar
 * free" offers nothing for free. Small numbers are pairs too, built in `verbal-claims.ts`. Pure.
 */

/** A Thai name, then its Latin names; a comma parts them. */
const PLACES = [
  "กระบี่=Krabi",
  "กาญจนบุรี=Kanchanaburi",
  "กาฬสินธุ์=Kalasin",
  "กำแพงเพชร=Kamphaeng Phet",
  "ขอนแก่น=Khon Kaen",
  "จันทบุรี=Chanthaburi",
  "ฉะเชิงเทรา=Chachoengsao",
  "ชลบุรี=Chonburi",
  "ชัยนาท=Chai Nat",
  "ชัยภูมิ=Chaiyaphum",
  "ชุมพร=Chumphon",
  "เชียงราย=Chiang Rai",
  "เชียงใหม่=Chiang Mai",
  "ตรัง=Trang",
  "ตราด=Trat",
  "นครนายก=Nakhon Nayok",
  "นครปฐม=Nakhon Pathom",
  "นครพนม=Nakhon Phanom",
  "นครราชสีมา=Nakhon Ratchasima",
  "นครศรีธรรมราช=Nakhon Si Thammarat",
  "นครสวรรค์=Nakhon Sawan",
  "นนทบุรี=Nonthaburi",
  "นราธิวาส=Narathiwat",
  "บึงกาฬ=Bueng Kan",
  "บุรีรัมย์=Buriram",
  "ปทุมธานี=Pathum Thani",
  "ประจวบคีรีขันธ์=Prachuap Khiri Khan",
  "ปราจีนบุรี=Prachinburi",
  "ปัตตานี=Pattani",
  "อยุธยา=Ayutthaya",
  "พะเยา=Phayao",
  "พังงา=Phang Nga",
  "พัทลุง=Phatthalung",
  "พิจิตร=Phichit",
  "พิษณุโลก=Phitsanulok",
  "เพชรบุรี=Phetchaburi",
  "เพชรบูรณ์=Phetchabun",
  "ภูเก็ต=Phuket",
  "มหาสารคาม=Maha Sarakham",
  "มุกดาหาร=Mukdahan",
  "แม่ฮ่องสอน=Mae Hong Son",
  "ยโสธร=Yasothon",
  "ยะลา=Yala",
  "ร้อยเอ็ด=Roi Et",
  "ระนอง=Ranong",
  "ระยอง=Rayong",
  "ราชบุรี=Ratchaburi",
  "ลพบุรี=Lopburi",
  "ลำปาง=Lampang",
  "ลำพูน=Lamphun",
  "ศรีสะเกษ=Sisaket",
  "สกลนคร=Sakon Nakhon",
  "สงขลา=Songkhla",
  "สมุทรปราการ=Samut Prakan",
  "สมุทรสงคราม=Samut Songkhram",
  "สมุทรสาคร=Samut Sakhon",
  "สระแก้ว=Sa Kaeo",
  "สระบุรี=Saraburi",
  "สิงห์บุรี=Sing Buri",
  "สุโขทัย=Sukhothai",
  "สุพรรณบุรี=Suphan Buri",
  "สุราษฎร์ธานี=Surat Thani",
  "สุรินทร์=Surin",
  "หนองคาย=Nong Khai",
  "หนองบัวลำภู=Nong Bua Lamphu",
  "อ่างทอง=Ang Thong",
  "อำนาจเจริญ=Amnat Charoen",
  "อุดรธานี=Udon Thani",
  "อุตรดิตถ์=Uttaradit",
  "อุทัยธานี=Uthai Thani",
  "อุบลราชธานี=Ubon Ratchathani",
  "กรุงเทพ,กทม=Bangkok",
  "ญี่ปุ่น=Japan,Japanese",
  "เกาหลี=Korea,Korean",
  "จีน=China,Chinese",
  "ไต้หวัน=Taiwan,Taiwanese",
  "อินเดีย=India,Indian",
  "เวียดนาม=Vietnam,Vietnamese",
  "ฝรั่งเศส=France,French",
  "อิตาลี=Italy,Italian",
  "เยอรมัน=Germany,German",
  "สวิส=Switzerland,Swiss",
  "อังกฤษ=England,English,Britain,British",
  "อเมริกา=America,American",
  "ออสเตรเลีย=Australia,Australian",
];

const WORDS = ["ออร์แกนิก=organic", "ฮาลาล=halal", "ฟรี=for free,free of charge"];

const GROUPS = [...PLACES, ...WORDS].map((row) => row.split(/[=,]/));

/** The other names of each name, by the name in lower case. */
export const OTHER_NAMES: ReadonlyMap<string, readonly string[]> = new Map(
  GROUPS.flatMap((group) =>
    group.map((name): [string, string[]] => [
      name.toLowerCase(),
      group.filter((other) => other !== name),
    ]),
  ),
);

/**
 * The Latin names of more than one word: the finder of capital words would cut each into pieces, so
 * one that an answer holds is taken out of the text first.
 */
export const LONG_PLACE_NAMES: readonly string[] = PLACES.flatMap((row) =>
  (row.split("=")[1] as string).split(",").filter((name) => name.includes(" ")),
);

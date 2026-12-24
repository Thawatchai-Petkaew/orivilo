/**
 * The web app's own copy in every locale (spec ORV-39): the home page, the layout and the page
 * metadata. Thai defines the shape; English is typed against it. Component copy lives in the
 * design system's catalog.
 */
import type { Locale } from "@orivilo/design-system";

const th = {
  app: {
    title: "ORIVILO",
    description: "จากเจตนาทางธุรกิจ สู่ผลิตภัณฑ์ดิจิทัลที่มีชีวิต",
    languageSwitch: "ภาษา",
    nav: "เมนูหลัก",
    home: "ORIVILO หน้าแรก",
    brands: "แบรนด์ของคุณ",
    account: "บัญชี",
  },
  home: {
    headline: "จากเจตนาทางธุรกิจ สู่ผลิตภัณฑ์ดิจิทัลที่มีชีวิต",
    tagline: "Brand-to-Product Platform ที่ทุกชิ้นงานสืบย้อนไปถึงเหตุผลของมันได้",
    start: "เริ่มสร้างแบรนด์",
    openBrandReport: "วางที่อยู่เว็บไซต์ แล้วดูรายงานหลักฐานแบรนด์",
    openBusiness: "ธุรกิจของคุณ",
  },
  wait: {
    seconds: { one: "{n} วินาที", other: "{n} วินาที" },
    minutes: { one: "{n} นาที", other: "{n} นาที" },
    hours: { one: "{n} ชั่วโมง", other: "{n} ชั่วโมง" },
  },
  directions: {
    title: "สองทิศทาง, ORIVILO",
    heading: "สองทิศทางจากบรีฟเดียว",
    description: "เขียนบรีฟแล้วดูสองทิศทางบนหน้าจอเดียวกัน (E2-11) อ่านตามกฎ ยังไม่ใช้ AI",
  },
  saved: {
    heading: "บันทึกทิศทาง",
    name: "ชื่อทิศทาง",
    nameHint: "ชื่อที่ทีมจะเห็นในรายการทิศทางที่บันทึกไว้",
    defaultName: "ทิศทางใหม่",
    saveDraft: "บันทึกฉบับร่าง",
    saving: "กำลังบันทึกฉบับร่าง",
    approve: "อนุมัติฉบับร่าง",
    approving: "กำลังอนุมัติ",
    newDirection: "เริ่มทิศทางใหม่",
    nothingToSave: "เขียนบรีฟจนระบบเสนอทิศทางได้ก่อน แล้วจึงบันทึก",
    unsaved: "มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก",
    upToDate: "ตรงกับฉบับที่บันทึกไว้",
    savedDraft: "บันทึกฉบับร่างของ {name} แล้ว",
    approved: "อนุมัติ {name} เป็นฉบับที่ {number} แล้ว ฉบับนี้แก้ไขไม่ได้อีก",
    approveSaveFirst: "บันทึกฉบับร่างก่อน แล้วจึงอนุมัติ",
    approveAdminOnly: "ผู้ดูแลหรือเจ้าของเวิร์กสเปซเท่านั้นที่อนุมัติได้",
    opened: "เปิด {name}, {version} แล้ว",
    openedApproved:
      "เปิด {name}, {version} ที่อนุมัติแล้ว ถ้าแก้แล้วบันทึก ระบบจะสร้างฉบับร่างใหม่ และ{version}ยังเหมือนเดิม",
    replayWarning: "ฉบับนี้ให้ผลไม่ตรงกับตอนบันทึก ({reason}) สิ่งที่เห็นคือผลจากกฎชุดปัจจุบัน",
    listHeading: "ทิศทางที่บันทึกไว้",
    listEmpty: "ยังไม่มีทิศทางที่บันทึกไว้ บันทึกฉบับร่างแรกจากด้านบน หรือนำเข้าไฟล์",
    draft: "ฉบับร่าง",
    version: "ฉบับที่ {number}",
    approvedBadge: "อนุมัติแล้ว",
    problem: "ทำไม่สำเร็จ",
    attention: "โปรดตรวจดู",
    editing: "กำลังแก้",
    open: "เปิด",
    openLabel: "เปิด {name}, {version}",
    export: "ส่งออกไฟล์",
    exportLabel: "ส่งออก {name}, {version} เป็นไฟล์",
    exported: "ส่งออก {name}, {version} เป็นไฟล์ {file} แล้ว",
    import: "นำเข้าไฟล์",
    importing: "กำลังนำเข้า",
    importHint: "ไฟล์ .json ที่ส่งออกจาก ORIVILO จะเป็นทิศทางใหม่ในสถานะฉบับร่าง",
    imported: "นำเข้า {name} เป็นฉบับร่างใหม่แล้ว",
    signedOut:
      "ลงชื่อเข้าใช้เพื่อบันทึก อนุมัติ และส่งออกทิศทาง ตอนนี้ยังลองเขียนบรีฟได้ แต่จะไม่ถูกบันทึก",
    signIn: "ไปหน้าลงชื่อเข้าใช้",
    notConfigured: "ยังบันทึกทิศทางในสภาพแวดล้อมนี้ไม่ได้ เพราะยังไม่ได้ตั้งค่าฐานข้อมูล",
    errors: {
      "signed-out": "เซสชันหมดอายุ ลงชื่อเข้าใช้อีกครั้งแล้วลองใหม่",
      forbidden: "บัญชีนี้ไม่มีสิทธิ์ทำสิ่งนี้ในเวิร์กสเปซนี้",
      "workspace-not-found":
        "ไม่พบเวิร์กสเปซนี้ในบัญชีของคุณ ลงชื่อเข้าใช้อีกครั้งที่หน้าบัญชีเพื่อเปิดเวิร์กสเปซที่คุณเป็นสมาชิก",
      "not-configured": "ยังบันทึกทิศทางในสภาพแวดล้อมนี้ไม่ได้ เพราะยังไม่ได้ตั้งค่าฐานข้อมูล",
      "not-found": "ไม่พบทิศทางนี้ในเวิร์กสเปซของคุณ",
      "no-draft": "ไม่มีฉบับร่างให้อนุมัติ บันทึกฉบับร่างก่อน",
      "invalid-input": "ข้อมูลไม่ครบ ตรวจชื่อทิศทางแล้วลองใหม่",
      "ai-failed": "AI อ่านบรีฟไม่สำเร็จ จึงใช้การอ่านตามกฎแทน",
      "ai-not-configured": "สภาพแวดล้อมนี้ยังไม่ได้ตั้งค่า AI จึงใช้การอ่านตามกฎ",
      "invalid-file": "ไฟล์นี้ไม่ใช่ไฟล์ทิศทางของ ORIVILO หรือถูกแก้ไข ลองส่งออกใหม่อีกครั้ง",
      "resolver-changed": "ไฟล์นี้สร้างด้วยกฎรุ่นอื่น ผลจะไม่เหมือนเดิม จึงไม่นำเข้า",
      "profile-missing": "ทิศทางที่เลือกไม่มีในชุดโปรไฟล์ปัจจุบัน",
      "fingerprint-mismatch":
        "ผลที่ได้ไม่ตรงกับลายนิ้วมือที่บันทึกไว้ ไฟล์อาจถูกแก้ไข จึงไม่นำเข้า",
      "rate-limited": "ส่งคำขอถี่เกินไป จึงยังไม่ได้ทำรายการนี้ ลองใหม่ได้ในอีก {wait}",
      "ai-rate-limited":
        "ใช้ AI อ่านบรีฟครบจำนวนที่กำหนดแล้ว จึงใช้การอ่านตามกฎแทน อ่านด้วย AI ได้อีกครั้งในอีก {wait}",
      "ai-spend-cap":
        "เวิร์กสเปซนี้ใช้งบ AI ของเดือนนี้ครบแล้ว จึงใช้การอ่านตามกฎแทน อ่านด้วย AI ได้อีกครั้งเมื่อขึ้นเดือนใหม่",
      failed: "ทำไม่สำเร็จ ลองอีกครั้ง",
    },
    replayReasons: {
      "resolver-changed": "กฎเปลี่ยนรุ่น",
      "profile-missing": "ไม่มีโปรไฟล์นี้แล้ว",
      "fingerprint-mismatch": "ผลต่างจากเดิม",
    },
  },
  failure: {
    reference: "รหัสอ้างอิง: {requestId}",
    network: "ติดต่อ ORIVILO ไม่ได้ ตรวจการเชื่อมต่อแล้วลองอีกครั้ง",
  },
  brandReport: {
    title: "รายงานหลักฐานแบรนด์, ORIVILO",
    description: "วางที่อยู่เว็บไซต์ แล้วดูสิ่งที่หน้านั้นประกาศและเขียนไว้ อ่านตามกฎ ยังไม่ใช้ AI",
  },
  workspace: {
    title: "เวิร์กสเปซ, ORIVILO",
    description: "หน้าอ้างอิง: เวิร์กสเปซของทีมพร้อมสร้างโปรเจกต์ (E2-8) ข้อมูลตัวอย่างภาษาไทย",
  },
  notFound: {
    heading: "ไม่พบหน้านี้",
    body: "ไม่มีหน้าใดใน ORIVILO ที่ใช้ที่อยู่นี้ ตรวจที่อยู่อีกครั้ง หรือกลับไปหน้าแรก",
    home: "ไปหน้าแรก",
  },
};

export type WebMessages = typeof th;

const en: WebMessages = {
  app: {
    title: "ORIVILO",
    description: "From business intent to living digital products.",
    languageSwitch: "Language",
    nav: "Main",
    home: "ORIVILO home",
    brands: "Your brands",
    account: "Account",
  },
  home: {
    headline: "From business intent to living digital products",
    tagline: "A Brand-to-Product Platform where every artifact traces back to its reasons",
    start: "Start your brand",
    openBrandReport: "Paste a website address and see a brand evidence report",
    openBusiness: "Your businesses",
  },
  wait: {
    seconds: { one: "{n} second", other: "{n} seconds" },
    minutes: { one: "{n} minute", other: "{n} minutes" },
    hours: { one: "{n} hour", other: "{n} hours" },
  },
  directions: {
    title: "Two directions, ORIVILO",
    heading: "Two directions from one brief",
    description:
      "Write a brief and see two directions on the same screen (E2-11). Read by rules, no AI yet.",
  },
  saved: {
    heading: "Save this direction",
    name: "Direction name",
    nameHint: "The name your team sees in the list of saved directions",
    defaultName: "New direction",
    saveDraft: "Save draft",
    saving: "Saving the draft",
    approve: "Approve the draft",
    approving: "Approving",
    newDirection: "Start a new direction",
    nothingToSave: "Write a brief until a direction is offered, then save it",
    unsaved: "There are unsaved changes",
    upToDate: "Matches the saved version",
    savedDraft: "Saved the draft of {name}",
    approved: "Approved {name} as version {number}. It can no longer change.",
    approveSaveFirst: "Save the draft first, then approve it",
    approveAdminOnly: "Only a workspace admin or owner can approve",
    opened: "Opened {name}, {version}",
    openedApproved:
      "Opened {name}, {version}, which is approved. Saving your edits creates a new draft and {version} stays as it is.",
    replayWarning:
      "This version no longer gives the result it was saved with ({reason}). What you see comes from the current rules.",
    listHeading: "Saved directions",
    listEmpty: "No saved directions yet. Save a first draft above, or import a file.",
    draft: "Draft",
    version: "Version {number}",
    approvedBadge: "Approved",
    problem: "Not done",
    attention: "Check this",
    editing: "Editing",
    open: "Open",
    openLabel: "Open {name}, {version}",
    export: "Export file",
    exportLabel: "Export {name}, {version} as a file",
    exported: "Exported {name}, {version} as {file}",
    import: "Import a file",
    importing: "Importing",
    importHint: "A .json file exported from ORIVILO becomes a new direction, as a draft",
    imported: "Imported {name} as a new draft",
    signedOut:
      "Sign in to save, approve and export directions. You can still try briefs here, but nothing is saved.",
    signIn: "Go to sign in",
    notConfigured:
      "Directions cannot be saved in this environment yet: the database is not set up.",
    errors: {
      "signed-out": "Your session has ended. Sign in again and retry.",
      forbidden: "This account is not allowed to do this in this workspace.",
      "workspace-not-found":
        "This workspace was not found in your account. Sign in again on the Account page to open a workspace you belong to.",
      "not-configured":
        "Directions cannot be saved in this environment yet: the database is not set up.",
      "not-found": "This direction was not found in your workspace.",
      "no-draft": "There is no draft to approve. Save a draft first.",
      "invalid-input": "Something is missing. Check the direction name and retry.",
      "ai-failed": "AI could not read the brief, so the rules' reading is used.",
      "ai-not-configured": "AI is not set up in this environment, so the rules read the brief.",
      "invalid-file":
        "This is not an ORIVILO direction file, or it was edited. Export it again and retry.",
      "resolver-changed":
        "This file was made with other rules and would not give the same result, so it was not imported.",
      "profile-missing": "The chosen direction is not in the current set of profiles.",
      "fingerprint-mismatch":
        "The result does not match the saved fingerprint. The file may have been edited, so it was not imported.",
      "rate-limited":
        "Too many requests in a short time, so this was not done. Try again in {wait}.",
      "ai-rate-limited":
        "You have reached the limit for AI readings, so the rules' reading is used. AI can read again in {wait}.",
      "ai-spend-cap":
        "This workspace has used its AI budget for this month, so the rules' reading is used. AI can read again when the new month starts.",
      failed: "That did not work. Try again.",
    },
    replayReasons: {
      "resolver-changed": "the rules changed",
      "profile-missing": "the profile is gone",
      "fingerprint-mismatch": "the result differs",
    },
  },
  failure: {
    reference: "Reference: {requestId}",
    network: "Could not reach ORIVILO. Check your connection, then try again.",
  },
  brandReport: {
    title: "Brand evidence report, ORIVILO",
    description: "Paste a website address and see what its page declares and says, read by rules.",
  },
  workspace: {
    title: "Workspace, ORIVILO",
    description:
      "The reference screen: a team workspace with project creation (E2-8). Thai fixture data.",
  },
  notFound: {
    heading: "Page not found",
    body: "No page in ORIVILO has this address. Check the address, or go back to the home page.",
    home: "Go to the home page",
  },
};

export const webMessages: Record<Locale, WebMessages> = { th, en };

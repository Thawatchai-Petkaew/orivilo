/**
 * The record of Google's G (ORV-347 `google-button-1`, row 28): where the mark came from, the terms
 * the page gives, the date it was fetched, and the labels Google approves for the button. It is a
 * data file (the locale check scans the examples' `.data.ts` files as data) because the Thai labels
 * are Google's own words, not copy of ours. `google-g.test.ts` holds it, and holds each catalog's
 * button label to it.
 *
 * `departures` is the list of places where the button on the dark sign-in screen is not what Google's
 * guidelines ask for, in words. It is a ruling of ORV-347 comment 11240 and stays open for the owner:
 * the button keeps the Studio's own face, type and padding in this version, and nothing here or in
 * the screen says the button conforms to Google's guidelines. `google-g.test.ts` pins the list, and
 * the Signed Out stories pin the button's measured fill to it, so a change of the button's face turns
 * a test red and reopens the ruling.
 */

export const GOOGLE_G = {
  /** The G as drawn here: the source file with only the button's face removed. */
  file: "google-g.svg",
  /** Google's file, kept unaltered beside it. */
  sourceFile: "google-g.source.svg",
  /** The file inside the bundle: light theme, no text, pill shape, Android and Web. */
  bundleFile:
    "Android + Web/SVG/Light/Theme=Light, Show text=No, Shape=Pill, Platform=Android+Web.svg",
  /** The branding guidelines page. */
  source: "https://developers.google.com/identity/branding-guidelines",
  /** The asset bundle the guidelines page links to. */
  bundle: "https://developers.google.com/static/identity/images/signin-assets.zip",
  /** The terms the page gives, as it words them, with where they are. */
  terms:
    'Use of Google brands in ways not expressly covered by this document is not allowed without prior written consent from Google (see "Guidelines for Third Party Use of Google Brand Features", http://www.google.com/intl/en/permissions/); the page is licensed under Creative Commons Attribution 4.0 and its code samples under Apache 2.0 (Google Developers Site Policies, https://developers.google.com/site-policies)',
  /** The date the page and the bundle were fetched. */
  fetched: "2026-12-09",
  /** The sentences of the page the button relies on, as the page words them. */
  guidelines: [
    'Regardless of the text, you can\'t change the size or color of the Google "G" logo. It must be the standard color version (the standard color gradient super G logo) and appear on a white background.',
    "If you need to create your own custom size Google logo, start with any of the logo sizes included in the download bundle.",
    'Don\'t: Create your own icon for the button or use an outdated Google "G" for the button.',
    'To encourage users to click the button, we recommend the call-to-action text "Sign in with Google", "Sign up with Google", or "Continue with Google". Localization of this text to match the language of your app or website is permitted and encouraged to provide a better user experience.',
  ],
  /**
   * The approved labels per language: the three texts of the page above in English, and the three
   * Thai texts of Google's own Thai page of the same date
   * (`https://developers.google.com/identity/branding-guidelines?hl=th`, which says its
   * translation is made by AI).
   */
  labels: {
    en: ["Sign in with Google", "Sign up with Google", "Continue with Google"],
    th: ["ลงชื่อเข้าใช้ด้วย Google", "ลงชื่อสมัครใช้ด้วย Google", "ดำเนินการต่อด้วย Google"],
  },
  /**
   * Where the button departs from the guidelines (ruling of ORV-347 comment 11240, open for the
   * owner). Each has the guideline's sentence as the page words it and what the button does instead.
   * The face carries the fill measured on the dark sign-in screen, the computed `background-color`
   * of the button in both languages, and the three faces the page lists, as data.
   */
  departures: [
    {
      id: "face",
      guideline:
        "It must be the standard color version (the standard color gradient super G logo) and appear on a white background.",
      instead:
        "The button's face is not white: it is the Studio's own primary action fill in dark, the measured value below, which is none of the three faces Google lists.",
      measuredFill: "rgb(241, 241, 241)",
      googleFaces: [
        { name: "Light", fill: "#FFFFFF", stroke: "#747775 | 1px | inside" },
        { name: "Neutral", fill: "#F2F2F2", stroke: "No stroke" },
        { name: "Dark", fill: "#131314", stroke: "#8E918F | 1px | inside" },
      ],
    },
    {
      id: "font",
      guideline: "The button font is Google Sans Medium.",
      instead: "The button's label is set in the Studio's own type, not Google Sans Medium 14/20.",
    },
    {
      id: "padding",
      guideline: 'Stick with the Google "G" with fixed padding and size.',
      instead:
        "The button's padding around the G and the label is the Studio's own Button padding, not Google's fixed padding; the G itself keeps its size, 20 px.",
    },
  ],
} as const;

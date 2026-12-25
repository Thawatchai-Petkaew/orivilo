import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { LOCALES, type Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import { CheckIcon, RadioDotIcon } from "../components/icons";
import { BoardListCard, toldRow } from "./board-list";
import { BoardBook, BoardBrand, BoardParts, BoardTheme } from "./board-parts";

/** The parts of the canvas screen as the server draws them (ORV-379 design sections 7, 9, 12). */

const draw = <P extends object>(locale: Locale, part: ComponentType<P>, props: P) =>
  renderToStaticMarkup(
    createElement(LocaleProvider, { locale, children: createElement(part, props) }),
  );

const PARTS = [
  { id: "told", filled: 4, total: 4, settled: true },
  { id: "strategy", filled: 5, total: 5, settled: false },
  { id: "identity", filled: 1, total: 4, settled: false },
] as const;

describe.each(LOCALES)("the top row, %s", (locale) => {
  const m = messagesFor(locale);

  it("puts the brand's name in the page's h1, inside the button of its menu", () => {
    const html = draw(locale, BoardBrand, {
      name: "คาเฟ่ริมคลอง",
      savedAt: "2026-12-25T03:15:00.000Z",
      allHref: "/business",
    });
    expect(html).toMatch(
      /<h1[^>]*><button[^>]*aria-haspopup="menu"[^>]*>.*<bdi[^>]*>คาเฟ่ริมคลอง<\/bdi>.*<\/button><\/h1>/,
    );
  });

  it("names each part with its count, marks the current one, and is green only when settled", () => {
    const NUMBER = { told: "01", strategy: "02", identity: "03" };
    const html = draw(locale, BoardParts, {
      parts: PARTS,
      current: "strategy",
      listOpen: true,
      onList: () => {},
      onPart: () => {},
    });
    for (const part of PARTS) {
      expect(html).toContain(
        `aria-label="${fill(m.business.frame.part, { number: NUMBER[part.id], part: m.business.board.stage[part.id], filled: String(part.filled), total: String(part.total) })}"`,
      );
    }
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
    expect(html.match(/data-variant="success"/g)).toHaveLength(1);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain(`aria-label="${m.business.panel.allSteps}"`);
  });

  it("names the theme button by where it leads", () => {
    const at = (mode: "dark" | "light") => draw(locale, BoardTheme, { mode, onToggle: () => {} });
    expect(at("dark")).toContain(`aria-label="${m.business.frame.toLight}"`);
    expect(at("light")).toContain(`aria-label="${m.business.frame.toDark}"`);
  });

  it("links Brand Book to the guidebook as the one primary", () => {
    const html = draw(locale, BoardBook, { href: "/business/1/guidebook" });
    expect(html).toMatch(
      /<a[^>]*data-variant="primary"[^>]*href="\/business\/1\/guidebook"|<a[^>]*href="\/business\/1\/guidebook"[^>]*data-variant="primary"/,
    );
    expect(html).toContain(m.business.frame.book);
  });
});

describe.each(LOCALES)("the list of steps, %s", (locale) => {
  const m = messagesFor(locale);

  it("says a told node is answered, else its own state line", () => {
    const row = { id: "situation", title: "A" };
    expect(toldRow(m, { ...row, answered: true, line: "x" })).toMatchObject({
      Glyph: CheckIcon,
      word: m.business.next.rail.answered,
    });
    expect(toldRow(m, { ...row, answered: false, line: m.business.state.skipped })).toMatchObject({
      Glyph: RadioDotIcon,
      word: m.business.state.skipped,
    });
  });

  it("is named by its title, with its X, its notes and its three parts", () => {
    const html = draw(locale, BoardListCard, {
      notes: [m.business.run.note],
      groups: [
        {
          stage: "told",
          rows: [toldRow(m, { id: "situation", title: "A", answered: true, line: "" })],
        },
        { stage: "strategy", rows: [] },
        { stage: "identity", rows: [] },
      ],
      onOpen: () => {},
      onClose: () => {},
    });
    expect(html).toMatch(/<section[^>]*aria-labelledby=/);
    expect(html).toContain(`aria-label="${m.business.frame.closeSteps}"`);
    expect(html).toContain(m.business.run.note);
    for (const stage of ["told", "strategy", "identity"] as const)
      expect(html).toContain(m.business.board.stage[stage]);
    expect(html).toContain('data-path-node="situation"');
  });
});

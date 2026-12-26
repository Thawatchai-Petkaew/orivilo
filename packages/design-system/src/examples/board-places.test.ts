import { describe, expect, it } from "vitest";
import {
  type Box,
  type ChatInput,
  mapFits,
  PART_LAYERS,
  type Places,
  type PlacesInput,
  placesOf,
} from "./board-places";

/** ORV-379 design sections 2 and 3, ORV-385 design sections 2, 7, 11 and 12. */

const node = { panel: true } as const;
const list = { list: true } as const;
const both = { list: true, panel: true } as const;
const STATES: readonly Partial<PlacesInput>[] = [{}, list, node, both];

function there<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("not drawn");
  return value;
}

const at = (w: number, h: number, more: Partial<PlacesInput> = {}) =>
  placesOf({ w, h, list: false, panel: false, ...more });
const chat = (more: Partial<ChatInput> = {}): { chat: ChatInput } => ({
  chat: { box: 86, talk: false, ...more },
});
const talking = chat({ talk: true });

const size = (box: Box | null) => (box === null ? "-" : `${box.w} x ${box.h}`);
const meets = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("ORV-379 section 2: the foot", () => {
  it.each<[number, number, string[]]>([
    [360, 780, ["raised 336"]],
    [640, 900, ["under 424"]],
    [768, 1024, ["beside 460"]],
    [1024, 768, ["beside 640", "beside 564", "raised 568"]],
    [1180, 800, ["beside 640", "beside 600", "under 496"]],
    [1240, 800, ["beside 640", "beside 640", "under 556", "under 440"]],
    [1280, 800, ["beside 640", "beside 640", "under 596", "under 480"]],
    [1440, 900, ["beside 640", "beside 640", "beside 544", "beside 428"]],
    [1920, 1080, ["beside 640", "beside 640", "beside 640", "beside 640"]],
  ])("%i x %i: the chat's place with nothing, list, node, both", (w, h, row) => {
    const said = row.map((_, i) => {
      const f = at(w, h, STATES[i]);
      return `${f.bottom} ${f.place.w}`;
    });
    expect(said).toEqual(row);
    // Without the box's props there is no conversation, no starters and no line count.
    const f = at(w, h);
    expect([f.talk, f.starters, f.rows, f.place.h]).toEqual([null, null, null, 86]);
    expect(f.free).toEqual(f.still);
  });

  it.each<[number, number, string, string | null]>([
    [1024, 768, "568 x 532", null],
    [1180, 800, "724 x 464", null],
    [1240, 800, "784 x 464", "440 x 464"],
    [1280, 800, "824 x 464", "480 x 464"],
    [1440, 900, "984 x 658", "640 x 658"],
    [1920, 1080, "1464 x 838", "1120 x 838"],
  ])("%i x %i: the free part with a node open and no line", (w, h, alone, withList) => {
    expect(size(at(w, h, node).free)).toBe(alone);
    if (withList !== null) expect(size(at(w, h, both).free)).toBe(withList);
  });

  it("stands every part where the table of section 2 says", () => {
    const f = at(1440, 900, { ...both, lines: [44, 44], brand: 157 });
    expect(f.brand).toEqual({ x: 12, y: 12, w: 157, h: 44 });
    expect(f.strip).toEqual({ x: 177, y: 12, w: 542, h: 44 });
    expect(f.theme).toEqual({ x: 1237, y: 12, w: 44, h: 44 });
    expect(f.book).toEqual({ x: 1289, y: 12, w: 139, h: 44 });
    expect(f.list).toEqual({ x: 12, y: 68, w: 332, h: 758 });
    expect(f.panel).toEqual({ x: 1008, y: 68, w: 420, h: 820 });
    expect(f.lines).toEqual([
      { x: 356, y: 68, w: 640, h: 44 },
      { x: 356, y: 120, w: 640, h: 44 },
    ]);
    expect(f.bar).toEqual({ x: 12, y: 838, w: 216, h: 50 });
    expect(f.credit).toEqual({ x: 916, y: 866, w: 80, h: 22 });
    expect(f.map).toEqual({ x: 796, y: 738, w: 200, h: 124 });
    expect(f.place).toEqual({ x: 356, y: 802, w: 428, h: 86 });
    expect(f.free).toEqual({ x: 356, y: 176, w: 640, h: 550 });
  });

  it("puts the zoom bar, the map and the name in the board's stack and all else over it", () => {
    expect(PART_LAYERS.board).toEqual(["bar", "map", "credit"]);
    const laid = at(1440, 900, { ...both, ...talking, lines: [44] });
    const named: string[] = [...PART_LAYERS.board, ...PART_LAYERS.float];
    const unnamed = Object.entries(laid).filter(
      ([name, part]) => part !== null && typeof part === "object" && !named.includes(name),
    );
    // `free`, `still` and `overview` are room, not parts.
    expect(unnamed.map(([name]) => name)).toEqual(["free", "still", "overview"]);
  });

  it("has a map button only where the map fits", () => {
    expect([mapFits(1180, 720), mapFits(1179, 720), mapFits(1180, 719)]).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("centres a line of at most 720 and ends the list with its last row", () => {
    expect(at(1920, 1080, { lines: [58] }).lines).toEqual([{ x: 600, y: 68, w: 720, h: 58 }]);
    expect(at(1440, 900, { ...list, listHeight: 300 }).list?.h).toBe(300);
    expect(at(1440, 900, { ...list, listHeight: 2000 }).list?.h).toBe(758);
  });
});

describe("ORV-379 section 3: what gives way, on both sides of each threshold", () => {
  type Window = [number, number, Partial<PlacesInput>];
  type Read = (f: Places) => unknown;
  it.each<[string, Window, Window, Read, unknown, unknown]>([
    [
      "beside with the map from a room of 612",
      [1295, 800, node],
      [1296, 800, node],
      (f) => f.bottom,
      "under",
      "beside",
    ],
    [
      "the same with the list",
      [1411, 800, both],
      [1412, 800, both],
      (f) => f.bottom,
      "under",
      "beside",
    ],
    [
      "beside without the map from 492",
      [1139, 700, node],
      [1140, 700, node],
      (f) => f.bottom,
      "under",
      "beside",
    ],
    [
      "under from a room of 400",
      [1047, 700, node],
      [1048, 700, node],
      (f) => f.bottom,
      "raised",
      "under",
    ],
    [
      "list and node take turns under 1240",
      [1239, 800, both],
      [1240, 800, both],
      (f) => f.list !== null,
      false,
      true,
    ],
    [
      "both cover the board under 1024",
      [1023, 800, list],
      [1024, 800, list],
      (f) => [f.covered, f.list !== null],
      [true, false],
      [false, true],
    ],
    [
      "a node covers it under 1024",
      [1023, 800, node],
      [1024, 800, node],
      (f) => [f.covered, f.panel !== null],
      [true, false],
      [false, true],
    ],
    [
      "no map under 1180",
      [1179, 800, {}],
      [1180, 800, {}],
      (f) => [f.map !== null, f.bar.w],
      [false, 180],
      [true, 216],
    ],
    [
      "no map under 720 of height",
      [1280, 719, {}],
      [1280, 720, {}],
      (f) => [f.map !== null, f.bar.w],
      [false, 180],
      [true, 216],
    ],
    ["Brand Book is its icon under 440", [439, 800, {}], [440, 800, {}], (f) => f.book?.w, 44, 139],
  ])("%s", (_, narrow, wide, read, under, over) => {
    expect(read(at(...narrow))).toEqual(under);
    expect(read(at(...wide))).toEqual(over);
  });

  // The window widths of step 7: brand of the drawings 157 (Thai) and 181 (English), longest 232.
  it.each<[number, number, number, string]>([
    [1005, 157, 542, "names"],
    [1029, 181, 613, "names"],
    [1080, 232, 613, "names"],
    [701, 157, 542, "numbers"],
    [725, 181, 613, "numbers"],
    [776, 232, 613, "numbers"],
  ])("from %i px with a brand of %i the parts show %s", (w, brand, names, shown) => {
    const input = { brand, book: 140, parts: { names, numbers: 311, button: 44 } };
    expect(at(w, 800, input).partsShow).toBe(shown);
    const less = shown === "names" ? "numbers" : "button";
    expect(at(w - 1, 800, input).partsShow).toBe(less);
  });

  it("gives the parts of the board their own room, between the brand and the theme", () => {
    // 1280: theme at 1280 - 12 - 139 - 8 - 44 = 1077; brand 12 to 169; 8 on each side.
    expect(at(1280, 800, { brand: 157 }).partsRoom).toBe(1077 - 8 - (169 + 8));
  });

  it("cuts the brand so the list button and the tools keep their place", () => {
    expect(at(360, 780, { brand: 232 }).brand?.w).toBe(180);
    expect(at(1280, 800, { brand: 300 }).brand?.w).toBe(232);
    expect(at(1280, 800, { brand: 20 }).brand?.w).toBe(96);
  });

  it("keeps the panel between 400 and 640, and 400 for the middle", () => {
    expect(at(1920, 1080, { ...node, panelW: 900 }).panel?.w).toBe(640);
    expect(at(1920, 1080, { ...node, panelW: 100 }).panel?.w).toBe(400);
    const tight = at(1280, 800, { ...both, panelW: 640 });
    expect([tight.panel?.w, tight.panelMax, tight.free.w]).toEqual([500, 500, 400]);
  });

  it("takes the later rail and the zoom bar with undo and redo", () => {
    const f = at(1440, 900, { ...list, rail: 56, bar: { w: 314, h: 50 } });
    expect(f.list?.x).toBe(68);
    expect(f.bar.w).toBe(314);
    expect(f.place.x).toBeGreaterThanOrEqual(there(f.list).x + there(f.list).w + 12);
    expect(at(360, 780, { rail: 56 }).place).toMatchObject({ x: 68, w: 280 });
  });
});

describe("ORV-385: the conversation over the box", () => {
  it.each<[number, number, string[], string | null]>([
    [360, 780, ["raised 336 x 480"], null],
    [768, 1024, ["beside 460 x 480"], null],
    [1024, 768, ["beside 640 x 382", "beside 564 x 382", "raised 568 x 324"], "568 x 200"],
    [1180, 800, ["beside 640 x 400", "beside 600 x 400", "under 496 x 400"], "512 x 214"],
    [
      1280,
      720,
      ["beside 640 x 334", "beside 640 x 334", "under 596 x 334", "under 480 x 334"],
      "612 x 200, 268 x 200",
    ],
    [
      1280,
      800,
      ["beside 640 x 400", "beside 640 x 400", "under 596 x 400", "under 480 x 400"],
      "612 x 214, 268 x 214",
    ],
    [
      1440,
      900,
      ["beside 640 x 400", "beside 640 x 400", "beside 544 x 400", "beside 428 x 400"],
      "984 x 314, 640 x 314",
    ],
    [
      1920,
      1080,
      ["beside 640 x 400", "beside 640 x 400", "beside 640 x 400", "beside 640 x 400"],
      "1464 x 494, 1120 x 494",
    ],
  ])("%i x %i: the table of section 2", (w, h, row, room) => {
    const said = row.map((_, i) => {
      const f = at(w, h, { ...STATES[i], ...talking });
      return `${f.bottom} ${size(f.talk)}`;
    });
    expect(said).toEqual(row);
    if (room === null) return;
    const open = [size(at(w, h, { ...node, ...talking }).free)];
    if (room.includes(",")) open.push(size(at(w, h, { ...both, ...talking }).free));
    expect(open.join(", ")).toBe(room);
  });

  it("stands 8 over the box, and the map and the name ride on it", () => {
    const f = at(1280, 800, { ...node, ...talking });
    expect(f.talk).toEqual({ x: 240, y: 294, w: 596, h: 400 });
    expect(f.credit.y + f.credit.h).toBe(there(f.talk).y - 8);
    expect(there(f.map).y + there(f.map).h).toBe(f.credit.y - 4);
    // The whole view reads the free part as if the conversation were folded.
    expect(f.still).toEqual(at(1280, 800, { ...node, ...chat() }).free);
  });

  it("keeps the top while the field grows, and does not move for a line it cannot meet", () => {
    const rest = there(at(1280, 800, talking).talk);
    const grown = there(at(1280, 800, chat({ talk: true, box: 213, rest: 86 })).talk);
    expect([grown.y, grown.h]).toEqual([rest.y, rest.h - 127]);
    expect(at(1280, 800, { ...talking, lines: [44] }).talk).toEqual(rest);
    // On a phone it starts at 136: a second line would meet it, so it starts 12 under that one.
    expect(at(360, 780, { ...talking, lines: [44] }).talk?.y).toBe(136);
    expect(at(360, 780, { ...talking, lines: [58, 58] }).talk?.y).toBe(204);
  });

  it("is high by the window: 400 or 480, 212 under the top row, never under 240 by that rule", () => {
    expect(at(1023, 900, talking).talk?.h).toBe(480);
    expect(at(1024, 900, talking).talk?.h).toBe(400);
    expect(at(1280, 600, talking).talk?.h).toBe(240);
  });

  it("is not drawn with less than 120 px", () => {
    expect(at(360, 568, { ...talking, lines: [204] }).talk?.h).toBe(120);
    const none = at(360, 568, { ...talking, lines: [205] });
    expect(none.talk).toBeNull();
    expect(none.aside).toBe(false);
  });

  it("takes the map away where the conversation would have less than 240", () => {
    const kept = at(1180, 720, { ...node, ...talking, lines: [136] });
    expect([kept.talk?.h, kept.map !== null]).toEqual([240, true]);
    const gone = at(1180, 720, { ...node, ...talking, lines: [137] });
    expect([there(gone.talk).h > 240, gone.map]).toEqual([true, null]);
  });

  it.each<[number, number, Partial<ChatInput>, number]>([
    [1280, 800, {}, 5],
    [1280, 800, { talk: true }, 5],
    [360, 780, { talk: true, keys: 336 }, 5],
    [360, 640, { talk: true, keys: 290 }, 2],
    [360, 640, { talk: true, keys: 340 }, 2],
    [844, 390, { keys: 230 }, 1],
    // A phone's field is 16 px, so its lines are higher: four of them here, not five.
    [360, 640, { keys: 340 }, 4],
  ])("lets the field of %i x %i grow to its lines (%o)", (w, h, more, rows) => {
    expect(at(w, h, chat(more)).rows).toBe(rows);
  });
});

describe("ORV-385: the starters", () => {
  const starters = { w: 1000, h: 72 };

  it("stand 8 over the box from its start edge, at most as wide as the box", () => {
    const f = at(360, 780, chat({ starters }));
    expect(f.starters).toEqual({ x: 12, y: f.place.y - 80, w: 336, h: 72 });
    expect(at(360, 780, chat({ starters: { w: 200, h: 72 } })).starters?.w).toBe(200);
  });

  it("end 12 before the map and the name that stand on the box", () => {
    const f = at(1280, 800, { ...node, ...chat({ starters }) });
    expect(f.hint).toBe(596 - 200 - 12);
    expect(there(f.starters).x + there(f.starters).w).toBe(there(f.map).x - 12);
  });

  it("are not drawn beside an open conversation, nor where they would meet the line", () => {
    expect(at(1280, 800, chat({ talk: true, starters })).starters).toBeNull();
    expect(at(360, 568, { ...chat({ starters }), lines: [420] }).starters).toBeNull();
  });
});

describe("ORV-385 section 12: a phone", () => {
  it("counts a keyboard only over 120 px", () => {
    expect(at(360, 780, chat({ keys: 120 })).place.y).toBe(624);
    expect(at(360, 780, chat({ keys: 121 })).place.y).toBe(565);
  });

  it.each<[number[], number]>([
    [[], 274],
    [[80], 182],
  ])("stands the box on the keyboard, lines %o: %i px of conversation", (lines, high) => {
    const f = at(360, 780, { ...chat({ talk: true, keys: 336 }), lines });
    expect(f.place.y + f.place.h).toBe(780 - 336 - 8);
    expect(f.talk?.h).toBe(high);
    expect(f.bar.y).toBe(780 - 62);
  });

  it("never starts the conversation above what the phone shows", () => {
    const f = at(360, 780, chat({ talk: true, keys: 336, scrolled: 100 }));
    expect(f.talk?.y).toBe(112);
  });

  it("lets the top row and the line step aside when the keyboard leaves no room", () => {
    const last = at(360, 780, { ...chat({ talk: true, keys: 490 }), lines: [58] });
    expect([last.aside, last.strip !== null, last.lines.length]).toEqual([false, true, 1]);
    const turned = at(360, 780, { ...chat({ talk: true, keys: 491 }), lines: [58] });
    expect(turned.aside).toBe(true);
    expect([turned.brand, turned.strip, turned.theme, turned.book, turned.talk]).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(turned.lines).toEqual([]);
  });

  it("says when the line speaks for the run only", () => {
    expect(at(1280, 800, node).runOnly).toBe(true);
    expect(at(1023, 800, talking).runOnly).toBe(true);
    expect(at(1023, 800, chat({ keys: 300 })).runOnly).toBe(true);
    expect(at(1024, 800, talking).runOnly).toBe(false);
    expect(at(1023, 800, chat()).runOnly).toBe(false);
  });
});

describe("the sweep both designs name", () => {
  // About 5 s on an idle Mac and 17 s beside other builds; the bound is for CI's slower runner.
  const HEAVY_TIMEOUT = 60_000;
  const heights = [568, 640, 667, 720, 768, 800, 900, 1024, 1080];
  const starters = { w: 384, h: 72 };
  const chats: (ChatInput | undefined)[] = [
    undefined,
    { box: 86, talk: false },
    { box: 213, rest: 86, talk: false, starters },
    { box: 86, talk: true },
    { box: 213, rest: 86, talk: true },
    { box: 86, talk: true, keys: 290 },
  ];
  /** The list, the node, the map choice, the line and the chat. */
  const states: Omit<PlacesInput, "w" | "h">[] = [false, true].flatMap((list) =>
    [false, true].flatMap((panel) =>
      [false, true].flatMap((map) =>
        [[], [44], [58, 58]].flatMap((lines) =>
          chats.map((chat) => ({ list, panel, map, lines, ...(chat ? { chat } : {}) })),
        ),
      ),
    ),
  );
  const later: Partial<PlacesInput>[] = [{ rail: 56 }, { bar: { w: 314, h: 50 } }, { brand: 232 }];

  // Loops over fixed arrays and no objects made per pair: the sweep is over a million frames.
  const names = "brand strip theme book list panel bar place map credit talk starters".split(" ");
  const boxes: Box[] = [];
  const said: string[] = [];
  const add = (name: string, box: Box | null | undefined) => {
    if (!box) return;
    said.push(name);
    boxes.push(box);
  };
  const wrong = (input: PlacesInput): string | null => {
    const f = placesOf(input);
    boxes.length = 0;
    said.length = 0;
    for (const name of names) add(name, f[name as keyof Places] as Box | null);
    add("line", f.lines[0]);
    add("second line", f.lines[1]);
    if (input.rail) add("rail", { x: 12, y: input.h / 2 - 146, w: input.rail - 8, h: 292 });
    // Under a phone's keyboard the zoom bar, the map and the name lie behind it; they still meet
    // nothing that is drawn, so they stay in the sum.
    for (let i = 0; i < boxes.length; i++) {
      const a = there(boxes[i]);
      if (a.x < 0 || a.y < 0 || a.x + a.w > input.w || a.y + a.h > input.h)
        return `${said[i]} leaves`;
      for (let j = i + 1; j < boxes.length; j++)
        if (meets(a, there(boxes[j]))) return `${said[i]} meets ${said[j]}`;
    }
    return null;
  };

  it(
    "no two parts meet and none leaves the window, 360 to 1920 at nine heights",
    () => {
      const bad: string[] = [];
      let frames = 0;
      for (let w = 360; w <= 1920; w++) {
        for (const h of heights) {
          for (let s = 0; s < states.length; s++) {
            const state = there(states[s]);
            // Under 1024 px a list or a node covers the board and the chat.
            if (w < 1024 && (state.list || state.panel)) continue;
            // What later cards bring joins one state in four, a different one at each width.
            const more = w < 1024 ? undefined : later[(s + w) % 4];
            const input = { w, h, ...state, ...more };
            frames++;
            const found = wrong(input);
            if (found !== null && bad.length < 10) bad.push(`${found} ${JSON.stringify(input)}`);
          }
        }
      }
      expect(bad).toEqual([]);
      // Every state at 1024 and up, and those with no list and no node under it.
      expect(frames).toBe((897 * states.length + (664 * states.length) / 4) * heights.length);
    },
    HEAVY_TIMEOUT,
  );
});

// The view of the whole brand stands over these (ORV-394 design 1.5).
describe("ORV-394: what the view of the whole brand keeps clear of", () => {
  it("ends 24 over the window's foot, clear of the zoom bar and the small map", () => {
    const f = at(1280, 800, list);
    expect(f.overview).toEqual({ foot: 776, under: [f.bar, there(f.map)] });
    expect(at(1100, 800).overview.under).toEqual([at(1100, 800).bar]);
  });

  it("is read with the conversation folded, so the map that rides on it moves no whole view", () => {
    const node = { panel: true } as const;
    const open = at(1280, 800, { ...node, ...chat({ talk: true, rest: 86 }) });
    const folded = at(1280, 800, { ...node, ...chat() });
    expect(open.map?.y).toBeLessThan(folded.map?.y ?? 0);
    expect(open.overview).toEqual(folded.overview);
  });

  it("counts the chat's box as a part of the foot with its own width", () => {
    const f = at(1280, 800, chat());
    expect(f.overview).toEqual({ foot: 776, under: [f.bar, there(f.map)], box: f.place });
    expect(at(1280, 800).overview.box).toBeUndefined();
  });

  it("ends over the box where a phone's keyboard hides what is under it", () => {
    const f = at(1280, 800, chat({ keys: 300 }));
    expect(f.overview.foot).toBe(f.place.y - 12);
  });

  it.each<[number, number, number, number]>([
    [1280, 665, 386, 446],
    [1366, 650, 429, 489],
    [1280, 720, 386, 386],
  ])("%i x %i: the box stands where it would beside the map", (w, h, withBox, without) => {
    expect(at(w, h, { ...list, ...chat() }).place).toMatchObject({ x: withBox, w: 640 });
    expect(at(w, h, list).place.x).toBe(without);
  });
});

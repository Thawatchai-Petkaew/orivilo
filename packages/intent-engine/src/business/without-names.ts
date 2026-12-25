/**
 * `without-names-1` (ORV-370 tech notes section 3): the names code can find are taken out of a
 * person's text before it goes to a picture model, one space left in each place. A tripwire and no
 * proof: a name in Thai letters that nobody listed, a name in small letters, the first word of an
 * English sentence and a name in an offer or idea written all in capitals pass. The fixed lines of
 * the prompt hold those back. Pure.
 */

/**
 * Latin words that stay, in small letters, though they hold a capital: single words, since the
 * pattern splits at spaces and hyphens. A word that is also a well-known brand's name stays off.
 * A word added later changes the frame of a brand that holds it, so its pictures read out of date.
 */
export const EVERYDAY_WORDS: readonly string[] = [
  // Goods.
  ...`accessories apparel art bag bags bakeware balm basket bathroom bed bedding belt bike bicycle
blanket board book books bottle bouquet box bracelet brush camera candle candles cap car card
cards case ceramic ceramics chair charm cloth clothes clothing coat cosmetics cotton craft crafts
crochet cup cushion decor denim desk device dress earring earrings electronics fabric fashion
fertilizer figure flower flowers footwear frame furniture gadget gift gifts glass goods hat helmet
herb herbs hoodie instrument jacket jeans jewellery jewelry kit knit lamp lantern leather lens
linen lipstick lotion machine mask mat material mattress mirror mug necklace notebook ornament
package packaging pants paper part parts perfume phone pillow plant plants plate pot pottery print
product products ring rug sandals scarf seed seeds serum set shampoo shirt shoe shoes sneaker
sneakers silk skincare skirt soap sock socks sofa souvenir stationery sticker suit sunglasses
sunscreen supplement supplements supplies table tile tool tools towel toy toys tray uniform vase
wallet watch wear wood wool yarn`.split(/\s+/),
  // Food and drink.
  ...`almond americano avocado bacon bagel banana barbecue basil bbq bean beans beef beer berry beverage
bingsu biscuit boba bowl bread breakfast brew broth brownie bubble buffet bun burger butter cake
candy cappuccino caramel catering cheese chef chicken chili chips chocolate cider cocktail cocoa
coconut coffee cold cookie cookies crab cream crepe croissant cuisine cupcake curry custard dairy
deli dessert dim dinner dip dish donut drink drinks drip dumpling durian egg eggs espresso fish
food foods fries frozen fruit fruits gelato ginger grain grill grilled ham herbal honey hotpot ice
iced jam jelly juice latte kebab lemon lime lobster lunch macaron matcha mayo meal meat menu milk mint
mocha mochi muffin mushroom mussel noodle noodles nut nuts oat oil olive omelette pancake pasta
pastry peach peanut pepper pickle pie pizza pork porridge pudding ramen recipe rice roast roasted
roll rolls salad salmon salt sandwich sashimi sauce sausage seafood sesame shabu shake shrimp
skewer smoked smoothie snack snacks soda soft sorbet soup sourdough soy spice spices spicy squid
steak strawberry sugar sushi sweet sweets syrup taco taro tart tea toast tofu tomato topping tuna
vanilla vegetable vegetables vinegar waffle water wine wrap yakiniku yogurt`.split(/\s+/),
  // Services.
  ...`accounting advertising agency analytics app application booking bookkeeping branding care
cleaning clinic coaching consultant consulting content course courses creative dating delivery
dental design detailing development digital editing education engineering event events exchange
eyelash facial finance fitness freelance graphic grooming hosting installation insurance interior laundry lesson lessons logistics loan maintenance
makeover management marketing massage media moving nursing online painting photo photographer
photography planner planning platform plumbing printing production program recruitment rental
repair repairs research retail review security seo service services shipping software solution
solutions spa storage streaming studio styling subscription support system tailor tailoring tattoo
tech technology therapy tour tours trading training translation transport travel tutoring video waxing
web website wedding wholesale workshop writing`.split(/\s+/),
  // Trades and places.
  ...`academy apartment arcade bakery bar barber barbershop barn beach beauty bistro boutique brewery
cabin cafe café camp camping campus canteen center centre club cottage counter court coworking
creamery dentist diner district doctor factory farm farmers farming florist forest fund gallery
garage garden gym hair hall home homemade homestay hospital hostel hotel house island kindergarten
kiosk kitchen laboratory lake library lodge lounge mall market mountain museum nail nails nursery
office park parlor parlour pet pets pharmacy plaza pool pub resort restaurant river roaster
roastery room salon school sea shop shophouse space stall station store street supermarket temple
terrace theater theatre town village villa warehouse yard yoga zoo`.split(/\s+/),
  // Who it is for, and what it does.
  ...`adult adults baby bride business cat community couple customer customers diet dog exercise family
friend friends health healthy kid kids lifestyle men mom people pilates skin sleep sport sports
student students team wellness women work worker workers`.split(/\s+/),
  // Looks and qualities.
  ...`abstract aesthetic airy american antique artisan asian authentic autumn beige black bloom blue
bold botanical bright brown calm casual cheerful chic city classic clean clear cool cosy cozy
craftsman cute dark daylight dreamy earthy eco elegant european fancy fine floral fresh friendly
fun gentle gold golden gray green grey handcrafted handmade happy heritage hour industrial light
local lovely luxe luxury matte mellow metal midnight minimal minimalist modern money moody morning
natural nature neon night nordic nostalgic old organic outdoor pastel peaceful pink playful
premium pure purple quality quiet rainy raw red relaxing retro rich romantic rustic scandinavian
season seasonal silver simple slow small smart smooth spring style summer sunny sunset traditional
tropical urban vintage warm white wild winter wooden yellow young boho loft zen`.split(/\s+/),
  // Kitchens.
  ...`thai japanese chinese korean italian french indian vietnamese mexican western isan lanna halal
vegan vegetarian`.split(/\s+/),
  // Short forms.
  ...`2d 3d 4k 4x4 5g ac ai ar b2b b2c cbd cctv crm cv diy dj ev hr iot it led mc ot pc pr solar spf sme
smes tv ui uv ux vip vr wifi y2k`.split(/\s+/),
];
const EVERYDAY = new Set(EVERYDAY_WORDS);

/** A listed name has at least this many characters, spaces not counted. */
const NAME_MIN = 3;

/** Marks where a listed name stood until the capitals are judged, so no later word turns "first". */
const GAP = "\uE000";

const LATIN_CHAR = "[\\p{Script=Latin}\\p{N}\\u0300-\\u036f]";
/** A word in Latin letters, an apostrophe inside it included. */
const WORD = new RegExp(`${LATIN_CHAR}+(?:['’]${LATIN_CHAR}+)*`, "gu");
const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/]/gu, "\\$&");

/** Titles and short forms whose stop ends no sentence, so the name after one is no first word. */
const SHORT_FORMS = ["dr", "mr", "mrs", "ms", "st", "mt", "prof", "jr", "sr"];
const AFTER_SHORT_FORM = new RegExp(
  `(?<!${LATIN_CHAR})(?:${SHORT_FORMS.join("|")})\\.[\\s"'“‘([]*$`,
  "iu",
);

/**
 * Unseen characters evened out: a soft hyphen, which only marks where a word may break, goes; every
 * other control or format character becomes a space. A new line stays, since it ends a sentence.
 */
const evened = (text: string) =>
  text
    .normalize("NFC")
    .replace(/\u00ad/gu, "")
    .replace(/(?!\n)[\p{Cc}\p{Cf}]/gu, " ");

/** A listed name as a pattern: letter case and spaces ignored, Latin letters as whole words only. */
function namePattern(name: string): RegExp | null {
  const chars = [...evened(name).replace(/\s+/gu, "")];
  if (chars.length < NAME_MIN) return null;
  const body = chars.map(escape).join("\\s*");
  const latin = /\p{Script=Latin}/u.test(name);
  return new RegExp(latin ? `(?<!${LATIN_CHAR})${body}(?!${LATIN_CHAR})` : body, "giu");
}

/** True when only spaces, quotes and brackets stand between the last sentence end and here. */
const startsSentence = (before: string) =>
  /(?:^|[.!?…\n])[\s"'“‘([]*$/u.test(before) && !AFTER_SHORT_FORM.test(before);

const CAPITAL = /[\p{Lu}\p{Lt}]/u;

/** No Thai, two words of two characters or more that hold a letter, and a capital in each. */
function isAllCapitalised(text: string): boolean {
  if (/\p{Script=Thai}/u.test(text)) return false;
  const longer = (text.match(WORD) ?? []).filter((w) => [...w].length > 1 && /\p{L}/u.test(w));
  return longer.length > 1 && longer.every((w) => CAPITAL.test(w));
}

/** Rule 2, one word at a time. */
function withoutCapitalWords(text: string): string {
  const noThai = !/\p{Script=Thai}/u.test(text);
  return text.replace(WORD, (found: string, offset: number, whole: string) => {
    if (!CAPITAL.test(found)) return found;
    const small = found.toLowerCase();
    if ([...found].length === 1 || EVERYDAY.has(small)) return small;
    const onlyFirst = /^[\p{Lu}\p{Lt}][^\p{Lu}\p{Lt}]*$/u.test(found);
    if (noThai && onlyFirst && startsSentence(whole.slice(0, offset))) return found;
    return " ";
  });
}

/**
 * `whole` is for the offer and the core idea: there capitals can be a way of writing, so such a text
 * goes on whole in small letters, and one that rule 2 would empty goes on after the listed names
 * alone. Never for a typed look or a linked text, where a name would pass.
 */
export function withoutNames(
  text: string,
  names: readonly string[],
  { whole = false }: { whole?: boolean } = {},
): string {
  let listed = evened(text);
  // The longest first, so a name that holds another goes whole.
  for (const name of [...names].sort((a, b) => b.length - a.length)) {
    const pattern = namePattern(name);
    if (pattern !== null) listed = listed.replace(pattern, GAP);
  }
  const small = () => listed.toLowerCase().replaceAll(GAP, " ");
  if (whole && isAllCapitalised(listed)) return small();
  const out = withoutCapitalWords(listed).replaceAll(GAP, " ");
  return whole && !/[\p{L}\p{N}]/u.test(out) ? small() : out;
}

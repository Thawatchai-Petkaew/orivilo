import { describe, expect, it } from "vitest";
import { EVERYDAY_WORDS, withoutNames } from "./without-names";

// `without-names-1` (ORV-370 tech notes section 3). A tripwire, no proof: the last block lists
// what passes. A name that is taken out leaves one space in its place.

describe("rule 1: a name on the competitors list", () => {
  it.each([
    ["a Thai name, inside a run of Thai", "ร้านกาแฟนกฮูกสามตาหอม", ["นกฮูกสามตา"], "ร้านกาแฟ หอม"],
    ["a Latin name, letter case ignored", "like cafe amazon here", ["CAFE AMAZON"], "like   here"],
    [
      "a Latin name, its spaces ignored in the text",
      "like cafeamazon here",
      ["cafe amazon"],
      "like   here",
    ],
    [
      "a Latin name, its spaces ignored in the list",
      "like cafe  amazon here",
      ["cafeamazon"],
      "like   here",
    ],
    ["a name of three characters", "the abc shop", ["abc"], "the   shop"],
    ["a name with a sign of a pattern", "a c++ class", ["c++"], "a   class"],
    ["a Latin name beside Thai letters", "ร้านmalee อร่อย", ["malee"], "ร้าน  อร่อย"],
    ["a name split by a zero width space", "แบบนกฮูก\u200bสามตา", ["นกฮูกสามตา"], "แบบ "],
    ["a listed name that holds a zero width space", "แบบนกฮูกสามตา", ["นกฮูก\u200bสามตา"], "แบบ "],
    ["a name split by a soft hyphen", "like mal\u00adee here", ["malee"], "like   here"],
    ["a listed name that holds a soft hyphen", "like malee here", ["mal\u00adee"], "like   here"],
    ["a name split by a control character", "แบบนกฮูก\u0007สามตา", ["นกฮูกสามตา"], "แบบ "],
  ])("takes out %s", (_name, text, names, expected) => {
    expect(withoutNames(text, names)).toBe(expected);
  });

  it.each([
    ["a name of two characters", "the ab shop", ["ab"]],
    ["two characters and a space", "the a b shop", ["a b"]],
    ["a Latin name inside a longer word", "the breadshop", ["bread"]],
    ["a Latin name before a digit", "the abc1 room", ["abc"]],
    ["a Latin name at the end of a longer word", "the shortbread", ["bread"]],
  ])("keeps %s", (_name, text, names) => {
    expect(withoutNames(text, names)).toBe(text);
  });
});

describe("rule 2: a word in Latin letters that holds a capital", () => {
  it.each([
    ["in the middle of an English sentence", "we love Starbucks here", "we love   here"],
    ["with a capital inside", "my iPhone case", "my   case"],
    ["all capitals", "made with IKEA parts", "made with   parts"],
    ["with an apostrophe", "like McDonald's does", "like   does"],
    ["with a digit", "near the 7Eleven door", "near the   door"],
    ["first word with two capitals", "IKEA style tables", "  style tables"],
    ["first word of a text with Thai", "Starbucks สาขาใกล้บ้าน", "  สาขาใกล้บ้าน"],
    ["inside Thai letters", "กาแฟแบบStarbucksแท้", "กาแฟแบบ แท้"],
    ["a capital with a mark", "near Éclair road", "near   road"],
    ["after a title and its stop", "a clinic by Dr. Somchai", "a clinic by  .  "],
    ["after St. and its stop", "shoes like those of St. Laurent", "shoes like those of  .  "],
    ["split by a soft hyphen", "we love Star\u00adbucks here", "we love   here"],
  ])("takes out a word %s", (_name, text, expected) => {
    expect(withoutNames(text, [])).toBe(expected);
  });

  it.each([
    [
      "an everyday word, put in small letters",
      "the Thai BAKERY, Loft style",
      "the thai bakery, loft style",
    ],
    [
      "a single letter, put in small letters",
      "when I bake a T-shirt in size L",
      "when i bake a t-shirt in size l",
    ],
    ["the first word of a text with no Thai", "Kanom at your door", "Kanom at your door"],
    [
      "the first word of each sentence",
      "Daily. Come early! Why not? Stay",
      "Daily. Come early! Why not? Stay",
    ],
    ["the first word of a line, after a quote", 'one\n"Kanom" bread', 'one\n"Kanom" bread'],
    ["an everyday word that opens a sentence", "Bicycle repair", "bicycle repair"],
    ["what is sold, in a Thai answer", "รับทำ Bookkeeping", "รับทำ bookkeeping"],
    [
      "the product words of a Thai answer",
      "ร้านขาย Matcha Latte และ Skincare",
      "ร้านขาย matcha latte และ skincare",
    ],
    [
      "the short forms of a Thai answer",
      "รับทำ SEO, CCTV, 3D, LED, Y2K",
      "รับทำ seo, cctv, 3d, led, y2k",
    ],
    ["the words of a look", "Golden Hour, OLD MONEY", "golden hour, old money"],
    ["a word in small letters", "we love starbucks", "we love starbucks"],
  ])("keeps %s", (_name, text, expected) => {
    expect(withoutNames(text, [])).toBe(expected);
  });

  it("does not make a new first word of the word after a listed name", () => {
    expect(withoutNames("Acme Somchai bread", ["acme"])).toBe("    bread");
  });
});

describe("the short forms whose stop ends no sentence", () => {
  it.each(["Dr", "Mr", "Mrs", "Ms", "St", "Mt", "Prof", "Jr", "Sr"])("%s.", (form) => {
    expect(withoutNames(`Ask ${form}. Somchai`, [])).not.toContain("Somchai");
  });
});

describe("rule 3: capitals as a way of writing, in the offer and the core idea", () => {
  const whole = (text: string, names: string[] = []) => withoutNames(text, names, { whole: true });

  it.each([
    ["title case", "Ice Cream Shop", "ice cream shop"],
    ["all capitals", "WEDDING PHOTOGRAPHY", "wedding photography"],
    ["words on no list", "Kombucha Brewery", "kombucha brewery"],
    ["a single small letter beside them", "Kombucha x Brewery", "kombucha x brewery"],
    ["a number beside them", "Kombucha 24 Brewery", "kombucha 24 brewery"],
    ["a longer word of two letters", "Kombucha Qi", "kombucha qi"],
  ])("goes on whole in small letters: %s", (_name, text, expected) => {
    expect(whole(text)).toBe(expected);
  });

  it("still takes the listed names out", () => {
    expect(whole("Kombucha Like Acme", ["acme"])).toBe("kombucha like  ");
  });

  it.each([
    ["one longer word has no capital", "Kombucha like Starbucks", "Kombucha like  "],
    ["there is one longer word alone", "Zumba x", "Zumba x"],
    ["there is Thai in the text", "แบบ Wes Anderson", "แบบ    "],
  ])("does not hold when %s", (_name, text, expected) => {
    expect(whole(text)).toBe(expected);
  });

  it("does not hold for a typed look or a linked text", () => {
    expect(withoutNames("แบบ Wes Anderson", [])).toBe("แบบ    ");
    expect(withoutNames("Wes Anderson", [])).toBe("Wes  ");
  });
});

describe("rule 4: an offer or a core idea never comes out empty", () => {
  const whole = (text: string, names: string[] = []) => withoutNames(text, names, { whole: true });

  it.each([
    ["one word in capitals", "KOMBUCHA", "kombucha"],
    ["one word with a capital inside", "CrossFit", "crossfit"],
    ["a single letter and a capital word stay as rule 2 has them", "a CrossFit.", "a  ."],
    ["capital words and signs alone", "KOMBUCHA!", "kombucha!"],
  ])("goes on after rule 1 alone, in small letters: %s", (_name, text, expected) => {
    expect(whole(text)).toBe(expected);
  });

  it("stays empty of a listed name", () => {
    expect(whole("KOMBUCHA Acme", ["acme"])).toBe("kombucha  ");
    expect(whole("Acme", ["acme"])).toBe(" ");
  });

  it("does not hold for a typed look or a linked text", () => {
    expect(withoutNames("KOMBUCHA", [])).toBe(" ");
  });
});

describe("the everyday words", () => {
  it("is this closed list, in its order", () => {
    expect([...EVERYDAY_WORDS]).toEqual(
      `accessories apparel art bag bags bakeware balm basket bathroom bed bedding belt bike bicycle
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
wallet watch wear wood wool yarn almond americano avocado bacon bagel banana barbecue
basil bbq bean beans beef beer berry beverage bingsu biscuit boba bowl bread breakfast brew broth
brownie bubble buffet bun burger butter cake candy cappuccino caramel catering cheese chef chicken
chili chips chocolate cider cocktail cocoa coconut coffee cold cookie cookies crab cream crepe
croissant cuisine cupcake curry custard dairy deli dessert dim dinner dip dish donut drink drinks
drip dumpling durian egg eggs espresso fish food foods fries frozen fruit fruits gelato ginger
grain grill grilled ham herbal honey hotpot ice iced jam jelly juice latte kebab lemon lime lobster
lunch macaron matcha mayo meal meat menu milk mint mocha mochi muffin mushroom mussel noodle
noodles nut nuts oat oil olive omelette pancake pasta pastry peach peanut pepper pickle pie pizza
pork porridge pudding ramen recipe rice roast roasted roll rolls salad salmon salt sandwich
sashimi sauce sausage seafood sesame shabu shake shrimp skewer smoked smoothie snack snacks soda
soft sorbet soup sourdough soy spice spices spicy squid steak strawberry sugar sushi sweet sweets
syrup taco taro tart tea toast tofu tomato topping tuna vanilla vegetable vegetables vinegar
waffle water wine wrap yakiniku yogurt accounting advertising agency analytics app application
booking bookkeeping branding care cleaning clinic coaching consultant consulting content course
courses creative dating delivery dental design detailing development digital editing education
engineering event events exchange eyelash facial finance fitness freelance graphic grooming hosting
installation insurance interior laundry lesson lessons logistics loan maintenance makeover management marketing massage media moving
nursing online painting photo photographer photography planner planning platform plumbing printing
production program recruitment rental repair repairs research retail review security seo service
services shipping software solution solutions spa storage streaming studio styling subscription
support system tailor tailoring tattoo tech technology therapy tour tours trading training
translation transport travel tutoring video waxing web website wedding wholesale workshop writing academy
apartment arcade bakery bar barber barbershop barn beach beauty bistro boutique brewery cabin cafe
café camp camping campus canteen center centre club cottage counter court coworking creamery
dentist diner district doctor factory farm farmers farming florist forest fund gallery garage
garden gym hair hall home homemade homestay hospital hostel hotel house island kindergarten kiosk
kitchen laboratory lake library lodge lounge mall market mountain museum nail nails nursery office
park parlor parlour pet pets pharmacy plaza pool pub resort restaurant river roaster roastery room
salon school sea shop shophouse space stall station store street supermarket temple terrace
theater theatre town village villa warehouse yard yoga zoo adult adults baby bride business cat
community couple customer customers diet dog exercise family friend friends health healthy kid
kids lifestyle men mom people pilates skin sleep sport sports student students team wellness women
work worker workers abstract aesthetic airy american antique artisan asian authentic autumn beige
black bloom blue bold botanical bright brown calm casual cheerful chic city classic clean clear
cool cosy cozy craftsman cute dark daylight dreamy earthy eco elegant european fancy fine floral
fresh friendly fun gentle gold golden gray green grey handcrafted handmade happy heritage hour
industrial light local lovely luxe luxury matte mellow metal midnight minimal minimalist modern
money moody morning natural nature neon night nordic nostalgic old organic outdoor pastel peaceful
pink playful premium pure purple quality quiet rainy raw red relaxing retro rich romantic rustic
scandinavian season seasonal silver simple slow small smart smooth spring style summer sunny
sunset traditional tropical urban vintage warm white wild winter wooden yellow young boho loft zen
thai japanese chinese korean italian french indian vietnamese mexican western isan lanna halal
vegan vegetarian 2d 3d 4k 4x4 5g ac ai ar b2b b2c cbd cctv crm cv diy dj ev hr iot it led mc ot pc
pr solar spf sme smes tv ui uv ux vip vr wifi y2k`.split(/\s+/),
    );
  });

  it("is a closed list of some hundreds of single words, none twice", () => {
    expect(EVERYDAY_WORDS.length).toBeGreaterThan(300);
    expect(new Set(EVERYDAY_WORDS).size).toBe(EVERYDAY_WORDS.length);
    for (const word of EVERYDAY_WORDS) expect(word).toMatch(/^[a-z0-9é]{2,}$/);
  });

  it.each(
    "ice cream burger matcha latte skincare website application denim jacket grooming home golden hour old money wedding solar led seo cctv 3d y2k shirt bookkeeping graphic eyelash facial waxing supplement supplements sunscreen souvenir sneaker sneakers crochet detailing".split(
      " ",
    ),
  )("holds %s", (word) => {
    expect(EVERYDAY_WORDS).toContain(word);
  });

  it.each("apple target shell amazon mango orange boots coach next gap lotus".split(" "))(
    "leaves off %s, a well-known brand's name",
    (word) => {
      expect(EVERYDAY_WORDS).not.toContain(word);
    },
  );
});

describe("two listed names, one inside the other", () => {
  it("takes the longer out first, so none of it is left", () => {
    expect(withoutNames("at doi chaang farm", ["doi chaang", "doi chaang farm"])).toBe("at  ");
  });
});

describe("what passes, by the rule's own limits", () => {
  it.each([
    ["a name in Thai letters that nobody listed", "ขนมปังแบบร้านนกฮูกสามตา"],
    ["a name in small letters", "like starbucks"],
    ["the first word of an English sentence", "Starbucks is near"],
    ["the brand's own name, an everyday word", "Loft bakery"],
  ])("%s", (_name, text) => {
    expect(withoutNames(text, []).toLowerCase()).toBe(text.toLowerCase());
  });
});

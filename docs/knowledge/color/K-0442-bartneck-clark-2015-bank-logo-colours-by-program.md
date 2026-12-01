---
id: K-0442
topic: color
claim: "Bartneck and Clark (2015, Color Research and Application), read in the authors' preprint on their site, measured logo colours semi-automatically (vector logos rasterised, colours merged with their nearest neighbour in RGB, the rest grouped by a person with the tools), applied the method to one category, the logos of 20 leading financial institutions ranked by the Bankers Almanac, and report an eight-colour model in which black was the most popular colour, followed by dark blue, red and green, but the pages read do not settle whether that ranking describes the 20 bank logos or all logos (the text says the model represents 'the selected logos', the captions of Table 6 and Figure 16 say 'all logos'); the category is the authors' own pick with no mapping to ISIC Rev.4, the 7573-logo overview is not split by category, and the data file is under a Creative Commons NonCommercial licence, so principles only"
source: "https://bartneck.de/publications/2015/colorAnalysisBrandLogos/ (C. Bartneck and A. Clark, Semi-Automatic Color Analysis For Brand Logos, Color Research and Application 40(1) 72-84, 2015, DOI 10.1002/col.21853; the authors' page with the preprint text dated January 27, 2014, and the data file's licence)"
retrieved: 2026-12-01
confidence: 0.7
applies_to: [ORV-315, ORV-316]
license: own-words
---

## Evidence

Research. A peer-reviewed article read in the preprint text on the first author's site on 2026-12-01, in four passes, through a fetch tool that quoted sentences on request; the publisher's version was not read. Confidence 0.7: one source read in its own text, with the sample and the method stated, held at 0.7 and not 0.8 because the page leaves open which set of logos its colour shares describe (see "Open point" below), and because the category sample is 20 logos.

### Licence of the data

- "The complete software, flags and color data is available in this zip file."
- "You may use it under the Creative Commons Attribution-NonCommercial license."

The page names the licence but not its version. By its name the licence asks for attribution and bars commercial use; it is not on the README list, so nothing from this source may be copied as data, and the entry holds principles in our own words with short quotes and no table of values (`scale-licence-1`, `license: own-words`). The zip file itself was not opened.

### Sample

- **Overview:** "To gain a first overview of the colors used in brand logos we acquired 7573 logos of international brands." Their source and whether they were sorted by industry are not stated in the pages read.
- **The category:** "we arbitrarily selected financial institutions as the target market." "We selected 20 leading financial institutes based on their ranking in the Bankers Almanac." "We acquired their vector format logos from Wikipedia."
- **Country:** not stated in the pages read. The page relates colour to "the assets for each bank held in the USA", which does not state where the banks are based.
- **Year of data collection:** not stated in the pages read. The preprint is dated January 27, 2014; the article is in the 2015 volume.

### Method

- **By a program, then a person:** "The RSVG library was used for conversion from the vector image to a raster image", with anti-aliasing switched off. Starting from the colours with the fewest pixels, each colour was merged "with its nearest neighbor in RGB space if the distance was below a defined threshold", but "there was no single threshold value which worked well for all images", and "several tools were developed to aid the user when performing the manual tasks."
- **Colour classes:** "From the processing stage we were able to obtain an eight-color model to represent the selected logos." The fetch tool read the eight as black, dark blue, gray, green, light blue, red, white and yellow-green. How the classes were named is not stated in the pages read.

### Category scheme and ISIC Rev.4

The category is "financial institutions", picked by the authors, with the 20 logos taken by rank in the Bankers Almanac. The source uses no classification scheme and states no mapping to ISIC Rev.4; this entry draws none.

### Counts or shares

- "Black was the most popular color, followed by dark blue, red and green."
- The fetch tool read Table 6, "The RGB values of the 8 colors and their proportional usage in all logos", with black at 34.39 percent of area. The other values are not copied here (`scale-licence-1`).
- For the overview set: "62% of the logos had only two colors and 22% had three colors."

### Open point

The sentence on the eight-colour model says it represents "the selected logos" (the 20 banks), while the captions of Table 6 and Figure 16 say "all logos". The pages read do not settle which set the shares describe.

A fourth pass, made for this open point, found the sentences around the ranking. Before it: "Figure 16 shows the result of our analysis and table 6 shows the occurrence for each of the eight colors." After it: "Ten out of twenty logos analyzed used only two colors, excluding the background color of the paper." The caption of Table 5 reads "The RGB values of the eight-color model for the banking logo dataset". By our reading these lean toward the 20 banks, but no sentence read states which set the shares of Table 6 and Figure 16 were computed from, and those captions still say "all logos", so the point stays open.

### Limits the authors state

- "Our system works best with graphics that have only a limited number of colors."
- "We also need to mention again that we did not take any cultural or historical values into consideration."
- On the one link to bank size: "the only nearly significant correlation existed between the color red and the size of a companys assets", and "We need to emphasize that this is only a correlation and it does not imply a causal relationship."

## Why it matters for ORIVILO

Answers ORV-315 question C1. Our reading, not the study's and not carried at the entry's confidence: it is the one source read in this task that states a repeatable program method for measuring logo colour (rasterise, merge near colours, group into a few named classes), shown on one category of 20 logos; it gives a method a lineup audit could follow, not a category norm to reuse.

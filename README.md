# Fraction Fun

fractionfun.org

Fraction practice that a teacher makes as **activities** and shares with students as links, laid out and organised like Digit Drills. There are two kinds of activity. **Fraction of a whole** finds a fraction of a number by cutting a donut (or a pizza, a cookie…) into equal groups and sharing sprinkles onto it. **Multiplying fractions** multiplies two fractions on an area model: shaded cards, a see-through overlay slid onto each, and the cells counted. See `GLOSSARY.md` for the words we use and `docs/adr/` for the decisions behind them (ADR 0003 for the activities).

## Pages

- `/` **Home**: the teacher's activities, saved in this browser, newest first. New activity picks a kind and opens it in the editor; each card's ⋯ menu opens it, copies its student link or deletes it.
- `/edit/:id` **Editor**: the title, the problem settings, the problems, the item (or the card and overlay colours) and the mode, with Try it and Copy student link. Every change saves as it happens.
- `/activity?a=…` the **student page**: the problem set, one problem after another, then an end screen.
- `/settings` (backup and restore), `/about` and `/privacy`.

It's one Vite single-page app: `src/lib/route.ts` picks the page from the address, links between pages load afresh, and `vercel.json` rewrites each path to `index.html` (Vite's dev and preview servers already fall back to it).

## Making an activity

A Fraction of a whole activity's problems come from its problem settings: a **Denominator** range (2–12, 2–6 to start), a **Whole** range (up to 60, up to 30 to start; only wholes that split evenly are used), **Unit fractions only**, and **How many** (5 to start, up to 20). Changing a setting or pressing New problems makes a new set, asking first if a problem was changed by hand. Any problem can be typed over; one that isn't a problem yet is flagged in place, with nearby wholes that split evenly, and there's no student link until it's fixed.

A Multiplying fractions activity's problems come from a **Card denominator** and an **Overlay denominator** range (1–12, 2–6 to start), **Unit fractions only**, **Mixed numbers** (the cards become a mixed number, with **Whole cards** 1–3; card denominator 1 makes whole numbers such as 3) and **How many**. With Mixed numbers on, the mixed number is written first or second at random. A row is typed as two factors, each `2/3`, `2 1/3` or `3` (`1` reads as 1/1); only one may be a mixed or whole number, and a fraction more than one is offered back as a mixed number. Instead of an item it has a **card colour** and an **overlay colour** (blue and yellow to start); the overlap's colour is the two multiplied, as a see-through sheet mixes them.

Either kind of activity also has an optional title, an **item** (one food for every problem, or **Mixed**: donut, pizza, cookie, cake, watermelon, cheese in turn), a **mode** (Interactive, or Watch: each press of the step's button plays that step), and **Randomize per student**, which gives each student a fresh set of the same size from the settings.

## The student link

The link carries the whole activity in one `?a=` param (`src/lib/activity.ts`): JSON with short keys, compressed, lightly scrambled and base64url-encoded behind a format letter and version (`F1…`). A kind letter (`t: "m"` for Multiplying fractions) says which kind it is; Fraction of a whole has none, so links made before there were two kinds still read the same. There's no server: activities live in the teacher's browser and nothing a student does is sent anywhere. Later versions must keep reading older links.

While a problem set is worked the app adds `p=` (which problem, from 1) and `step=` to the address, so the browser's Back button steps back and a reload returns to the same problem; with Randomize per student it adds `s=`, the seed the student's set was made from. Shared links shouldn't include them.

Old one-problem links still work, because they're pasted in Google Classroom: `/?n=3&d=4&of=24&item=pizza&mode=watch` opens as an activity of that one problem. `/teacher` goes to Home.

## Student steps

### Fraction of a whole

1. **Question**: the problem fills the screen. **Start!**
2. **Groups**: −/+ previews the cut lines. **Chop!**
3. **Sprinkles**: each + throws a sprinkle onto the next group in turn. **Share!**
4. **Count**: the view zooms into one group and the student taps each sprinkle to count it. **Done!**
5. **Pick**: tap the groups you need, starting from none. **Keep!**
6. **Answer**: the equation, plus "2 groups of 5 → 2 × 5 = 10". **Next!** goes on to the next problem, or the end screen after the last.

A wrong confirm makes the donut wobble and shows a hint. The hints get more direct each try.

### Multiplying fractions

For 2 1/3 × 3/4 (the mixed number is always the cards, whichever side it's written on):

1. **Question**. **Start!**
2. **Cards** (mixed and whole numbers only): −/+ lays out cards, one per whole and one for the fraction part. **Lay out!** The whole cards fill in.
3. **Card strips**: −/+ previews the strips on every card. **Cut!**
4. **Card shade** (not for a whole number): tap strips on the last card. **Shade!**
5. **Overlay strips**: the camera pans right to the see-through overlay, which lies beside the cards; −/+ for its vertical strips. **Cut!**
6. **Overlay shade**: tap its strips. **Shade!**
7. **Slide**: the camera zooms out to show the cards and the overlay together. **Slide!** brings them together in the middle: the cards move right as a copy of the overlay comes left onto each card in turn.
8. **Count all**: type how many cells make one card into the box. Typing every card's cells gets "A whole is one card." **Done!** (or Enter)
9. **Count overlap**: tap overlap cells to select them (tap again to unselect), or drag across a block of them to select every overlap cell inside it. Other cells can't be selected. **Done!** appears once every overlap cell, across every card, is selected.
10. **Answer**: 2 1/3 × 3/4 = 7/3 × 3/4 = 21/12 = 1 9/12, with 7 × 3 = 21 and 3 × 4 = 12. Nothing is simplified. **Next!**

The cards and the overlay lie side by side on one stage, and each step points a camera at part of it (the `VIEWS` table in `ProductProblem.svelte`); the cards are laid out to fit the screen (two by two on a phone). The same hints, Watch mode and Back button work as in Fraction of a whole; Watch mode types the count, and drags across each card's overlap in turn.

## Development

```bash
npm install
npm run dev
npm test        # logic: activities and links, problem settings, backup, dealing, steps, hints, throws, products
npm run check
npm run build
```

Sound effects are all CC0, mostly from Kenney (see `public/sounds/CREDITS.md`). The −/+ notes are synthesised in the browser.

Cloudflare Web Analytics loads in production builds, using the fractionfun.org token in `src/main.ts` (or `VITE_CF_BEACON` if set).

## License

Apache License 2.0. See `LICENSE`. Sound effects keep their own CC0 licences (`public/sounds/CREDITS.md`).

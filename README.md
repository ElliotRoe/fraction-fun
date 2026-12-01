# Fraction Fun

fractionfun.org

Fraction practice that a teacher makes as **activities** and shares with students as links, laid out and organised like Digit Drills. The first kind of activity, **Fraction of a whole**, finds a fraction of a number by cutting a donut (or a pizza, a cookie…) into equal groups and sharing sprinkles onto it. See `GLOSSARY.md` for the words we use and `docs/adr/` for the decisions behind them (ADR 0003 for the activities).

## Pages

- `/` **Home**: the teacher's activities, saved in this browser, newest first. New activity picks a kind and opens it in the editor; each card's ⋯ menu opens it, copies its student link or deletes it.
- `/edit/:id` **Editor**: the title, the problem settings, the problems, the item and the mode, with Try it and Copy student link. Every change saves as it happens.
- `/activity?a=…` the **student page**: the problem set, one problem after another, then an end screen.
- `/settings` (backup and restore), `/about` and `/privacy`.

It's one Vite single-page app: `src/lib/route.ts` picks the page from the address, links between pages load afresh, and `vercel.json` rewrites each path to `index.html` (Vite's dev and preview servers already fall back to it).

## Making an activity

A Fraction of a whole activity's problems come from its problem settings: a **Denominator** range (2–12, 2–6 to start), a **Whole** range (up to 60, up to 30 to start; only wholes that split evenly are used), **Unit fractions only**, and **How many** (5 to start, up to 20). Changing a setting or pressing New problems makes a new set, asking first if a problem was changed by hand. Any problem can be typed over; one that isn't a problem yet is flagged in place, with nearby wholes that split evenly, and there's no student link until it's fixed.

The activity also has an optional title, an **item** (one food for every problem, or **Mixed**: donut, pizza, cookie, cake, watermelon, cheese in turn), a **mode** (Interactive, or Watch: each press of the step's button plays that step), and **Randomize per student**, which gives each student a fresh set of the same size from the settings.

## The student link

The link carries the whole activity in one `?a=` param (`src/lib/activity.ts`): JSON with short keys, compressed, lightly scrambled and base64url-encoded behind a format letter and version (`F1…`). There's no server: activities live in the teacher's browser and nothing a student does is sent anywhere. Later versions must keep reading older links.

While a problem set is worked the app adds `p=` (which problem, from 1) and `step=` to the address, so the browser's Back button steps back and a reload returns to the same problem; with Randomize per student it adds `s=`, the seed the student's set was made from. Shared links shouldn't include them.

Old one-problem links still work, because they're pasted in Google Classroom: `/?n=3&d=4&of=24&item=pizza&mode=watch` opens as an activity of that one problem. `/teacher` goes to Home.

## Student steps

1. **Question**: the problem fills the screen. **Start!**
2. **Groups**: −/+ previews the cut lines. **Chop!**
3. **Sprinkles**: each + throws a sprinkle onto the next group in turn. **Share!**
4. **Count**: the view zooms into one group and the student taps each sprinkle to count it. **Done!**
5. **Pick**: tap the groups you need, starting from none. **Keep!**
6. **Answer**: the equation, plus "2 groups of 5 → 2 × 5 = 10". **Next!** goes on to the next problem, or the end screen after the last.

A wrong confirm makes the donut wobble and shows a hint. The hints get more direct each try.

## Development

```bash
npm install
npm run dev
npm test        # logic: activities and links, problem settings, backup, dealing, steps, hints, throws
npm run check
npm run build
```

Sound effects are all CC0, mostly from Kenney (see `public/sounds/CREDITS.md`). The −/+ notes are synthesised in the browser.

Cloudflare Web Analytics loads in production builds, using the fractionfun.org token in `src/main.ts` (or `VITE_CF_BEACON` if set).

## License

Apache License 2.0. See `LICENSE`. Sound effects keep their own CC0 licences (`public/sounds/CREDITS.md`).

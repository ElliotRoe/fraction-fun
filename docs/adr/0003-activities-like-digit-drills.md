# Fraction Fun becomes a site of activities, built the way Digit Drills is

Fraction Fun started as one activity where one link was one problem (`?n=1&d=4&of=20`). It now takes the same structure as Digit Drills, though none of Digit Drills' activities: a teacher makes an **Activity** of one **Kind** on the home page, its problems made from problem settings and editable by hand, and shares it as a student link. The first kind, **Fraction of a whole**, is the original activity. The site keeps the name Fraction Fun, because every kind is fraction practice.

We also copy Digit Drills' storage model (its ADR 0003, "The link is the activity"). There's no server. Activities are kept in the teacher's browser, with backup and restore on a Settings page. The student link carries the whole activity in one `?a=` param: JSON with short keys, compressed, lightly scrambled, and base64url-encoded behind a kind letter and a format version. Later versions must keep reading older links, and the teacher gets no results back.

We stay a Vite single-page app with a small router and Vercel rewrites rather than moving to SvelteKit as Digit Drills did. The pages match Digit Drills': `/` (home), `/edit/:id`, `/activity`, Settings, About and Privacy.

## Consequences

- Links already pasted into Google Classroom must keep working (see ADR 0002). A `/` link carrying `n`, `d`, `of`, `item` or `mode` opens the student page as an activity of one problem, and `/teacher` goes to `/`.
- A problem set has no score, unlike Digit Drills, because hints keep a student on a step until it's right. There's progress ("Problem 3 of 5") and an end screen.
- There's no activity code, since there's no printing. If printing comes, an activity code is one more field in the link.

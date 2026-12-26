# For agents

Skills, games and test footage for *Wild Wild School*. This repository is public.

## Where things are

- `skills/<name>/SKILL.md`: five skills. Read the one you need before running its scripts.
- `games/hop`, `games/flight`: two browser games in plain files, no build. See `games/README.md`.
- `demo/`: the pictures and clips the README shows.
- `skills/kiddo-continuity/references/bible.md`: what each character looks like. It wins any argument.

```bash
python3 -m http.server 8000 --directory games
```

Then open `/hop/` or `/flight/`. They need WebGL 2.

## Rules

1. Hoppy has one ear up and one ear down, always. If a look loses that, the look is wrong.
2. The two games share engine files as **copies**. Change one, change the other.
3. No contracts, unreleased episodes, private messages or keys. Pushed files stay in the history.
4. No file over 50 MB.
5. Work on a branch, and add a line to `CHANGELOG.md`.

## Going live

The site is the `gh-pages` branch, **not** `main`. Merging a change to `games/` doesn't publish it: the games have to be copied to `gh-pages` as well. That branch also holds a front page and two card pictures that aren't on `main`, so add to it and never replace it.

## Done means

You ran what you changed on one real shot or one real game, looked at it at phone size, and the console was clean.

---
name: kiddo-continuity
description: Check a Wild Wild School episode for set, prop, costume and cast errors, loudness and flashing before it ships, and write clip prompts that prevent those errors. Use when an episode is exported, when clips are about to be generated or joined, or when someone asks why a scene feels off.
---

# Keep the school the same school

Errors cluster where one generated clip meets the next. Check there first.

## After export

```bash
python3 scripts/qc.py episode.mov --out report
```

It takes about a minute for a two-minute episode. Then:

1. Open `episode-joins.jpg`. The left picture is the last moment before each join, the right is the first moment after.
2. For each pair, compare: room, wall, window, tap, box, bag, costume, number of characters, time of day.
3. Decide for each change: did the story cause it? If not, it is an error.
4. Scrub the rest once and **count the cast** in every wide shot, back views included. The script cannot see a duplicate.
5. Read the numbers against this table.

| Number | Aim | If it is off |
|---|---|---|
| Loudness | About -14 LUFS for YouTube, and equal across episodes | Raise the mix with a limiter. Peaks at or under -1 dB |
| Average shot | 3.5 to 5 s for this show | Hold faces longer, not shorter |
| Orange share | Under 50% indoors | Cool the wall, or cut to a window |
| Worst second, flashes | 3 or fewer | Watch that second. Big movement can trigger it. If it is a real flicker, send the shot for a proper photosensitivity test |

The flash number is a first screen. It does not replace a certified test.

## Fixes, cheapest first

1. Cut away for a second to hide the jump: a reaction, a prop, a window.
2. Show the change on screen. If the box becomes a chest, let Hoppy swap it.
3. Turn the shot after the join into a look change with `kiddo-restyle`.
4. Regenerate only the second clip, starting from the last frame of the first.

## Before generating

Paste the cast, set and prop blocks from [references/bible.md](references/bible.md) into **every** clip prompt, word for word. Then add this:

```text
CONTINUES FROM: the last frame of the previous clip (attach it)
ROOM: <one set name from the bible>
IN FRAME: <each character once, with a count: "exactly four characters">
PROPS CARRIED OVER: <each prop, its colour, where it is, who holds it>
TIME: <morning, noon or late afternoon>
CHANGES IN THIS CLIP: <only what the story changes>
```

If a prop is not listed under CHANGES, it must look the same at the end as it did at the start.

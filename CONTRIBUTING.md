# 🤝 Working in this repository

## 🌿 Branches

- `main` is what people clone and present. Keep it working at all times.
- Start each piece of work on its own branch, taken from the latest `main`.
- Name the branch after the work:

| Kind of work | Branch name |
|---|---|
| A game or interactive piece | `games` or `games/<name>` |
| A new look | `look/<name>` |
| A character model or rig | `cast/<name>` |
| A shot or a scene | `shot/<episode>-<scene>` |
| A repair | `fix/<what>` |

```bash
git switch main && git pull && git switch -c look/watercolour
```

Merge it into `main` once the checks below pass, then delete the branch.

## ✅ Before you merge

1. Run the script you changed on one real shot.
2. Look at the result at phone size. Eyes and mouths must stay readable.
3. Compare each character with its Blender model and the [show bible](skills/kiddo-continuity/references/bible.md).
4. If you added a picture or clip to the README, open the page on GitHub and check that it loads.
5. Add a line to [CHANGELOG.md](CHANGELOG.md).

## 📦 File sizes

GitHub refuses any file over 100 MB and warns above 50 MB. Keep clips short, and export previews at half size. Leave full episodes in Drive.

## 🔒 This repository is public

Do not commit investor or business documents, contracts, unreleased episodes, private messages, personal contact details, passwords or keys. A file that has been pushed stays in the history even after you delete it.

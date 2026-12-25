# All 32 looks

Every style in the source atlas is here, under its original number, so nothing is missed. Each one runs in code today: use the name or the number with `kiddo-restyle`.

```bash
python3 scripts/restyle.py episode.mov out.mp4 --look jewel --start 15 --dur 3
python3 scripts/restyle.py episode.mov out.mp4 --look 213 --start 15 --dur 3
```

**What the code can and cannot do.** It changes colour, line, texture and light on a finished shot. It does not rebuild the models, so `felt` and `clay` are surfaces, not real puppets. For a truly new picture in a style, use the prompt.

To write a full prompt, join the look prompt, the cast block from `kiddo-continuity/references/bible.md` and one action. Then add: "16:9, one image, no text". We have not tested the prompts.

🌙 marks a look that is dark, cool or busy. Keep it short, keep eyes bright, and do not use it for under-threes.

## Volume one: 101 to 113

| No. | `--look` | Best for | How the code does it |
|---|---|---|---|
| 101 | `pencil` | Posters, thumbnails, a character on their own | Set turns to bare paper, six values, pencil hatching in the shadows |
| 102 | `felt` | Holiday specials, cosy scenes | Teal wall, outlines frayed by two pixels, 9,000 printed fibres lit from the left |
| 103 | `clay` | Food gags, squash and stretch, transformations | Pale blue wall, seven values, sculpted edges and thumb dents |
| 104 | `natural` | Nature facts, calm openings | Muted wall, lower colour, warm light, fine film grain |
| 105 | `biolume` 🌙 | Magic reveals, glowing treasure | Dark teal wall, outlines lit amber, soft bloom |
| 106 | `boldshape` | Chases, "uh-oh" moments, music hits | Brightness mapped to six inks, indigo to pale yellow |
| 107 | `blossom` | Spring episodes, thank-you songs | Sky blue wall printed with white flowers, peach light |
| 108 | `nightglow` 🌙 | Bedtime cuts, lights out | Indigo to mint ramp by brightness, warm light kept |
| 109 | `velvet` | Class portraits, character cards | Olive wall with diamonds, eight values, vertical dry brush |
| 110 | `silk` | Dreams, clouds, the whole cast in a line-up | Nearly white wall, low colour, wide soft glow |
| 111 | `papercut` | Stories the teacher reads aloud | Seven flat sheets, drop shadow, pale cut edge, paper bump |
| 112 | `folktale` 🌙 | Evening walks, winter, lantern scenes | Cold blue wall with dots, warm areas kept as lantern light |
| 113 | `cel` | Slapstick, trailers, stickers | Five soft values, brown line, thin grain |

## Volume two: 201 to 219

| No. | `--look` | Best for | How the code does it |
|---|---|---|---|
| 201 | `riso` | Races, chases, big physical gags | Three inks on cream, each grained, two shifted by 3 px |
| 202 | `storyfilm` | Tender talks, journeys | Sage wall, warm light, brown line, soft glow |
| 203 | `epic` | Big arrivals, crossing the valley, finales | Dusty blue wall, seven values, lilac mist from above |
| 204 | `harbour` | Evening outdoors, city trips | Cobalt wall, peach light, amber lamps bloom |
| 205 | `porcelain` 🌙 | Quiet mystery, a rainy-day pause | Charcoal wall, low colour, small warm highlights |
| 206 | `collage` 🌙 | Quiz breaks, "did you know?" inserts | Set replaced by torn paper blocks, cast cut out with a white edge |
| 207 | `goldleaf` | Awards, prizes, festival days | Wall becomes squares of gold leaf, ink blue line |
| 208 | `toy` 🌙 | Toy shots, merchandise, sticker packs | Sky wall, everything smoothed, highlights lifted |
| 209 | `spiral` | Legends, sea stories, songs about nature | Teal wall printed with gold spirals, dark line |
| 210 | `retroposter` | School rules, posters, comic timing | Five values, few inks, dry brush at an angle |
| 211 | `miniature` | Establishing shots, "tiny world" gags | Tilt-shift blur above and below, warmer light, dark corners |
| 212 | `teahouse` | Quiet time, tea, drawing, kindness | Ivory wall, soft values, watercolour blooms, thin line |
| 213 | `jewel` | Palace play, treasure, celebrations | Cobalt wall with gold vines, thin gold frame |
| 214 | `sunsetcel` | Goodbyes, end of the day | Plum wall, four hard values, near-black line |
| 215 | `moonlight` 🌙 | Lullabies, moon and star facts | Mist blue wall, very low colour, fine pale outline |
| 216 | `backlight` | Meeting someone new, brave moments | Lake blue wall, low sun from the right, golden rims |
| 217 | `gouache` | Memories, stories within the story, happy endings | Kuwahara paint, nine values, fixed brush grain, pencil edge |
| 218 | `fifties` | Dressing up, talent shows, dance | Slate blue wall with polka dots, six values, clean line |
| 219 | `starlit` | Star of the week, dress-up magic, titles | Violet wall with gold stars, peach rim light |

**Extra: `chalk`.** Our own, not in the atlas. Coloured chalk on the classroom board. Best for how-to moments, counting and spelling.

## Prompts for an image model

**101 pencil**
> Flat opaque paint shapes with coloured-pencil hatching on clean white paper. One strong diagonal, wide empty space, orange-red, bottle green and violet. Slightly uneven hand-painted edges.

**102 felt**
> Hand-stitched wool and felt puppets on a small fabric set. Visible stitches, soft matte fibre, eyes that do not quite match, real contact shadows, window light from one side.

**103 clay**
> Matte clay figures on a tabletop set, light thumb marks, chunky sculpted hair, a big silly reaction. Cool wall, warm props, no shine.

**104 natural**
> Quiet outdoor daylight, as if filmed for real. Natural fur, open sky, one animal far bigger than life beside a small calm friend. No magic effects.

**105 biolume**
> A damp teal forest at night. Petals, wings and fern tips carry their own soft amber light and light the moss around them. Pearl and gold on dark green.

**106 boldshape**
> Huge simple silhouettes in indigo, coral, orange and yellow. Extreme size contrast, curved shapes, a few dry brush marks. Playful, never scary.

**107 blossom**
> A friend framed by giant white blossoms and broad leaves against clear blue. Fine painted fur, peach cheeks, every petal drawn.

**108 nightglow**
> A deep blue forest framed by black trunks. A ribbon of teal light far away, a few violet flowers, one tiny bright animal in the middle.

**109 velvet**
> An old-fashioned painted portrait. Simple hair shape, pink nose, soft matte brush, a harlequin collar, one plain olive background.

**110 silk**
> The cast standing in a row facing us in a pale blue-white space. Long soft cloth shapes, matte surfaces, a faint reflection on the floor.

**111 papercut**
> Layers of real coloured paper, hand-cut edges, a few torn ones, small shadows between the sheets. Navy, brick red, sunflower and cream. For a new scene, use kiddo-paper-scene.

**112 folktale**
> Rounded travellers in patterned cloaks crossing a blue evening marsh by the light of one warm lantern. Egg-tempera texture, simple hills.

**113 cel**
> Hand-inked cartoon with flat warm colours, simple shadows and a painted room behind. Mustard, brick, olive and cream. Everyday comedy.

**201 riso**
> Three-ink print on cream stock: ultramarine, hot pink and orange. Visible grain, slight misprint, one bold diagonal and lots of bare paper.

**202 storyfilm**
> A hand-drawn European feature. Big clear eyes, lively dark outline, soft two-step shading, lamplit wood and a window with autumn outside.

**203 epic**
> A small group walks toward a giant gate between tall simplified mountains. Slate foreground, grey-green middle, pink and lilac distance.

**204 harbour**
> A blue harbour town at dusk with small amber lamps. Rounded 3D friends walking together, simple cloth folds, warm faces against blue.

**205 porcelain**
> Smooth porcelain-like figures by a rainy window, one amber lamp, wool and velvet. Calm and curious, not spooky.

**206 collage**
> A photo collage: cut-out friends, oversized flowers, torn paper in brick red, cream and slate, one light direction.

**207 goldleaf**
> Irises and swallows in ultramarine and jade on squares of matte gold leaf. Fine lines in every petal, flat space.

**208 toy**
> A smooth vinyl toy with a big round head and small mouth, oversized hoodie, sitting on soft clouds in a clear sky. Give our cast bright open eyes.

**209 spiral**
> A folk legend made of curves. Spirals run through hills, waves and cloaks in moss, teal and old gold. Simple outlines, clear air.

**210 retroposter**
> A mid-century poster in brick, slate, cream and charcoal. Sharp shapes, steep perspective, chequered floor, scraped paint.

**211 miniature**
> A handmade puppet in a tiny wooden room. Real wool, brass buttons, worn timber, lens close to the set.

**212 teahouse**
> A calm hand-painted porch by a misty lake. Ivory, sage, ochre and pale blue, bamboo and clay cups, a round sleepy cat.

**213 jewel**
> A courtyard told in flat layers: turquoise domes, tiled arches, cypress trees and a pool. Cobalt, vermilion and fine gold, one clear focus.

**214 sunsetcel**
> Classic cel painting at sunset. Clean ink line, flat apricot and coral, one hard shadow, maple leaves and purple hills through a dark window.

**215 moonlight**
> Fine-line painting of a lake at night. Grey-blue mist, a pale stone bridge, lotus leaves, soft lanterns on the water.

**216 backlight**
> A small child meets a huge gentle forest animal. Gold light catches every hair from behind, blue-green shade in front.

**217 gouache**
> A cobalt sky over a flowery hill painted in opaque colour. Butterfly, white cloud, a big tree on one side, clean thin line on the faces.

**218 fifties**
> A fifties cartoon: rounded curls and arms, warm flat colour, one shadow shape, polka dots, a cream oval mirror on a slate wall.

**219 starlit**
> A close-up of two friends in star-embroidered purple cloaks. Rich velvet and fur, bright eyes looking the same way, small gold highlights.

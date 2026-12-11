# redvern logo, v3

a hummingbird cut like a stone. flackles colours and flackles dark tile, but the bird is redvern's
own: long beak, the wing up, and a forked tail. the body is split into flat red facets and the eye
is a small diamond, so it reads as a jewel from across the room and still sits next to flackles icon.

why a hummingbird: flackle is the bird you open. redvern is the small one that hovers next to it.

## files

- `mark.svg` and `png/mark-*.png`: the bird on its own, transparent. for layouts.
- `tile.svg` and `png/tile-*.png`: the bird on the dark tile. for avatars and app icons.
- `discord.svg` and `png/discord-*`: the bird on a full dark square. for the discord server picture,
  so the round crop never shows a corner.
- `wordmark.svg` and `png/wordmark-*`: mark plus the name in dark text, for light backgrounds.
- `wordmark-light.svg` and `png/wordmark-light-*`: the same with light text, for dark backgrounds.

`png/` has 1024, 512, 256 and 128 for the mark and the tile, 32 for a favicon, 1024, 512, 256 and
128 for the discord icon, and 940 plus 1880 (2x) for the wordmarks.

## colours

wing light `#ff5a5a`, wing deep `#e5333a`, body `#ff3b3b`, beak `#df2e35`, tail `#b8242c` and
`#a81f27`. tile `#0f1116`. wordmark text `#12161c`, light text `#f4f6f8`.

the wordmark is segoe ui bold at 196px with -5 letter spacing, same as v1 and v2, and the svg holds
its width whatever font it finds.

## sizes

the bird is 620 wide and 572 tall in the 1024 canvas. the tile draws it 1.2 times bigger, 744 wide,
so it keeps up with flackles icon in the taskbar. the beak is 46 units at the base and the eye is a
40 unit diamond, so both still show at 48. the eye is a cut out, so it takes the colour behind it,
the same way flackles icon does.

the tile pngs are transparent outside the rounded tile, not white. the discord pngs are dark all the
way to the edge, so a square or round crop never finds a white corner.

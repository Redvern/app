# redvern logo, v2

this one takes flackles bird and cuts it like a stone. same silhouette, same red, same near black
tile, but the wing and the tail are split into flat facets, so it looks like a jewel and still looks
like flackle.

the bird is flackles own shape, the red and the tile colour come straight from flackles icon, and
the bird sits on the tile at the same size as flackles own, so the two icons look like a pair.

## files

- `mark.svg` and `png/mark-*.png`: the bird on its own, transparent. for layouts.
- `tile.svg` and `png/tile-*.png`: the bird on the dark tile. for avatars and app icons.
- `wordmark.svg` and `png/wordmark-*`: mark plus the name in dark text, for light backgrounds.
- `wordmark-light.svg` and `png/wordmark-light-*`: the same with light text, for dark backgrounds.

`png/` has 1024, 512, 256 and 128 for the mark and the tile, 32 for a favicon, and 940 plus 1880
(2x) for the wordmarks.

## colours

top facet `#ff3b3b`, light facet `#ff5a5a`, middle `#df2e35`, deep `#b8242c`. tile `#0f1116`.
wordmark text `#12161c`, light text `#f4f6f8`.

the wordmark is segoe ui bold at 196px with -5 letter spacing, same as v1, and the svg holds its
width whatever font it finds.

## sizes

the bird is 778 wide in a 1024 canvas, so it keeps a little air around it on the tile. the eye is a
cut out, so it takes the colour behind it, the same way flackles icon does.

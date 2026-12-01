# art

Source art for the theme packs. **The raw packs are not in git** (`/art/vendor` and `/art/build` are gitignored): both
licences forbid redistributing the raw files. See `THIRD_PARTY_NOTICES.md` and `docs/ART.md`.

## Getting the packs

| Folder | Pack | Download |
|---|---|---|
| `art/vendor/smallscale-knight/` | HD 8-Directional Top-Down Character Pack 1, free edition (Knight). Keep the download's layout: `Spritesheets/With shadows/*.png` | https://smallscaleint.itch.io/hd-8-directional-top-down-character-pack-1 |
| `art/vendor/smallscale-archer/` | HD 8-Directional Top-Down Character Pack 1, paid edition: the contents of its `2Archer` folder's individual with-shadow sprites, `<Anim>/<facing>/<Anim>_<angle>_<frame>.png` (facings E NE N NW W SW S SE; docs/ARCHER.md AR12). Build it alone with `node scripts/art/build-atlases.js --only class.ranger` | https://smallscaleint.itch.io/hd-8-directional-top-down-character-pack-1 |
| `art/vendor/2D HD Character pack 1 V1.2/6Mage/` | HD 8-Directional Top-Down Character Pack 1, paid edition V1.2: the contents of its `6Mage` folder's individual with-shadow sprites, `<Anim>/<facing>/<Anim>_<angle>_<frame>.png` (the Archer's layout; docs/MAGE.md MG10). Its `Run/` (and `StrafeRight/`) hold a second, letter-named export (`Run_<E\|NE\|...>_<frame>.png`, the V1.2 fix of a stalled run cycle): with the whole pack unzipped as `art/vendor/2D HD Character pack 1 V1.2/`, run `node scripts/art/prep-smallscale-letters.js "art/vendor/2D HD Character pack 1 V1.2/6Mage" Run` once (it puts the letter set under the angle names and moves the old set into `<facing>/_angle-set/`). Build it alone with `node scripts/art/build-atlases.js --only class.pyromancer` | https://smallscaleint.itch.io/hd-8-directional-top-down-character-pack-1 |
| `art/vendor/demons-topdown/` | 2D Demons - TopDown asset pack v1.1 ("Top-down Demons", SmallScaleInt, paid). Keep the download's layout: `Spritesheets with seperated shadows and effects/<Creature>/*.png` with `Shadows/` (the build reads body + shadow; `Combined/` and `Effects/` are unused) | https://smallscaleint.itch.io/top-down-demons |
| `art/vendor/lords-of-pain-demo/` | Lords Of Pain - Old School Isometric Assets (DEMO). Unzip the contents (`enemy/`, `environment/`, ...) into the folder. Still read for the skeleton, the floor texture and the user-interface images | https://trevor-pupkin.itch.io/lords-of-pain |
| `art/vendor/lords-of-pain/` | Lords Of Pain - Old School Isometric Assets, the full (paid) pack. Unzip so that `prop/`, `vfx/`, `environment/` and `Asset Index.txt` sit directly in the folder. Read for the decor props, effects and breakables (docs/DECOR.md R5) | https://trevor-pupkin.itch.io/lords-of-pain |
| `art/vendor/ninja-adventure/` | Ninja Adventure Asset Pack (CC0): only its `FX/` and `Audio/` folders, with their original layout and casing (`FX/Attack/...`, `Audio/Sounds/...`, `Audio/Musics/...`, `Audio/Jingles/...`) | https://pixel-boy.itch.io/ninja-adventure-asset-pack |
| `art/vendor/toffeecraft-horror-ui/` | UI User Interface Pack - Horror (ToffeeCraft, the paid download `UiHorror.png.zip`): the one sheet `UiHorror.png` (1024x607) directly in the folder. Read for the boon draft cards (docs/DRAFT_REVEAL.md DR3) | https://toffeecraft.itch.io/ui-user-interface-pack-horror |
| `art/vendor/pixabay/` | Single sound effects from Pixabay (Pixabay Content License: no attribution, the raw file is not redistributed). Keep the downloaded file names. Today one: `dragon-studio-glass-breaking-504033.mp3` ("Glass breaking" by DRAGON-STUDIO, id 504033; `sfx.combo.break`, docs/COMBO.md CD12) | https://pixabay.com/sound-effects/ (search "glass breaking dragon-studio") |
| `art/vendor/kenney-music-jingles/` | Kenney Music Jingles (CC0, `jingleSounds_Kenney.zip`, 85 OGGs): unzip so `OGG/jingles_NES/...`, `OGG/jingles_STEEL/...` (and `license.txt`) sit in the folder. Read for the floor modifier stings (docs/FLOOR_MODIFIERS.md FM10) | https://kenney.nl/assets/music-jingles (or https://opengameart.org/node/22000) |
| `art/vendor/wobbleboxx-soundpack01/` | Level up, power up, Coin get (13 Sounds) by wobbleboxx (CC0, `SoundPack01.zip`): its 13 `.aif` files directly in the folder (drop `__MACOSX/`). Floor modifier stings | https://opengameart.org/content/level-up-power-up-coin-get-13-sounds |
| `art/vendor/dhsfx-horror-stingers/` | Horror Stinger Sound Effects by DHSFX (free, credit required, no redistribution): the single WAVs `Low Bell.wav`, `Very Low Bell.wav`, `Trombone Low Note.wav`, names unchanged. Blood Moon's sting | https://dhsfx.itch.io/horror-stinger-sound-effects |
| `art/vendor/player-bullets/` | 16Bit Bullets, missiles, Explosions & Misc Asset Pack by J i m (itch.io `jinvorionstg`): the free `Player Bullets.rar` (6 kB, name your own price). Unpack its 10 PNGs from `Player Bullets/` directly into the folder, names unchanged (`P1 Bullet_Yellow.png`, `p1_Bullet_Alt.png`, ...). Read for every flying projectile (docs/PROJECTILE_ART.md) | https://jinvorionstg.itch.io/bullet-asset-pack-top-down-or-shmup-classic-bullet-hell-style |
| `art/vendor/kaleb-vale/` | Original art drawn by code, not downloaded: `loot-glint/loot_glint_0..7.png`, the anime twinkle on loaded barrels and crates (docs/BREAKABLE_DROPS.md), from `scripts/art/gen-loot-glint.js`. `npm run art:build` / `art:lock` regenerate it first (byte-identical), so nothing to fetch | (generated) |

`art/vendor.lock.json` lists every source file the atlas pipeline reads, with its sha256; the pipeline refuses to
run when a file is missing or different.

## Building

`npm run art:build` (see `scripts/art/build-atlases.js`): reads `art/atlases.json`, writes `art/build/*.png` (the
atlases), `art/build/contact/*.png` (to check by eye; `decor.<piece>.png` for the world art, with its outline in cyan
and glow point in yellow) and `art/upload/*.png` (exactly the PNGs to upload, in one flat folder; `audio:build` adds its `.ogg` files there), regenerates the
layout module in `src/shared/theme/packs/vale/`, and ends by listing the files `assetIds.ts` has no ID for yet. Same
inputs, byte-identical outputs; files no longer built are removed from all three folders.

## Uploading (the `vale` pack)

1. `npm run art:build`, then check `art/build/contact/*.png` by eye.
2. Upload the files `art:build` listed as still needing an ID (or simply all of `art/upload/`, which holds every PNG
   to upload and nothing else): in Studio via View > Asset Manager > Bulk Import (select the whole `art/upload/`
   folder), or with Asphalt (its generated ID file must live inside `src/shared/theme/`, the only folder allowed to
   hold asset IDs). Files already in `assetIds.ts` are byte-identical to what was uploaded and need no new upload.
3. Paste each new image's ID into `src/shared/theme/packs/vale/assetIds.ts`, keyed by file name
   (`"decor-atlas.png": "rbxassetid://<digits>"`). That is the only file to edit: `packs/vale/manifest.ts` turns a
   sprite set into art once every one of its sheets has an ID, and an image once its file has one; until then the
   entry stays a placeholder (decor: not drawn). Uploading the floor texture also switches the `biome.1` floor colour
   to its mean colour; `decor-atlas.png` switches every decor piece, decor effect and breakable at once,
   `decor-mote.png` the biomes' ambient particles, `loot-glint.png` the twinkle on loaded barrels and crates (until it
   has an ID they show the treasure glint from `decor-atlas.png`).
4. `npm run verify` (validator, contrast checks, `check-asset-ids`).

Re-upload a PNG and paste its new ID whenever `art:build` changes it (the layout module changes with it).

Sprite effects and ambient particle textures (docs/FX_AUDIO.md F2, F6; `fx` and `ambient` in `art/atlases.json`):
every `fx.*` effect lives in the one atlas `fx-effects.png` and switches on once that file has an ID; each
`fx-ambient-b<n>.png` is its own ParticleEmitter texture (a square flipbook grid) and switches on with its own ID. Their
layout is the generated `packs/vale/fxLayout.ts`; contact sheets are `contact/fx.*.png` and
`contact/decor.fx.ambient.*.png` (frames numbered).

Bullets (docs/PROJECTILE_ART.md PA2; `bullets` in `art/atlases.json`): every `bullet.*` sprite lives in the one atlas
`bullets.png` (layout: the generated `packs/vale/bulletLayout.ts`; contact sheet `contact/bullets.png`, rows numbered in
id order, the build log maps the numbers). The build prints each set's mean colour against the bullet colour gates and
fails if one misses. `node scripts/art/build-atlases.js --only bullets` builds just this atlas (it needs only
`art/vendor/player-bullets/`, writes only its own files, removes nothing); `--lock --only bullets` re-hashes just its
files into `art/vendor.lock.json`. A full `npm run art:build` builds it too, with everything else.

## Audio

The sounds come from the Ninja Adventure pack's `Audio/` folder (`art/vendor/ninja-adventure/Audio/`, CC0), plus single
Pixabay clips in `art/vendor/pixabay/` (the combo break's glass shatter; ffmpeg reads the MP3 like any WAV / OGG) and the floor
modifier stings' packs (`kenney-music-jingles/`, `wobbleboxx-soundpack01/` (AIF), `dhsfx-horror-stingers/`). A clip's
`fadeOutSec` (with a `[startSec, endSec]` trim) fades the cut so a long bell or held note ends without a click.
`art/audio.json` maps every logical sound ID (`sfx.*`, `music.*`, `amb.*`) to its source clip(s), variants, volume,
pitch jitter, minimum interval, gain and trim; `"silent": true` leaves an ID silent. `art/audio.lock.json` lists every
clip it builds, with its sha256 (a separate lock from `vendor.lock.json`, so neither pipeline rewrites the other's).
ffmpeg and ffprobe must be on the PATH (`brew install ffmpeg`).

1. `npm run audio:audition` writes `art/audio-audition.html`: open it from `art/` and listen to each ID's pick(s) next
   to the plan's alternates (docs/FX_AUDIO.md), with each raw clip's length and loudness. Change the picks in
   `art/audio.json` and set `"confirmed": true` on each one you have settled.
2. `npm run audio:lock` after changing which clips `art/audio.json` reads (the build refuses sources that are missing
   or differ from the lock).
3. `npm run audio:build`: trims silence (sound effects and jingles), normalises loudness per category (peak for sound
   effects and jingles, two-pass LUFS for music and ambience), downmixes sound effects to mono, and writes
   `art/build/audio/*.ogg` plus `src/shared/theme/packs/vale/audioLayout.ts`. It fails if a file breaks a Roblox
   limit (20 MB, 7 minutes, 48 kHz) and ends with a loudness summary per category.

### Uploading audio

1. `npm run audio:build` also copies every `.ogg` into `art/upload/`, next to `art:build`'s PNGs, and ends by listing
   the files `assetIds.ts` has no ID for yet. So after both builds, `art/upload/` is one flat folder holding every
   image and sound to upload: select it all in one Bulk Import. Upload **as the experience's owner** (the user or
   group that owns the place), in Studio's Asset Manager (Bulk Import) or the Creator Hub. Audio uploads are **private**: only the uploader's
   experiences can play them, so uploading as someone else means granting the experience permission to each asset
   (Creator Hub > the asset > Permissions). Then wait for moderation.
2. Mind the limit: 100 audio uploads per 30 days on an unverified account, 2,000 with a verified ID. One build is
   about 55 files, so settle the picks (step 1 above) before uploading, and upload in one session.
3. Paste each ID into `src/shared/theme/packs/vale/assetIds.ts`, keyed by built file name
   (`"sfx-player-hurt.ogg": "rbxassetid://<digits>"`). A sound ID switches on only once every one of its files
   (all its variants) has an ID; until then it stays silent.
4. `npm run verify`, then check in a published test place (not just Studio) that every ID plays.

Re-upload a file and paste its new ID whenever `audio:build` changes it.

# Making a film: guide for AI assistants and people

Goal: a 45 to 70 second vertical short about a true story, told in the user's own voice. It should look like a film, not a cartoon.

## Order of work

1. **Script.** 10 to 14 short spoken lines in `story.txt`. The first line must be surprising. Check the facts in at least two sources, and leave out or soften what is uncertain. Let the user approve it.
2. **Voice.** Run `storyvoice` with `--out film/build/<film>`. Read `report.json`; reword or repeat lines where `words` is below 1.
3. **Scenes.** Write `scenes.js`, run `npm run film -- <film> stills` and look at every frame. Fix, and look again.
4. **Sound.** Write `sound.py`. It prints a warning when music covers a line.
5. **Make.** Run `make`, then watch the film with sound.

Never use someone's voice without their agreement, and never commit voice recordings or generated audio.

## The look

- One visual idea for the whole film. In Poon Lim it is the colour of the sea, from black to green.
- People have no facial features. Show feeling with posture, light and distance.
- One warm light in a cool scene, or the reverse. Keep one accent colour.
- A new shot every 1.5 to 3 seconds, starting on a word. Change size each time: wide, close, detail, from above.
- The camera always moves a little. Something in the scene moves too.
- Captions cover the top fifth of the frame. Keep heads and important things below them.
- No gore. Suggest it with light, shadow or an object.

## scenes.js

```js
import { stage, shot, S, at, V, look, lerp, io, Q } from '../../engine/scene.js';

shot(at(1, 'burning') - 0.05, () => {      // starts just before "burning" in line 1 (lines count from 0)
  const from = at(1, 'burning');
  const s = stage({ key: '#ffe3bd', bg: '#101624', span: 4 });
  const man = Q.person({ coat: '#35557a', hat: 'flat', belt: 0, pockets: 0 });
  s.add(man);
  return {
    s,
    up(t) {                                // called for every frame, t in seconds
      const k = io((t - from) / 2);        // eased 0 to 1 over two seconds
      man.userData.pose({ nod: 0.1 * k });
      s.userData.focus = [0, 1, 0];        // where shadows are sharpest
      look({ exposure: 1.3 });
      V([0, 1.5, lerp(3.4, 2.8, k)], [0, 1.4, 0], 38, { ap: 0.02 });
    },
  };
});
```

- The first shot must start at 0. `S(line)` is when a line starts and `at(line, 'word')` when a word is spoken. Never type seconds from one recording: the timing changes with every voice.
- `up(t)` must depend only on `t`. Frames are drawn in several pieces, and each is drawn 24 times. Use `rng(seed)`, not `Math.random()`, and don't add up values between calls.
- Units are metres; y is up. A person is about 1.8 tall and faces +z.
- Add `light: true` next to `s` when the background is bright, for dark captions.
- `stage({ key, ki, kp, sky, si, gi, bg, fog, near, far, soft, span })`: colour, strength and direction of the main light, sky colour and strength, bounce light, background, fog, shadow softness, and the half-width of the area with shadows. Use a larger `span` for landscapes.
- `V(camera, target, lens angle, { ap, focus, roll })`: `ap` is lens blur (0.01 to 0.03 for people, up to 0.1 for landscapes), `focus` a distance.
- `look({ exposure, bloom, tint, vig, sat, lift, grain, fade })`: the colour grade. Call it in every shot.
- `spot(scene, colour, strength, position, target, angle)` and `pt(scene, colour, strength, position)` add lights. `balls(scene, count, material)` draws many small things quickly.

### Models

From `Q` (`engine/models.js`): `m(geometry, material, position, rotation, scale)`, `G(...)` to group; shapes `box cyl ball lathe tube`; materials `mat(colour, roughness, metalness, more) cloth(colour) skin(colour) glow(colour, strength)`; things `person hand bike tank farm church treeM grass hose`.

From `engine/sea.js`: `sea raft ship fishboat gull fin tin palm lifejacket strawhat shirt rain smoke wood`. With `const water = sea(s, {...})`, call `water.up(t)` in every frame, and `water.ride(object, x, z, t)` to float something.

`person({ coat, pants, skin, boot, hair, hat, hatc, scarf, vest, dress, belt, pockets, wide })`; `hat` is `flat`, `beret`, `field` or `helmet`. For civilians use `belt: 0, pockets: 0` and then `shirt(person, colour)`, or the trousers show through the coat.

`person.userData.pose({...})`; everything is optional:

| Part | Keys |
|---|---|
| Hips | `hip: [x, y, z]` (standing is y 0.93), `pitch`, `yaw`, `side` |
| Upper body | `bend`, `twist`, `tilt` |
| Head | `nod`, `look`, `cock` |
| Hands | `L`, `R`: position; `pL`, `pR`: where the elbow points; `hL`, `hR`: rotation |
| Feet | `fL`, `fR`: position; `kL`, `kR`: where the knee points |

`L` is on the +x side. Arms reach about 0.55 from the shoulder.

If a model is missing, build it from simple shapes with rounded edges. Look at `films/poon-lim/scenes.js` for many worked examples, and `films/lighthouse/scenes.js` for a short one.

## captions.js

One list per spoken line, one text per block: `*word` is the accent colour, `|` starts a new row, and `word~4` is one shown word for four spoken words (`133.~4` for "a hundred and thirty-three."). Every spoken word must be covered, or the film stops with a message.

## sound.py

Start with `from kit import *` and end with `finish()`. `P(time, effect, loudness, pan)` places an effect, `mk(line, 'word')` is when a word is spoken, and `bars(from, to, chords, beat length, piano, pad)` plays music with `Am F_ C G_ Dm E7`. All effects are functions in `engine/kit.py`. Leave some moments without music.

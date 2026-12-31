// Captions that appear word by word with the voice. A film can add captions.js to choose breaks and accents.
import TIMING from 'current-timing';
import custom from 'current-captions';
const clamp = (x) => Math.min(1, Math.max(0, x));
const words = (l) => l.reduce((n, w) => n + w.length + 1, -1);
// cuts a list of words into n pieces of about equal length
const even = (l, n) => {
  if (n < 2 || l.length < 2) return [l];
  let cut = 1,
    best = 1e9;
  for (let k = 1; k < l.length; k++) {
    const d = Math.abs(words(l.slice(0, k)) * (n - 1) - words(l.slice(k)));
    if (d < best) {
      best = d;
      cut = k;
    }
  }
  return [l.slice(0, cut), ...even(l.slice(cut), n - 1)];
};
// no captions.js: break at punctuation, then into blocks of at most about 30 letters on two lines
const auto = (line) => {
  const phrases = [[]];
  line.words.forEach(([w]) => {
    phrases.at(-1).push(w);
    if (/[.,?!:;]$/.test(w)) phrases.push([]);
  });
  return phrases
    .filter((p) => p.length)
    .flatMap((p) => even(p, Math.ceil(words(p) / 30)))
    .map((b) =>
      even(b, words(b) > 14 ? 2 : 1)
        .map((l) => l.join(' '))
        .join('|'),
    );
};
const lines = custom || TIMING.map(auto),
  B = [];
if (lines.length !== TIMING.length) throw new Error(`captions.js has ${lines.length} lines, but the story has ${TIMING.length}`);
lines.forEach((L, i) => {
  const w = TIMING[i].words;
  let k = 0;
  L.forEach((b) => {
    const ls = b.split('|').map((l) =>
      l.split(' ').map((x) => {
        const hot = x[0] === '*';
        if (hot) x = x.slice(1);
        const [s, n] = x.split('~');
        const a = w[k]?.[1];
        k += +(n || 1);
        return { s, hot, a };
      }),
    );
    B.push({ ls, a: ls[0][0].a, l: i });
  });
  if (k !== w.length) throw new Error(`captions.js line ${i} covers ${k} spoken words, but the voice says ${w.length}`);
});
B.forEach((b, i) => {
  b.b = B[i + 1] ? Math.min(B[i + 1].l === b.l ? 1e9 : TIMING[b.l].end + 0.3, B[i + 1].a - 0.02) : 1e9;
});
B[0].ls[0].forEach((w) => (w.a = -1));
B[0].a = -1;
export function draw(g, t, light) {
  const b = B.find((b) => t >= b.a - 0.04 && t < b.b);
  if (!b) return;
  const F = "'Gill Sans SemiBold','GillSans-SemiBold','Gill Sans',sans-serif";
  let z = 118;
  g.font = `600 ${z}px ${F}`;
  const wd = (l) => g.measureText(l.map((w) => w.s).join(' ')).width,
    mx = Math.max(...b.ls.map(wd));
  if (mx > 910) z *= 910 / mx;
  if (b.ls.length === 1 && mx < 500) z = 140;
  g.font = `600 ${z}px ${F}`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const o = b === B.at(-1) ? 1 : 1 - clamp((t - (b.b - 0.1)) / 0.1),
    sp = g.measureText(' ').width;
  b.ls.forEach((l, i) => {
    let x = 84;
    const y = 262 + i * z * 1.1;
    for (const w of l) {
      const k = 1 - Math.pow(1 - clamp((t - w.a + 0.04) / 0.26), 3);
      if (k > 0) {
        g.save();
        g.globalAlpha = k * o;
        g.shadowColor = light ? 'rgba(255,248,230,.5)' : 'rgba(8,10,16,.55)';
        g.shadowBlur = 26;
        g.fillStyle = w.hot ? (light ? '#b34a08' : '#ff9a45') : light ? '#1d1a16' : '#f6efe0';
        g.fillText(w.s, x, y + (1 - k) * 34);
        g.restore();
      }
      x += g.measureText(w.s).width + sp;
    }
  });
}

// Builds IETM-demo.mp4 from the full-size Puppeteer captures in demo/hd/.
// Generates title + outro cards, burns caption lower-thirds, adds fades,
// and concatenates everything at 1280x720 (frames are already 1280x720).
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ff = require('ffmpeg-static');

const dir = __dirname;
const hd = path.join(dir, 'hd');
const clipsDir = path.join(dir, 'clips');
fs.mkdirSync(clipsDir, { recursive: true });

const W = 1280;
const H = 720;
const BG = '0x0b1220';
const FONT_BOLD = 'C\\:/Windows/Fonts/segoeuib.ttf';
const FONT_REG = 'C\\:/Windows/Fonts/segoeui.ttf';

// Ordered sequence. cap = [label, title, subtitle].
const seq = [
  { f: 'dashboard.png', cap: ['01 \u00b7 Dashboard', 'Interactive dashboard', 'Live stats, recent activity & quick actions'] },
  { f: 'publications.png', cap: ['02 \u00b7 Publications', 'Publication library', 'Status, classification & issue metadata'] },
  { f: 'reader.png', cap: ['03 \u00b7 Reader', 'Level-IV IETM reader', 'Structured technical content with TOC tree'] },
  { f: 'reader_next.png', cap: ['03 \u00b7 Reader', 'Guided navigation', 'Step through modules with Prev / Next'] },
  { f: 'manuals.png', cap: ['04 \u00b7 Manuals', 'Embedded manuals', 'PDF technical documents shown inline'] },
  { f: 'drawings2d.png', cap: ['05 \u00b7 Drawings', 'Engineering drawings', 'Schematics, wiring & assembly diagrams'] },
  { f: 'model3d.png', cap: ['06 \u00b7 3D models', 'Interactive 3D models', 'Rotate, zoom and inspect components'] },
  { f: 'pump_overview.png', cap: ['07 \u00b7 Parts mapping', 'Pump exploded view', 'Clickable hotspots map each component'], dur: 3.6 },
  { f: 'pump_part.png', cap: ['07 \u00b7 Parts mapping', 'Part details on click', 'Description, NSN & manufacturer per part'], dur: 3.8 },
  { f: 'videos.png', cap: ['08 \u00b7 Videos', 'Video procedures', 'Embedded maintenance & operation clips'] },
  { f: 'glossary.png', cap: ['09 \u00b7 Glossary', 'Glossary & abbreviations', 'Searchable terms and definitions'] },
  { f: 'search.png', cap: ['10 \u00b7 Search', 'Full-text search', 'Find content across every module'] },
  { f: 'parts.png', cap: ['11 \u00b7 Parts catalog', 'Illustrated parts catalog', 'Searchable, sortable master parts list'] },
  { f: 'part_drawer.png', cap: ['11 \u00b7 Parts catalog', 'Part details', 'Where-used and shown-on drawings / 3D'], dur: 3.6 },
  { f: 'media.png', cap: ['12 \u00b7 Media', 'Media library', '2D, 3D, PDF and video assets'] },
];

const DEFAULT_DUR = 3.2;

function run(args) {
  const r = spawnSync(ff, args, { cwd: dir, encoding: 'utf8' });
  if (r.status !== 0) {
    console.error('ffmpeg failed:', args.join(' '));
    console.error(r.stderr);
    process.exit(1);
  }
}

function q(t) {
  return `'${String(t).replace(/'/g, "\\'")}'`;
}

function baseScale() {
  return `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=${BG},setsar=1`;
}

function captionFilters(cap) {
  const bx = 56;
  const by = H - 176;
  const bw = 860;
  const bh = 120;
  const [label, title, sub] = cap;
  return [
    `drawbox=x=${bx}:y=${by}:w=${bw}:h=${bh}:color=black@0.82:t=fill`,
    `drawbox=x=${bx}:y=${by}:w=6:h=${bh}:color=0x2f9bff:t=fill`,
    `drawtext=fontfile=${FONT_BOLD}:text=${q(label)}:x=${bx + 30}:y=${by + 16}:fontsize=18:fontcolor=0x7cc0ff`,
    `drawtext=fontfile=${FONT_BOLD}:text=${q(title)}:x=${bx + 30}:y=${by + 40}:fontsize=33:fontcolor=white`,
    `drawtext=fontfile=${FONT_REG}:text=${q(sub)}:x=${bx + 30}:y=${by + 84}:fontsize=20:fontcolor=0xc2d0de`,
  ].join(',');
}

function makeClip(item, i) {
  const out = path.join(clipsDir, `clip_${String(i).padStart(2, '0')}.mp4`);
  const src = path.join(hd, item.f);
  const d = item.dur || DEFAULT_DUR;
  const fadeOut = (d - 0.4).toFixed(2);
  let vf = baseScale();
  if (item.cap) vf += ',' + captionFilters(item.cap);
  vf += `,fade=t=in:st=0:d=0.4,fade=t=out:st=${fadeOut}:d=0.4,format=yuv420p`;
  run(['-y', '-loop', '1', '-t', String(d), '-i', src, '-vf', vf, '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', out]);
  console.log('built', item.f);
  return out;
}

function makeCard(i, lines, d) {
  // lines: array of { text, size, color, dy }
  const out = path.join(clipsDir, `clip_${String(i).padStart(2, '0')}.mp4`);
  const draws = lines.map(
    (l) =>
      `drawtext=fontfile=${l.bold ? FONT_BOLD : FONT_REG}:text=${q(l.text)}:x=(w-text_w)/2:y=h/2${l.dy >= 0 ? '+' : ''}${l.dy}:fontsize=${l.size}:fontcolor=${l.color}`,
  );
  draws.push(`fade=t=in:st=0:d=0.5,fade=t=out:st=${(d - 0.6).toFixed(2)}:d=0.6,format=yuv420p`);
  run(['-y', '-f', 'lavfi', '-i', `color=c=${BG}:s=${W}x${H}:d=${d}`, '-vf', draws.join(','), '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', out]);
  console.log('built card', i);
  return out;
}

const clips = [];
let idx = 1;

// Title card
clips.push(
  makeCard(
    idx++,
    [
      { text: 'TechFLUENT Solutions Pvt Ltd', size: 22, color: '0x7cc0ff', dy: -120, bold: true },
      { text: 'Interactive Electronic Technical Manual', size: 44, color: 'white', dy: -64, bold: true },
      { text: 'TFX-1000 Integrated Technical Manual \u00b7 Level-IV IETM', size: 21, color: '0x9fb3c8', dy: 6 },
      { text: 'Product Demo', size: 16, color: '0x64748b', dy: 80 },
    ],
    3.6,
  ),
);

// Page clips
seq.forEach((item) => clips.push(makeClip(item, idx++)));

// Outro card
clips.push(
  makeCard(
    idx++,
    [
      { text: 'TechFLUENT Solutions Pvt Ltd', size: 22, color: '0x7cc0ff', dy: -90, bold: true },
      { text: 'Interactive Electronic Technical Manual', size: 40, color: 'white', dy: -44, bold: true },
      { text: 'Designed & Developed by TechFLUENT Solutions Pvt Ltd', size: 20, color: '0x9fb3c8', dy: 40 },
    ],
    4.0,
  ),
);

const listFile = path.join(clipsDir, 'list.txt');
fs.writeFileSync(listFile, clips.map((p) => `file '${path.basename(p)}'`).join('\n'));

const outFile = path.join(dir, 'IETM-demo.mp4');
run(['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile]);
console.log('DONE ->', outFile);

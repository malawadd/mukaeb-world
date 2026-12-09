const styles = [
  'Style: Title,Georgia,108,&H00F8DFB3,&H00F8DFB3,&H002A1C17,&H00372323,-1,0,0,0,100,100,6,0,1,3,1,5,42,42,25,1',
  'Style: Subtitle,Segoe UI,35,&H00F3DDB8,&H00F3DDB8,&H002A1C17,&H00372323,-1,0,0,0,100,100,6,0,1,2,0,5,42,42,25,1',
  'Style: Credit,Segoe UI,22,&H00FFF3E0,&H00F8DFB3,&H00372323,&H00372323,0,0,0,0,100,100,2,0,1,1,0,5,42,42,25,1',
  'Style: Label,Segoe UI,28,&H00FFEDCE,&H00F8DFB3,&H49301C14,&H00372323,-1,0,0,0,100,100,1,0,3,9,0,7,42,42,25,1',
];

function time(seconds) {
  const ticks = Math.round(seconds * 100);
  return [Math.floor(ticks / 360000), Math.floor(ticks / 6000) % 60, Math.floor(ticks / 100) % 60]
    .map((value, index) => String(value).padStart(index ? 2 : 1, '0')).join(':') + `.${String(ticks % 100).padStart(2, '0')}`;
}

export function shotGraphics(shot) {
  const lines = [];
  const add = (style, text, x, y, from = 0, to = shot.seconds, effects = '') => {
    const content = text.replace(/[\\{}]/g, '').replace(/\r?\n/g, '\\N');
    lines.push(`Dialogue: 0,${time(from)},${time(to)},${style},,0,0,0,,{\\pos(${x},${y})${effects}}${content}`);
  };
  if (shot.label) {
    add('Label', shot.label, shot.labelX ?? 65, shot.labelY ?? 61, 0, shot.seconds, shot.labelFade ? '\\fad(260,180)' : '');
  }
  if (shot.detail) add('Label', shot.detail, 65, shot.detailY ?? 964, shot.detailAt ?? 0, shot.seconds, '\\fad(170,140)');
  if (shot.title) {
    add('Title', 'MUKAEB WORLD', 960, 245, .35, shot.seconds, '\\fad(700,550)');
    add('Subtitle', 'A LIGHT BEYOND THE COURT', 960, 347, .9, shot.seconds, '\\fad(630,470)');
    add('Credit', 'AI-generated narration · Codex voice', 960, 1021, 1.85, shot.seconds, '\\fad(450,350)');
  }
  if (!lines.length) return '';
  return ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1920', 'PlayResY: 1080', 'ScaledBorderAndShadow: yes', '',
    '[V4+ Styles]', 'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    ...styles, '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text', ...lines, ''].join('\n');
}

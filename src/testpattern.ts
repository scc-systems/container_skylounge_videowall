// Calibration screen drawn on the virtual 8:3 stage. If the circles look round
// on the wall and the red lines sit on the bezels, the maths is right.
// preserveAspectRatio="none" on purpose: if the display is not 16:9, the
// circles go oval and show the problem.
//
// Styles are set on each shape, not in a <style> block: an inline SVG's
// <style> applies to the whole page it sits in, so short class names here
// would restyle the laptop page (and its styles would restyle this).

const W = 2880;
const H = 1080;
const PW = W / 3;
const PH = H / 2;

const FONT = "font-family=\"system-ui, -apple-system, 'Segoe UI', sans-serif\" text-anchor=\"middle\"";
const STYLE = {
  grid: 'stroke="#333" stroke-width="1"',
  circle: 'fill="none" stroke="#fff" stroke-width="4"',
  square: 'fill="none" stroke="#3cf" stroke-width="3"',
  big: 'fill="none" stroke="#fc3" stroke-width="6"',
  left: 'fill="none" stroke="#3f6" stroke-width="4" stroke-dasharray="24 16"',
  diagonal: 'stroke="#555" stroke-width="2"',
  bezel: 'stroke="#f33" stroke-width="4"',
  edge: 'fill="none" stroke="#fff" stroke-width="4"',
  label: `fill="#fff" stroke="none" font-size="40" font-weight="600" ${FONT}`,
  note: `fill="#ccc" stroke="none" font-size="32" ${FONT}`,
};

export function testPatternSvg(): string {
  const parts: string[] = [];
  // Minor grid every 60 virtual px (16 x 9 cells per panel).
  for (let x = 0; x <= W; x += 60) parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" ${STYLE.grid}/>`);
  for (let y = 0; y <= H; y += 60) parts.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" ${STYLE.grid}/>`);
  // Panels: circle, square and label in each.
  let n = 1;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const cx = c * PW + PW / 2;
      const cy = r * PH + PH / 2;
      parts.push(`<circle cx="${cx}" cy="${cy}" r="210" ${STYLE.circle}/>`);
      parts.push(`<rect x="${cx - 150}" y="${cy - 150}" width="300" height="300" ${STYLE.square}/>`);
      parts.push(`<text x="${cx}" y="${cy + 16}" ${STYLE.label}>Panel ${n++}</text>`);
    }
  }
  // Big circles: whole wall and the left 2x2 block.
  parts.push(`<circle cx="${W / 2}" cy="${H / 2}" r="520" ${STYLE.big}/>`);
  parts.push(`<circle cx="${PW}" cy="${H / 2}" r="530" ${STYLE.left}/>`);
  // Diagonals of the whole wall.
  parts.push(`<line x1="0" y1="0" x2="${W}" y2="${H}" ${STYLE.diagonal}/>`);
  parts.push(`<line x1="${W}" y1="0" x2="0" y2="${H}" ${STYLE.diagonal}/>`);
  // Bezel lines.
  parts.push(`<line x1="${PW}" y1="0" x2="${PW}" y2="${H}" ${STYLE.bezel}/>`);
  parts.push(`<line x1="${2 * PW}" y1="0" x2="${2 * PW}" y2="${H}" ${STYLE.bezel}/>`);
  parts.push(`<line x1="0" y1="${PH}" x2="${W}" y2="${PH}" ${STYLE.bezel}/>`);
  // Outer border, 4 px so the edges are visible.
  parts.push(`<rect x="2" y="2" width="${W - 4}" height="${H - 4}" ${STYLE.edge}/>`);
  parts.push(
    `<text x="${W / 2}" y="${H - 36}" ${STYLE.note}>Circles should be round. Red lines should sit on the bezels. Press T to close.</text>`,
  );

  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
<rect width="${W}" height="${H}" fill="#000"/>
${parts.join('\n')}
</svg>`;
}

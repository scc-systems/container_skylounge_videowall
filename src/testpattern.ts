// Calibration screen drawn on the virtual 8:3 stage. If the circles look round
// on the wall and the red lines sit on the bezels, the maths is right.
// preserveAspectRatio="none" on purpose: if the display is not 16:9, the
// circles go oval and show the problem.

const W = 2880;
const H = 1080;
const PW = W / 3;
const PH = H / 2;

export function testPatternSvg(): string {
  const parts: string[] = [];
  // Minor grid every 60 virtual px (16 x 9 cells per panel).
  for (let x = 0; x <= W; x += 60) parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" class="g"/>`);
  for (let y = 0; y <= H; y += 60) parts.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="g"/>`);
  // Panels: circle, square and label in each.
  let n = 1;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const cx = c * PW + PW / 2;
      const cy = r * PH + PH / 2;
      parts.push(`<circle cx="${cx}" cy="${cy}" r="210" class="c"/>`);
      parts.push(`<rect x="${cx - 150}" y="${cy - 150}" width="300" height="300" class="s"/>`);
      parts.push(`<text x="${cx}" y="${cy + 16}" class="t">Panel ${n++}</text>`);
    }
  }
  // Big circles: whole wall and the left 2x2 block.
  parts.push(`<circle cx="${W / 2}" cy="${H / 2}" r="520" class="big"/>`);
  parts.push(`<circle cx="${PW}" cy="${H / 2}" r="530" class="left"/>`);
  // Diagonals of the whole wall.
  parts.push(`<line x1="0" y1="0" x2="${W}" y2="${H}" class="d"/>`);
  parts.push(`<line x1="${W}" y1="0" x2="0" y2="${H}" class="d"/>`);
  // Bezel lines.
  parts.push(`<line x1="${PW}" y1="0" x2="${PW}" y2="${H}" class="b"/>`);
  parts.push(`<line x1="${2 * PW}" y1="0" x2="${2 * PW}" y2="${H}" class="b"/>`);
  parts.push(`<line x1="0" y1="${PH}" x2="${W}" y2="${PH}" class="b"/>`);
  // Outer border, 4 px so the edges are visible.
  parts.push(`<rect x="2" y="2" width="${W - 4}" height="${H - 4}" class="edge"/>`);
  parts.push(
    `<text x="${W / 2}" y="${H - 36}" class="note">Circles should be round. Red lines should sit on the bezels. Press T to close.</text>`,
  );

  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
<style>
.g{stroke:#333;stroke-width:1}
.c{fill:none;stroke:#fff;stroke-width:4}
.s{fill:none;stroke:#3cf;stroke-width:3}
.big{fill:none;stroke:#fc3;stroke-width:6}
.left{fill:none;stroke:#3f6;stroke-width:4;stroke-dasharray:24 16}
.d{stroke:#555;stroke-width:2}
.b{stroke:#f33;stroke-width:4}
.edge{fill:none;stroke:#fff;stroke-width:4}
.t{fill:#fff;font:600 40px system-ui,sans-serif;text-anchor:middle}
.note{fill:#ccc;font:32px system-ui,sans-serif;text-anchor:middle}
</style>
<rect width="${W}" height="${H}" fill="#000"/>
${parts.join('\n')}
</svg>`;
}

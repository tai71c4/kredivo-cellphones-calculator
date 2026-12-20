import {
  DAY_KEYS,
  SHIFT_CODES,
  SHIFT_STYLE_META,
  type ShiftCode,
  type WeeklyScheduleData,
} from '@/types/schedule';

const FONT_STACK =
  '"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif';

const POSTER_WIDTH = 1600;
const TABLE_X = 48;
const TABLE_W = 1504;
const TABLE_Y = 386;
const HEADER_H = 88;
const ROW_H = 102;
const NAME_COL_W = 216;
const DAY_COL_W = (TABLE_W - NAME_COL_W) / 7;
const BOTTOM_GAP = 40;
const LEGEND_H = 286;
const BOTTOM_PAD = 38;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  baseFontSize: number,
  fontWeight: string,
  italic = false
) {
  let size = baseFontSize;
  const stylePrefix = italic ? 'italic ' : '';
  while (size > 16) {
    ctx.font = `${stylePrefix}${fontWeight} ${size}px ${FONT_STACK}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  ctx.fillText(text, x, y);
}

function drawMiniCalendarIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  strokeColor: string,
  fillHeader: string
) {
  const x = cx - size / 2;
  const y = cy - size / 2;
  ctx.save();

  // Outer body
  drawRoundedRect(ctx, x, y + size * 0.12, size, size * 0.88, size * 0.16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, size * 0.08);
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  // Header strip
  ctx.save();
  drawRoundedRect(ctx, x, y + size * 0.12, size, size * 0.3, size * 0.14);
  ctx.fillStyle = fillHeader;
  ctx.fill();
  ctx.restore();

  // Top binding rings
  const ringW = size * 0.12;
  const ringH = size * 0.22;
  drawRoundedRect(ctx, x + size * 0.22, y, ringW, ringH, ringW / 2);
  ctx.fillStyle = strokeColor;
  ctx.fill();
  drawRoundedRect(ctx, x + size * 0.66, y, ringW, ringH, ringW / 2);
  ctx.fill();

  // Calendar day dots
  ctx.fillStyle = strokeColor;
  const cols = 3;
  const rows = 2;
  const startX = x + size * 0.2;
  const startY = y + size * 0.52;
  const dotW = size * 0.14;
  const dotH = size * 0.12;
  const gapX = size * 0.23;
  const gapY = size * 0.2;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      drawRoundedRect(
        ctx,
        startX + c * gapX,
        startY + r * gapY,
        dotW,
        dotH,
        2
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  // Base bright sky-blue radial/linear gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#D9F3FF');
  bgGrad.addColorStop(0.35, '#A9E4FF');
  bgGrad.addColorStop(0.7, '#7AD4FF');
  bgGrad.addColorStop(1, '#48BEFF');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft white center glow
  const centerGlow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.22,
    40,
    width * 0.5,
    height * 0.35,
    width * 0.72
  );
  centerGlow.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  centerGlow.addColorStop(0.45, 'rgba(255, 255, 255, 0.42)');
  centerGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, width, height);

  // Diagonal subtle light rays
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  const rays: readonly (readonly [number, number])[] = [
    [-120, 180],
    [180, 150],
    [520, 210],
    [900, 170],
    [1250, 220],
  ];
  for (const [rx, rw] of rays) {
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + rw, 0);
    ctx.lineTo(rx + rw - 380, height);
    ctx.lineTo(rx - 380, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Top-left blue + orange curved accent ribbon
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(295, 0);
  ctx.quadraticCurveTo(145, 78, 0, 165);
  ctx.closePath();
  const tlOrange = ctx.createLinearGradient(0, 0, 280, 140);
  tlOrange.addColorStop(0, '#FF8C00');
  tlOrange.addColorStop(1, '#FFB703');
  ctx.fillStyle = tlOrange;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(230, 0);
  ctx.quadraticCurveTo(105, 62, 0, 130);
  ctx.closePath();
  const tlBlue = ctx.createLinearGradient(0, 0, 220, 120);
  tlBlue.addColorStop(0, '#0077E6');
  tlBlue.addColorStop(1, '#15B2FF');
  ctx.fillStyle = tlBlue;
  ctx.fill();
  ctx.restore();

  // Bottom-left blue swoosh
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, height - 110);
  ctx.quadraticCurveTo(170, height - 20, 420, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  const blBlue = ctx.createLinearGradient(0, height - 110, 420, height);
  blBlue.addColorStop(0, '#0A74E6');
  blBlue.addColorStop(1, '#1FA6FF');
  ctx.fillStyle = blBlue;
  ctx.fill();

  // Bottom-right CellphoneS red + orange wave
  ctx.beginPath();
  ctx.moveTo(width, height - 165);
  ctx.quadraticCurveTo(width - 210, height - 35, width - 540, height);
  ctx.lineTo(width, height);
  ctx.closePath();
  const brOrange = ctx.createLinearGradient(
    width - 540,
    height,
    width,
    height - 165
  );
  brOrange.addColorStop(0, '#FF9800');
  brOrange.addColorStop(1, '#FFC107');
  ctx.fillStyle = brOrange;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width, height - 135);
  ctx.quadraticCurveTo(width - 180, height - 24, width - 480, height);
  ctx.lineTo(width, height);
  ctx.closePath();
  const brRed = ctx.createLinearGradient(
    width - 480,
    height,
    width,
    height - 135
  );
  brRed.addColorStop(0, '#D70018');
  brRed.addColorStop(1, '#FF2438');
  ctx.fillStyle = brRed;
  ctx.fill();
  ctx.restore();

  // Soft decorative circles
  ctx.save();
  const bubbles = [
    [130, 260, 28, 0.22],
    [1465, 190, 34, 0.22],
    [1510, 310, 18, 0.25],
    [76, 860, 22, 0.2],
  ] as const;
  for (const [bx, by, br, alpha] of bubbles) {
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.fill();
  }
  ctx.restore();
}

function drawTopBrands(ctx: CanvasRenderingContext2D, centerX: number) {
  ctx.save();

  // Center vertical divider
  const dividerX = centerX - 66;
  ctx.strokeStyle = '#1E3A5F';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dividerX, 26);
  ctx.lineTo(dividerX, 102);
  ctx.stroke();

  // --- LEFT: Kredivo Logo ---
  const kX = dividerX - 314;
  const kY = 24;

  // Stylized K icon
  // Top-left blue block
  ctx.fillStyle = '#0FA6EB';
  ctx.beginPath();
  ctx.moveTo(kX, kY + 6);
  ctx.lineTo(kX + 22, kY + 6);
  ctx.lineTo(kX + 22, kY + 28);
  ctx.lineTo(kX, kY + 46);
  ctx.closePath();
  ctx.fill();

  // Orange diagonal stroke
  ctx.fillStyle = '#FF7E00';
  ctx.beginPath();
  ctx.moveTo(kX + 42, kY + 4);
  ctx.lineTo(kX + 68, kY + 4);
  ctx.lineTo(kX + 20, kY + 68);
  ctx.lineTo(kX, kY + 68);
  ctx.lineTo(kX, kY + 52);
  ctx.closePath();
  ctx.fill();

  // Bottom-right blue leg
  ctx.fillStyle = '#0FA6EB';
  ctx.beginPath();
  ctx.moveTo(kX + 34, kY + 42);
  ctx.lineTo(kX + 54, kY + 42);
  ctx.lineTo(kX + 74, kY + 68);
  ctx.lineTo(kX + 50, kY + 68);
  ctx.closePath();
  ctx.fill();

  // "redivo" wordmark
  ctx.fillStyle = '#18A8E8';
  ctx.font = `800 58px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('redivo', kX + 74, kY + 56);

  // "Buy now, Pay later" tagline
  ctx.fillStyle = '#FF7E00';
  ctx.font = `700 20px ${FONT_STACK}`;
  ctx.fillText('Buy now, Pay later', kX + 80, kY + 80);

  // --- RIGHT: CellphoneS Pill ---
  const cpsX = dividerX + 46;
  const cpsY = 22;
  const cpsW = 362;
  const cpsH = 84;

  ctx.save();
  ctx.shadowColor = 'rgba(215, 0, 24, 0.25)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  drawRoundedRect(ctx, cpsX, cpsY, cpsW, cpsH, 20);
  const cpsGrad = ctx.createLinearGradient(cpsX, cpsY, cpsX, cpsY + cpsH);
  cpsGrad.addColorStop(0, '#EA1428');
  cpsGrad.addColorStop(1, '#C50016');
  ctx.fillStyle = cpsGrad;
  ctx.fill();
  ctx.restore();

  // "Cellphone" text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 50px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Cellphone', cpsX + 26, cpsY + cpsH / 2 + 1);

  // White bordered S square
  const sBoxX = cpsX + 286;
  const sBoxY = cpsY + 15;
  const sBoxS = 54;
  drawRoundedRect(ctx, sBoxX, sBoxY, sBoxS, sBoxS, 11);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 42px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', sBoxX + sBoxS / 2, sBoxY + sBoxS / 2 + 2);

  ctx.restore();
}

function drawTitleAndBanner(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  dateRangeText: string,
  storeName: string
) {
  ctx.save();

  // Title: "Lịch ca làm việc trong tuần"
  const titleText = 'Lịch ca làm việc trong tuần';
  ctx.font = `italic 900 72px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Outer white stroke + shadow
  ctx.save();
  ctx.shadowColor = 'rgba(10, 68, 168, 0.22)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#FFFFFF';
  ctx.strokeText(titleText, centerX, 166);
  ctx.restore();

  const titleGrad = ctx.createLinearGradient(0, 128, 0, 200);
  titleGrad.addColorStop(0, '#0E62D8');
  titleGrad.addColorStop(1, '#083D9E');
  ctx.fillStyle = titleGrad;
  ctx.fillText(titleText, centerX, 166);

  // Yellow decorative accent rays left & right of title
  const drawSparkles = (x: number, dir: -1 | 1) => {
    ctx.save();
    ctx.fillStyle = '#FFB703';
    ctx.shadowColor = 'rgba(255, 145, 0, 0.35)';
    ctx.shadowBlur = 8;

    // Upper ray
    ctx.save();
    ctx.translate(x, 148);
    ctx.rotate(dir * -0.45);
    drawRoundedRect(ctx, -34, -9, 68, 18, 9);
    ctx.fill();
    ctx.restore();

    // Lower ray
    ctx.save();
    ctx.translate(x - dir * 6, 184);
    ctx.rotate(dir * 0.22);
    drawRoundedRect(ctx, -28, -8, 56, 16, 8);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  };
  drawSparkles(132, -1);
  drawSparkles(POSTER_WIDTH - 132, 1);

  // Split Pill Banner: "Kredivo  x  CellphoneS"
  const bannerW = 1160;
  const bannerH = 82;
  const bannerX = centerX - bannerW / 2;
  const bannerY = 216;
  const splitX = centerX - 10;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 52, 110, 0.28)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, bannerX, bannerY, bannerW, bannerH, bannerH / 2);
  ctx.fillStyle = '#0D7CEB';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, bannerX, bannerY, bannerW, bannerH, bannerH / 2);
  ctx.clip();

  // Left blue gradient
  const leftGrad = ctx.createLinearGradient(
    bannerX,
    bannerY,
    splitX + 30,
    bannerY + bannerH
  );
  leftGrad.addColorStop(0, '#1CB5FF');
  leftGrad.addColorStop(0.55, '#0F84F0');
  leftGrad.addColorStop(1, '#0860C7');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(bannerX, bannerY, bannerW, bannerH);

  // Right red slanted half
  const rightGrad = ctx.createLinearGradient(
    splitX - 20,
    bannerY,
    bannerX + bannerW,
    bannerY + bannerH
  );
  rightGrad.addColorStop(0, '#F01B2E');
  rightGrad.addColorStop(1, '#C70016');
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(splitX + 18, bannerY);
  ctx.lineTo(bannerX + bannerW, bannerY);
  ctx.lineTo(bannerX + bannerW, bannerY + bannerH);
  ctx.lineTo(splitX - 22, bannerY + bannerH);
  ctx.closePath();
  ctx.fill();

  // Subtle top glossy highlight
  const gloss = ctx.createLinearGradient(0, bannerY, 0, bannerY + bannerH * 0.55);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(bannerX, bannerY, bannerW, bannerH * 0.55);
  ctx.restore();

  // Banner border
  drawRoundedRect(ctx, bannerX, bannerY, bannerW, bannerH, bannerH / 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.stroke();

  // Banner text
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.textBaseline = 'middle';

  ctx.font = `italic 900 58px ${FONT_STACK}`;
  ctx.textAlign = 'right';
  ctx.fillText('Kredivo', splitX - 72, bannerY + bannerH / 2 + 2);

  ctx.font = `italic 700 44px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText('x', splitX - 26, bannerY + bannerH / 2 + 1);

  ctx.font = `italic 900 56px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.fillText('CellphoneS', splitX + 42, bannerY + bannerH / 2 + 2);
  ctx.restore();

  // Subtitle pill: "Từ ngày 21 - 27/12 | CPS 141 NVC Cần Thơ"
  const cleanDate = dateRangeText.trim() || 'Từ ngày ...';
  const cleanStore = storeName.trim();
  const subtitleText = cleanStore ? `${cleanDate}  |  ${cleanStore}` : cleanDate;

  ctx.font = `800 34px ${FONT_STACK}`;
  const measuredW = ctx.measureText(subtitleText).width;
  const pillW = Math.min(1440, Math.max(820, measuredW + 148));
  const pillH = 56;
  const pillX = centerX - pillW / 2;
  const pillY = 314;

  ctx.save();
  ctx.shadowColor = 'rgba(13, 94, 189, 0.16)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#38A2F7';
  ctx.stroke();
  ctx.restore();

  // Mini calendar icon + centered text
  const textAreaMax = pillW - 110;
  let subFontSize = 33;
  while (subFontSize > 20) {
    ctx.font = `800 ${subFontSize}px ${FONT_STACK}`;
    if (ctx.measureText(subtitleText).width <= textAreaMax) break;
    subFontSize -= 2;
  }
  const finalSubW = ctx.measureText(subtitleText).width;
  const iconSize = 36;
  const iconGap = 16;
  const groupStartX = centerX - (iconSize + iconGap + finalSubW) / 2;

  drawMiniCalendarIcon(
    ctx,
    groupStartX + iconSize / 2,
    pillY + pillH / 2,
    iconSize,
    '#1A5DC9',
    '#2796F7'
  );

  ctx.fillStyle = '#0D2657';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(subtitleText, groupStartX + iconSize + iconGap, pillY + pillH / 2 + 1);

  ctx.restore();
}

function drawShiftPill(
  ctx: CanvasRenderingContext2D,
  shift: ShiftCode,
  x: number,
  y: number,
  w: number,
  h: number,
  fontSize: number
) {
  const style = SHIFT_STYLE_META[shift];
  const r = h / 2;

  ctx.save();
  // Bottom 3D lip
  drawRoundedRect(ctx, x, y + 4, w, h, r);
  ctx.fillStyle = style.shadow;
  ctx.fill();

  // Main pill body
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = style.bg;
  ctx.fill();

  // Subtle top sheen
  drawRoundedRect(ctx, x + 2, y + 1, w - 4, h * 0.45, r);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fill();

  // Label
  ctx.fillStyle = style.text;
  ctx.font = `800 ${fontSize}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shift, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

function drawScheduleTable(
  ctx: CanvasRenderingContext2D,
  data: WeeklyScheduleData
) {
  const rowCount = Math.max(1, data.rows.length);
  const tableH = HEADER_H + rowCount * ROW_H;

  ctx.save();
  // Outer card drop shadow + white background
  ctx.save();
  ctx.shadowColor = 'rgba(13, 83, 178, 0.2)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, TABLE_X, TABLE_Y, TABLE_W, tableH, 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Clip inside rounded table
  ctx.save();
  drawRoundedRect(ctx, TABLE_X, TABLE_Y, TABLE_W, tableH, 34);
  ctx.clip();

  // Header blue gradient
  const headerGrad = ctx.createLinearGradient(
    TABLE_X,
    TABLE_Y,
    TABLE_X,
    TABLE_Y + HEADER_H
  );
  headerGrad.addColorStop(0, '#1B95FC');
  headerGrad.addColorStop(1, '#0C6FE1');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(TABLE_X, TABLE_Y, TABLE_W, HEADER_H);

  // Subtle alternating row tint
  for (let i = 0; i < rowCount; i += 1) {
    const ry = TABLE_Y + HEADER_H + i * ROW_H;
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#F8FCFF';
    ctx.fillRect(TABLE_X, ry, TABLE_W, ROW_H);
  }

  // Horizontal row dividers
  ctx.strokeStyle = '#CBE7FF';
  ctx.lineWidth = 2;
  for (let i = 1; i < rowCount; i += 1) {
    const ry = TABLE_Y + HEADER_H + i * ROW_H;
    ctx.beginPath();
    ctx.moveTo(TABLE_X, ry);
    ctx.lineTo(TABLE_X + TABLE_W, ry);
    ctx.stroke();
  }

  // Vertical column dividers (body)
  ctx.strokeStyle = '#CBE7FF';
  ctx.lineWidth = 2;
  for (let c = 0; c < 7; c += 1) {
    const vx = TABLE_X + NAME_COL_W + c * DAY_COL_W;
    ctx.beginPath();
    ctx.moveTo(vx, TABLE_Y + HEADER_H);
    ctx.lineTo(vx, TABLE_Y + tableH);
    ctx.stroke();
  }

  // Vertical column dividers (header)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let c = 0; c < 7; c += 1) {
    const vx = TABLE_X + NAME_COL_W + c * DAY_COL_W;
    ctx.beginPath();
    ctx.moveTo(vx, TABLE_Y);
    ctx.lineTo(vx, TABLE_Y + HEADER_H);
    ctx.stroke();
  }

  // Header column 0 icon
  drawMiniCalendarIcon(
    ctx,
    TABLE_X + NAME_COL_W / 2,
    TABLE_Y + HEADER_H / 2,
    48,
    '#0A5AC2',
    '#66C2FF'
  );

  // Header day labels
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 36px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  DAY_KEYS.forEach((day, idx) => {
    const cx = TABLE_X + NAME_COL_W + idx * DAY_COL_W + DAY_COL_W / 2;
    ctx.fillText(day, cx, TABLE_Y + HEADER_H / 2 + 2);
  });

  // Staff rows
  data.rows.forEach((row, rIdx) => {
    const ry = TABLE_Y + HEADER_H + rIdx * ROW_H;
    const midY = ry + ROW_H / 2;

    // Staff name
    ctx.fillStyle = '#0D2657';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const displayName = row.name.trim() || `NV ${rIdx + 1}`;
    drawFittedText(
      ctx,
      displayName,
      TABLE_X + NAME_COL_W / 2,
      midY + 1,
      NAME_COL_W - 28,
      36,
      '800'
    );

    // 7 shift pills
    DAY_KEYS.forEach((day, dIdx) => {
      const shift = row.shifts[day] ?? 'OFF';
      const cellX = TABLE_X + NAME_COL_W + dIdx * DAY_COL_W;
      const pillW = DAY_COL_W - 28;
      const pillH = 66;
      const px = cellX + (DAY_COL_W - pillW) / 2;
      const py = midY - pillH / 2 - 2;
      drawShiftPill(ctx, shift, px, py, pillW, pillH, 33);
    });
  });

  ctx.restore();

  // Outer blue border + thin white inner highlight
  drawRoundedRect(ctx, TABLE_X, TABLE_Y, TABLE_W, tableH, 34);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  drawRoundedRect(ctx, TABLE_X + 2, TABLE_Y + 2, TABLE_W - 4, tableH - 4, 32);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#188DF8';
  ctx.stroke();

  ctx.restore();

  return TABLE_Y + tableH;
}

function drawMegaphoneIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.28);

  // Handle
  drawRoundedRect(ctx, -12, 10, 14, 24, 6);
  ctx.fillStyle = '#0D47A1';
  ctx.fill();

  // Cone body (white)
  ctx.beginPath();
  ctx.moveTo(-26, -4);
  ctx.lineTo(18, -22);
  ctx.lineTo(18, 22);
  ctx.lineTo(-26, 6);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  // Red front rim
  ctx.beginPath();
  ctx.ellipse(19, 0, 8, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#E6192E';
  ctx.fill();

  // Red back cap
  drawRoundedRect(ctx, -32, -8, 12, 18, 5);
  ctx.fillStyle = '#E6192E';
  ctx.fill();

  // Sound wave lines
  ctx.strokeStyle = '#FFC107';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(32, -10);
  ctx.lineTo(42, -16);
  ctx.moveTo(34, 2);
  ctx.lineTo(45, 2);
  ctx.stroke();

  ctx.restore();
}

function drawLegendBox(
  ctx: CanvasRenderingContext2D,
  topY: number,
  data: WeeklyScheduleData
) {
  const boxX = TABLE_X;
  const boxY = topY + 24;
  const boxW = 994;
  const boxH = LEGEND_H - 24;

  ctx.save();
  // White box shadow & fill
  ctx.save();
  ctx.shadowColor = 'rgba(13, 83, 178, 0.16)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#2A98F8';
  ctx.stroke();
  ctx.restore();

  // Header tab: "Chú thích ca"
  const tabX = boxX + 26;
  const tabY = topY;
  const tabW = 398;
  const tabH = 58;

  ctx.save();
  ctx.shadowColor = 'rgba(10, 90, 194, 0.25)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  drawRoundedRect(ctx, tabX, tabY, tabW, tabH, 29);
  const tabGrad = ctx.createLinearGradient(tabX, tabY, tabX + tabW, tabY + tabH);
  tabGrad.addColorStop(0, '#1B95FC');
  tabGrad.addColorStop(1, '#0C68D8');
  ctx.fillStyle = tabGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.restore();

  // Megaphone icon overlapping left edge of header tab
  drawMegaphoneIcon(ctx, tabX + 38, tabY + 26);

  // Header tab text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 32px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Chú thích ca', tabX + 100, tabY + tabH / 2 + 1);

  // Legend 4 rows
  const startY = boxY + 46;
  const rowStep = 50;
  const pillX = boxX + 34;
  const pillW = 148;
  const pillH = 38;

  SHIFT_CODES.forEach((code, idx) => {
    const ry = startY + idx * rowStep;
    drawShiftPill(ctx, code, pillX, ry, pillW, pillH, 24);

    ctx.fillStyle = '#0D2657';
    ctx.font = `800 26px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(':', pillX + pillW + 22, ry + pillH / 2);

    const desc = data.legend[code] ?? '';
    drawFittedText(
      ctx,
      desc,
      pillX + pillW + 46,
      ry + pillH / 2 + 1,
      boxW - (pillW + 104),
      26,
      '700'
    );
  });

  ctx.restore();
}

function drawCalendarClockIllustration(
  ctx: CanvasRenderingContext2D,
  topY: number
) {
  const cx = 1310;
  const cy = topY + 150;

  ctx.save();

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(cx + 12, cy + 114, 185, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 72, 160, 0.18)';
  ctx.fill();

  // --- Tilted 3D Desk Calendar ---
  ctx.save();
  ctx.translate(cx - 38, cy - 8);
  ctx.rotate(-0.11);

  // Back blue stand flap
  ctx.fillStyle = '#0D67D6';
  drawRoundedRect(ctx, -140, -88, 250, 200, 26);
  ctx.fill();

  // Main white calendar body
  ctx.save();
  ctx.shadowColor = 'rgba(13, 83, 178, 0.22)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, -124, -96, 250, 202, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Blue top header bar
  ctx.save();
  drawRoundedRect(ctx, -124, -96, 250, 56, 22);
  ctx.clip();
  const calTopGrad = ctx.createLinearGradient(-124, -96, 126, -40);
  calTopGrad.addColorStop(0, '#22A2FF');
  calTopGrad.addColorStop(1, '#0C6FE1');
  ctx.fillStyle = calTopGrad;
  ctx.fillRect(-124, -96, 250, 56);
  ctx.restore();

  // 3 Binding rings on top
  const ringXs = [-76, 0, 76];
  for (const rx of ringXs) {
    drawRoundedRect(ctx, rx - 10, -118, 20, 40, 10);
    const ringGrad = ctx.createLinearGradient(rx - 10, -118, rx + 10, -78);
    ringGrad.addColorStop(0, '#59C6FF');
    ringGrad.addColorStop(1, '#0A64CE');
    ctx.fillStyle = ringGrad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
  }

  // Calendar grid squares (4x3)
  const gridStartX = -96;
  const gridStartY = -20;
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      drawRoundedRect(
        ctx,
        gridStartX + c * 50,
        gridStartY + r * 38,
        36,
        24,
        6
      );
      ctx.fillStyle = r === 1 && c === 1 ? '#BCE7FF' : '#D9E4F2';
      ctx.fill();
    }
  }
  ctx.restore();

  // --- Overlapping Circular Clock ---
  const clockX = cx + 108;
  const clockY = cy + 36;
  const clockR = 82;

  ctx.save();
  ctx.shadowColor = 'rgba(8, 72, 160, 0.25)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;

  // Outer blue rim
  ctx.beginPath();
  ctx.arc(clockX, clockY, clockR, 0, Math.PI * 2);
  const rimGrad = ctx.createLinearGradient(
    clockX - clockR,
    clockY - clockR,
    clockX + clockR,
    clockY + clockR
  );
  rimGrad.addColorStop(0, '#44BCFF');
  rimGrad.addColorStop(1, '#0B63CE');
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.restore();

  // Inner white face
  ctx.beginPath();
  ctx.arc(clockX, clockY, clockR - 13, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Subtle inner rim
  ctx.beginPath();
  ctx.arc(clockX, clockY, clockR - 13, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#CFE8FF';
  ctx.stroke();

  // 12 Hour ticks
  for (let i = 0; i < 12; i += 1) {
    const angle = (i * Math.PI) / 6;
    const isQuarter = i % 3 === 0;
    const rOuter = clockR - 20;
    const rInner = isQuarter ? clockR - 32 : clockR - 27;
    ctx.beginPath();
    ctx.moveTo(
      clockX + Math.cos(angle) * rInner,
      clockY + Math.sin(angle) * rInner
    );
    ctx.lineTo(
      clockX + Math.cos(angle) * rOuter,
      clockY + Math.sin(angle) * rOuter
    );
    ctx.strokeStyle = isQuarter ? '#0D47A1' : '#94A3B8';
    ctx.lineWidth = isQuarter ? 4.5 : 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Clock hands (12:15 style crisp look)
  ctx.strokeStyle = '#0D2657';
  ctx.lineCap = 'round';

  // Minute hand (up)
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(clockX, clockY);
  ctx.lineTo(clockX, clockY - 40);
  ctx.stroke();

  // Hour hand (down-right)
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(clockX, clockY);
  ctx.lineTo(clockX + 28, clockY + 18);
  ctx.stroke();

  // Center pin
  ctx.beginPath();
  ctx.arc(clockX, clockY, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#E6192E';
  ctx.fill();

  ctx.restore();
}

export function getSchedulePosterDimensions(rowCount: number): {
  width: number;
  height: number;
} {
  const safeRows = Math.max(1, rowCount);
  const tableBottom = TABLE_Y + HEADER_H + safeRows * ROW_H;
  const height = tableBottom + BOTTOM_GAP + LEGEND_H + BOTTOM_PAD;
  return { width: POSTER_WIDTH, height };
}

/**
 * Renders the Kredivo x CellphoneS weekly shift schedule poster onto an HTMLCanvasElement.
 * Works 100% client-side across desktop & mobile browsers without external image dependencies.
 */
export function renderSchedulePosterToCanvas(
  canvas: HTMLCanvasElement,
  data: WeeklyScheduleData
): void {
  const { width, height } = getSchedulePosterDimensions(data.rows.length);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);

  drawBackground(ctx, width, height);
  drawTopBrands(ctx, width / 2);
  drawTitleAndBanner(ctx, width / 2, data.dateRangeText, data.storeName);
  const tableBottom = drawScheduleTable(ctx, data);
  const bottomTop = tableBottom + BOTTOM_GAP;
  drawLegendBox(ctx, bottomTop, data);
  drawCalendarClockIllustration(ctx, bottomTop);
}

/**
 * Builds a clean filename for downloading the PNG poster.
 */
export function buildScheduleFilename(dateRangeText: string): string {
  const slug = dateRangeText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `lich-ca-lam-viec${slug ? `-${slug}` : ''}.png`;
}

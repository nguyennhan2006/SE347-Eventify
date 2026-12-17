/**
 * Seat layout generators used by the seed script.
 *
 * Every seat gets SVG coordinates (x, y = seat centre) and a rotation so the
 * frontend only has to draw what the API returns. Tier: 0 = VIP, 1 = Premium, 2 = Standard.
 */

export interface SeatSpec {
  section: string;
  row: string;
  number: number;
  x: number;
  y: number;
  rotation: number;
  tier: number;
}

export interface VenueLayout {
  width: number;
  height: number;
  stage: { x: number; y: number; width: number; height: number; label: string };
  sections: { code: string; name: string; labelX: number; labelY: number }[];
}

export interface GeneratedVenue {
  layout: VenueLayout;
  seats: SeatSpec[];
}

const ROW_LETTERS = 'ABCDEFGHIJKLMNOP';
const round1 = (n: number) => Math.round(n * 10) / 10;

interface RotatedBlockOptions {
  section: string;
  /** Centre of the first row. */
  originX: number;
  originY: number;
  /** Clockwise rotation in degrees (SVG convention). */
  angleDeg: number;
  rows: number;
  seatsInRow: (rowIndex: number) => number;
  seatGap: number;
  rowGap: number;
  tierOf: (rowIndex: number) => number;
}

/** Rows of seats in a local (u, v) grid, rotated around the block origin. */
export function rotatedBlock(o: RotatedBlockOptions): SeatSpec[] {
  const rad = (o.angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const seats: SeatSpec[] = [];
  for (let r = 0; r < o.rows; r++) {
    const n = o.seatsInRow(r);
    for (let j = 0; j < n; j++) {
      const u = (j - (n - 1) / 2) * o.seatGap;
      const v = r * o.rowGap;
      seats.push({
        section: o.section,
        row: ROW_LETTERS[r],
        number: j + 1,
        x: round1(o.originX + u * cos - v * sin),
        y: round1(o.originY + u * sin + v * cos),
        rotation: o.angleDeg,
        tier: o.tierOf(r),
      });
    }
  }
  return seats;
}

interface CurvedBlockOptions {
  section: string;
  centerX: number;
  startY: number;
  rows: number;
  seatsPerRow: number;
  seatGap: number;
  rowGap: number;
  /** Rows bend towards the stage: y += curve * (x - axisX)^2. */
  curve: number;
  axisX: number;
  tierOf: (rowIndex: number) => number;
}

export function curvedBlock(o: CurvedBlockOptions): SeatSpec[] {
  const seats: SeatSpec[] = [];
  for (let r = 0; r < o.rows; r++) {
    for (let j = 0; j < o.seatsPerRow; j++) {
      const x = o.centerX + (j - (o.seatsPerRow - 1) / 2) * o.seatGap;
      const dx = x - o.axisX;
      const slope = 2 * o.curve * dx;
      seats.push({
        section: o.section,
        row: ROW_LETTERS[r],
        number: j + 1,
        x: round1(x),
        y: round1(o.startY + r * o.rowGap + o.curve * dx * dx),
        rotation: round1((Math.atan(slope) * 180) / Math.PI),
        tier: o.tierOf(r),
      });
    }
  }
  return seats;
}

/** Concert theatre: a widening centre block plus two angled wings (≈235 seats). */
export function theatreFan(): GeneratedVenue {
  const width = 1100;
  const wing = (section: string, originX: number, angleDeg: number) =>
    rotatedBlock({
      section,
      originX,
      originY: 205,
      angleDeg,
      rows: 9,
      seatsInRow: () => 5,
      seatGap: 34,
      rowGap: 36,
      tierOf: (r) => (r < 3 ? 1 : 2),
    });
  const seats = [
    ...wing('L', 205, 22),
    ...rotatedBlock({
      section: 'C',
      originX: width / 2,
      originY: 180,
      angleDeg: 0,
      rows: 10,
      seatsInRow: (r) => 10 + r,
      seatGap: 34,
      rowGap: 36,
      tierOf: (r) => (r < 3 ? 0 : r < 7 ? 1 : 2),
    }),
    ...wing('R', width - 205, -22),
  ];
  return {
    layout: {
      width,
      height: 560,
      stage: { x: 375, y: 24, width: 350, height: 92, label: 'SÂN KHẤU' },
      sections: [
        { code: 'L', name: 'Cánh trái', labelX: 150, labelY: 160 },
        { code: 'C', name: 'Khu trung tâm', labelX: width / 2, labelY: 150 },
        { code: 'R', name: 'Cánh phải', labelX: width - 150, labelY: 160 },
      ],
    },
    seats,
  };
}

/** Concert hall: two curved blocks split by a centre aisle (192 seats). */
export function concertHall(): GeneratedVenue {
  const width = 1000;
  const block = (section: string, centerX: number) =>
    curvedBlock({
      section,
      centerX,
      startY: 160,
      rows: 12,
      seatsPerRow: 8,
      seatGap: 32,
      rowGap: 34,
      curve: 28 / (500 * 500),
      axisX: width / 2,
      tierOf: (r) => (r < 3 ? 0 : r < 8 ? 1 : 2),
    });
  return {
    layout: {
      width,
      height: 590,
      stage: { x: 300, y: 24, width: 400, height: 80, label: 'SÂN KHẤU' },
      sections: [
        { code: 'A', name: 'Khu A', labelX: 320, labelY: 132 },
        { code: 'B', name: 'Khu B', labelX: 680, labelY: 132 },
      ],
    },
    seats: [...block('A', 320), ...block('B', 680)],
  };
}

/** Small black-box studio for theatre and stand-up (112 seats). */
export function blackBoxStudio(): GeneratedVenue {
  const width = 900;
  const block = (section: string, centerX: number) =>
    curvedBlock({
      section,
      centerX,
      startY: 150,
      rows: 8,
      seatsPerRow: 7,
      seatGap: 32,
      rowGap: 36,
      curve: 0,
      axisX: width / 2,
      tierOf: (r) => (r < 2 ? 0 : r < 5 ? 1 : 2),
    });
  return {
    layout: {
      width,
      height: 470,
      stage: { x: 250, y: 24, width: 400, height: 70, label: 'SÂN KHẤU' },
      sections: [
        { code: 'T', name: 'Dãy trái', labelX: 330, labelY: 122 },
        { code: 'P', name: 'Dãy phải', labelX: 570, labelY: 122 },
      ],
    },
    seats: [...block('T', 330), ...block('P', 570)],
  };
}

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { TicketDto } from '@eventify/contracts';
import { LucideMapPin } from '@lucide/angular';
import { create } from 'qrcode';
import { formatDateShort, formatTime, formatVnd } from '../../core/format';

export const TICKET_STATUS = {
  VALID: { label: 'Hợp lệ', tone: 'success' },
  USED: { label: 'Đã check-in', tone: '' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
} as const;

/** QR code as one SVG path (one 1x1 square per dark module): crisp at any size, no canvas. */
function qrPath(text: string): { size: number; d: string } {
  const { size, data } = create(text, { errorCorrectionLevel: 'M' }).modules;
  let d = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (data[y * size + x]) d += `M${x} ${y}h1v1h-1z`;
  }
  return { size, d };
}

/** Full e-ticket: details on top, QR below a perforated tear line. */
@Component({
  selector: 'app-ticket-stub',
  imports: [LucideMapPin],
  templateUrl: './ticket-stub.html',
  styleUrl: './ticket-stub.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketStub {
  readonly ticket = input.required<TicketDto>();
  readonly large = input(false);

  protected readonly qr = computed(() => qrPath(this.ticket().code));
  protected readonly status = computed(() => TICKET_STATUS[this.ticket().status]);
  protected readonly seat = computed(() => this.ticket().seatLabel.split(' · ').at(-1));

  protected readonly formatDateShort = formatDateShort;
  protected readonly formatTime = formatTime;
  protected readonly formatVnd = formatVnd;
}

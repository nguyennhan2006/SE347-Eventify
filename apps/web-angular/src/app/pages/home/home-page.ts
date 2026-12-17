import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type {
  ArtistSummaryDto,
  CategoryDto,
  DataEnvelope,
  EventSummaryDto,
  Paginated,
} from '@eventify/contracts';
import {
  LucideArmchair,
  LucideArrowRight,
  LucideCalendarDays,
  LucideDynamicIcon,
  LucideMapPin,
  LucideMousePointerClick,
  LucideQrCode,
  LucideSearch,
  LucideShieldCheck,
  LucideTicket,
  LucideZap,
} from '@lucide/angular';
import { API } from '../../core/api';
import { formatDateShort, formatVnd } from '../../core/format';
import { ArtistCard } from '../../features/artists/artist-card';
import { EventCard } from '../../features/events/event-card';
import { EventCover } from '../../features/events/event-cover';
import { categoryIcon } from '../../features/events/event-utils';
import { DateField } from '../../shared/date-field';

const list = (query: string) => `${API}/events?${query}`;

@Component({
  selector: 'app-home-page',
  imports: [
    DateField,
    RouterLink,
    EventCard,
    ArtistCard,
    EventCover,
    LucideDynamicIcon,
    LucideArmchair,
    LucideArrowRight,
    LucideCalendarDays,
    LucideMapPin,
    LucideSearch,
    LucideShieldCheck,
    LucideTicket,
    LucideZap,
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly router = inject(Router);

  protected readonly categories = httpResource<DataEnvelope<CategoryDto[]>>(
    () => `${API}/categories`,
  );
  protected readonly artists = httpResource<DataEnvelope<ArtistSummaryDto[]>>(
    () => `${API}/artists`,
  );
  protected readonly cities = httpResource<DataEnvelope<string[]>>(() => `${API}/cities`);
  protected readonly upcoming = httpResource<Paginated<EventSummaryDto>>(() =>
    list('sort=date&pageSize=8'),
  );
  /** Also feeds the hero collage (its first three events). */
  protected readonly popular = httpResource<Paginated<EventSummaryDto>>(() =>
    list('sort=popular&pageSize=4'),
  );

  protected readonly steps = [
    {
      icon: LucideMousePointerClick,
      title: 'Chọn sự kiện',
      text: 'Lọc theo thể loại, thành phố và ngày để tìm đúng đêm diễn bạn muốn.',
    },
    {
      icon: LucideArmchair,
      title: 'Chọn ghế trên sơ đồ',
      text: 'Xem giá từng khu, chọn tối đa 6 ghế. Ghế được giữ riêng cho bạn 5 phút.',
    },
    {
      icon: LucideQrCode,
      title: 'Nhận vé QR',
      text: 'Thanh toán xong là có vé điện tử. Đưa mã QR ở cửa để vào.',
    },
  ];
  protected readonly skeletons = [0, 1, 2, 3];

  protected search(q: string, city: string, date: string): void {
    void this.router.navigate(['/explore'], {
      queryParams: {
        q: q.trim() || null,
        city: city || null,
        from: date || null,
        to: date || null,
      },
    });
  }

  protected readonly icon = categoryIcon;
  protected readonly formatDateShort = formatDateShort;
  protected readonly formatVnd = formatVnd;
}

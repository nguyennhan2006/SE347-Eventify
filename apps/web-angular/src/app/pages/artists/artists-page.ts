import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { ArtistSummaryDto, CategoryDto, DataEnvelope } from '@eventify/contracts';
import { LucideMicVocal, LucideSearch, LucideSearchX } from '@lucide/angular';
import { API } from '../../core/api';
import { ArtistCard } from '../../features/artists/artist-card';
import { CategoryChips } from '../../features/events/category-chips';

/** "Sóng Đêm" -> "song dem": accent-insensitive matching. */
const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

@Component({
  selector: 'app-artists-page',
  imports: [ArtistCard, CategoryChips, LucideMicVocal, LucideSearch, LucideSearchX],
  template: `
    <div class="page">
      <header class="head">
        <p class="kicker"><svg lucideMicVocal aria-hidden="true"></svg> Nghệ sĩ</p>
        <h1>Gặp gỡ <span class="text-gradient">thần tượng</span> của bạn</h1>
        <p class="muted">
          Theo dõi nghệ sĩ để mọi show sắp tới của họ hiện trong Lịch của bạn, kể cả show chưa mở
          bán.
        </p>
        <label class="search">
          <svg lucideSearch aria-hidden="true"></svg>
          <span class="sr-only">Tìm nghệ sĩ</span>
          <input
            class="field"
            placeholder="Tìm theo tên hoặc dòng nhạc..."
            [value]="q()"
            (input)="q.set($any($event.target).value)"
          />
        </label>
      </header>

      @if (res.hasValue()) {
        <app-category-chips
          [categories]="genres()"
          [value]="genre() ?? ''"
          [showCounts]="true"
          (pick)="pick($event)"
        />
        @if (shown().length) {
          <div class="artist-grid list">
            @for (a of shown(); track a.id; let i = $index) {
              <app-artist-card class="card-in" [style.--i]="i" [artist]="a" />
            }
          </div>
        } @else {
          <div class="empty">
            <svg lucideSearchX aria-hidden="true"></svg>
            <h2>Không có nghệ sĩ phù hợp</h2>
            <p>Thử từ khóa khác hoặc chọn "Tất cả".</p>
          </div>
        }
      } @else if (res.error()) {
        <p class="alert">Không tải được danh sách nghệ sĩ. Thử tải lại trang.</p>
      } @else {
        <div class="artist-grid list">
          @for (s of [0, 1, 2, 3, 4, 5]; track s) {
            <div class="skeleton" style="aspect-ratio: 4 / 5"></div>
          }
        </div>
      }
      <p class="note">Nghệ sĩ, tiểu sử và bài hát là dữ liệu demo. Ảnh minh họa từ Unsplash.</p>
    </div>
  `,
  styles: `
    .head {
      display: grid;
      gap: 0.75rem;
      margin-bottom: 1.5rem;
      & h1 {
        font-size: clamp(1.75rem, 4vw, 2.5rem);
        font-weight: 800;
      }
    }
    .kicker {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--color-primary-soft);
      & svg {
        width: 1rem;
        height: 1rem;
      }
    }
    .muted {
      max-width: 40rem;
      color: var(--color-muted);
    }
    .search {
      position: relative;
      max-width: 28rem;
      & svg {
        position: absolute;
        top: 50%;
        left: 0.875rem;
        width: 1.1rem;
        height: 1.1rem;
        translate: 0 -50%;
        color: var(--color-subtle);
      }
      & .field {
        padding-left: 2.5rem;
      }
    }
    .list {
      margin-top: 1.25rem;
    }
    .note {
      margin-top: 2rem;
      font-size: 0.75rem;
      color: var(--color-subtle);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArtistsPage {
  /** Query param ?genre=. */
  readonly genre = input<string>();
  protected readonly q = signal('');

  private readonly router = inject(Router);
  protected readonly res = httpResource<DataEnvelope<ArtistSummaryDto[]>>(() => `${API}/artists`);
  private readonly all = computed(() => (this.res.hasValue() ? this.res.value().data : []));

  /** Genres shaped like categories so the explore page's chips can show them. */
  protected readonly genres = computed<CategoryDto[]>(() => {
    const count = new Map<string, number>();
    for (const a of this.all()) count.set(a.genre, (count.get(a.genre) ?? 0) + 1);
    return [...count].map(([g, n]) => ({ id: g, slug: g, name: g, eventCount: n }));
  });

  protected readonly shown = computed(() => {
    const q = fold(this.q().trim());
    return this.all().filter(
      (a) =>
        (!this.genre() || a.genre === this.genre()) &&
        (!q || fold(`${a.name} ${a.genre} ${a.role}`).includes(q)),
    );
  });

  protected pick(genre: string): void {
    void this.router.navigate([], { queryParams: { genre: genre || null }, replaceUrl: true });
  }
}

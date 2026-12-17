import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type {
  ArtistDetailDto,
  ArtistSummaryDto,
  DataEnvelope,
  EventSummaryDto,
  Paginated,
} from '@eventify/contracts';
import {
  LucideCalendarX,
  LucideChevronRight,
  LucideMusic,
  LucideSearchX,
  LucideStar,
} from '@lucide/angular';
import { API, errorMessage } from '../../core/api';
import { Timeline } from '../../core/timeline';
import { ArtistCard } from '../../features/artists/artist-card';
import { EventCard } from '../../features/events/event-card';
import { FollowButton } from '../../features/events/follow-button';

@Component({
  selector: 'app-artist-page',
  imports: [
    RouterLink,
    ArtistCard,
    EventCard,
    FollowButton,
    LucideCalendarX,
    LucideChevronRight,
    LucideMusic,
    LucideSearchX,
    LucideStar,
  ],
  templateUrl: './artist-page.html',
  styleUrl: './artist-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArtistPage {
  /** Route param :slug. */
  readonly slug = input.required<string>();

  private readonly timeline = inject(Timeline);
  protected readonly res = httpResource<DataEnvelope<ArtistDetailDto>>(
    () => `${API}/artists/${encodeURIComponent(this.slug())}`,
  );
  protected readonly artist = computed(() => (this.res.hasValue() ? this.res.value().data : null));
  protected readonly bio = computed(() => this.artist()?.bio.split(/\n{2,}/) ?? []);

  /** Only events where the artist is already announced: a secret guest stays secret here too. */
  protected readonly events = httpResource<Paginated<EventSummaryDto>>(
    () => `${API}/events?artist=${encodeURIComponent(this.slug())}&sort=date&pageSize=48`,
  );

  private readonly all = httpResource<DataEnvelope<ArtistSummaryDto[]>>(() => `${API}/artists`);
  /** Same genre first, then whoever has the most shows coming up. */
  protected readonly similar = computed(() => {
    const a = this.artist();
    if (!a || !this.all.hasValue()) return [];
    return this.all
      .value()
      .data.filter((x) => x.id !== a.id)
      .sort((x, y) => Number(y.genre === a.genre) - Number(x.genre === a.genre))
      .slice(0, 4);
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const a = this.artist();
      if (a) title.setTitle(`${a.name} · Nghệ sĩ · Eventify`);
    });
    // A follow changes the follower count: fetch it again once the server has it.
    effect(() => {
      if (this.timeline.changed()) untracked(() => this.res.reload());
    });
  }

  protected readonly errorMessage = errorMessage;
}

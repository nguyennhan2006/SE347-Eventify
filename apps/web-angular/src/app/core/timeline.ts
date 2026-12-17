import { HttpClient, httpResource } from '@angular/common/http';
import {
  computed,
  inject,
  Injectable,
  linkedSignal,
  signal,
  type WritableSignal,
} from '@angular/core';
import { Router } from '@angular/router';
import type { DataEnvelope, TimelineItemDto } from '@eventify/contracts';
import { firstValueFrom } from 'rxjs';
import { API, errorMessage } from './api';
import { Auth } from './auth';
import { Toasts } from './toast';

const DAY = 86_400_000;

/** The signed-in user's timeline and followed events: shared by the nav badge, the timeline and event pages. */
@Injectable({ providedIn: 'root' })
export class Timeline {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly res = httpResource<DataEnvelope<TimelineItemDto[]>>(() =>
    this.auth.user() ? `${API}/me/timeline` : undefined,
  );
  readonly items = computed(() => (this.res.hasValue() ? this.res.value().data : []));

  private readonly followRes = httpResource<DataEnvelope<string[]>>(() =>
    this.auth.user() ? `${API}/me/favorites` : undefined,
  );
  /** Followed event ids; flipped at once on click, put back if the server refuses. */
  readonly following = linkedSignal(
    () => new Set(this.followRes.hasValue() ? this.followRes.value().data : []),
  );

  private readonly artistRes = httpResource<DataEnvelope<string[]>>(() =>
    this.auth.user() ? `${API}/me/artists` : undefined,
  );
  /** Followed artist ids: their announced shows land on the timeline like followed events. */
  readonly followingArtists = linkedSignal(
    () => new Set(this.artistRes.hasValue() ? this.artistRes.value().data : []),
  );

  /** Bumped after each follow the server accepted, for pages that show follower counts. */
  readonly changed = signal(0);

  /** A coarse clock for "in 2 hours" labels and the badge. */
  readonly now = signal(Date.now());

  /** Sessions with something happening in the next 24 hours: the nav badge. */
  readonly soon = computed(() => {
    const now = this.now();
    return this.items().filter((i) =>
      i.milestones.some((m) => {
        const t = Date.parse(m.at);
        return t > now && t - now < DAY;
      }),
    ).length;
  });

  constructor() {
    setInterval(() => this.now.set(Date.now()), 30_000);
  }

  toggleFollow(eventId: string): Promise<void> {
    return this.toggle(this.following, `${API}/me/favorites/${eventId}`, eventId);
  }

  toggleArtist(artistId: string): Promise<void> {
    return this.toggle(this.followingArtists, `${API}/me/artists/${artistId}`, artistId);
  }

  private async toggle(ids: WritableSignal<Set<string>>, url: string, id: string): Promise<void> {
    if (!this.auth.user()) {
      void this.router.navigate(['/login'], { queryParams: { next: this.router.url } });
      return;
    }
    const before = ids();
    const was = before.has(id);
    const next = new Set(before);
    if (was) next.delete(id);
    else next.add(id);
    ids.set(next);
    try {
      await firstValueFrom(was ? this.http.delete(url) : this.http.put(url, null));
      this.res.reload();
      this.changed.update((n) => n + 1);
    } catch (error) {
      ids.set(before);
      this.toasts.show(errorMessage(error), 'error');
    }
  }
}

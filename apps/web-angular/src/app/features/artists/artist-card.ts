import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ArtistRefDto, ArtistSummaryDto } from '@eventify/contracts';
import { Tilt } from '../../shared/tilt';
import { FollowButton } from '../events/follow-button';

/** Portrait card linking to the artist's profile; lists and lineups both use it. */
@Component({
  selector: 'app-artist-card',
  imports: [RouterLink, FollowButton],
  hostDirectives: [Tilt],
  template: `
    @let a = artist();
    <a class="card" [routerLink]="['/artists', a.slug]" [style.--h]="a.accentHue">
      <img [src]="a.imageUrl" alt="" loading="lazy" decoding="async" />
      <div class="info">
        @if (badge()) {
          <span class="badge">{{ badge() }}</span>
        }
        <h3>{{ a.name }}</h3>
        <p>{{ a.genre }} · {{ a.role }}</p>
        @if (a.upcomingCount !== undefined) {
          <p class="stats">{{ a.upcomingCount }} show · {{ a.followerCount }} theo dõi</p>
        }
      </div>
    </a>
    <app-follow-button class="follow" [artistId]="a.id" [compact]="true" />
  `,
  styles: `
    :host {
      position: relative;
      display: block;
    }
    .card {
      position: relative;
      display: block;
      height: 100%;
      aspect-ratio: 4 / 5;
      overflow: hidden;
      border: 1px solid var(--color-line);
      border-radius: var(--radius-2xl);
      background: linear-gradient(160deg, hsl(var(--h) 70% 45%), hsl(var(--h) 60% 18%));
      isolation: isolate;
      &::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(
          to top,
          rgb(from var(--color-bg) r g b / 0.95),
          hsl(var(--h) 60% 20% / 0.35) 55%,
          transparent
        );
      }
      &:hover img {
        scale: 1.06;
      }
      &:focus-visible {
        outline: 2px solid var(--color-primary-soft);
        outline-offset: 2px;
      }
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      /* Slides against the tilt (shared/tilt.ts) so the portrait seems to sit deeper. */
      translate: calc(var(--px, 0) * -6px) calc(var(--py, 0) * -6px);
      transition:
        scale 500ms var(--ease-out),
        translate 300ms var(--ease-out);
    }
    .info {
      position: absolute;
      inset: auto 0 0;
      z-index: 1;
      display: grid;
      gap: 0.2rem;
      padding: 0.875rem;
    }
    .badge {
      justify-self: start;
      margin-bottom: 0.25rem;
      padding: 0.15rem 0.55rem;
      border-radius: 999px;
      background: hsl(var(--h) 80% 60% / 0.25);
      color: hsl(var(--h) 90% 85%);
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.02em;
    }
    h3 {
      font-size: 1.125rem;
      font-weight: 800;
      line-height: 1.2;
    }
    p {
      font-size: 0.8rem;
      color: var(--color-muted);
    }
    .stats {
      color: var(--color-subtle);
    }
    .follow {
      position: absolute;
      top: 0.625rem;
      right: 0.625rem;
      z-index: 2;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArtistCard {
  readonly artist = input.required<ArtistRefDto & Partial<ArtistSummaryDto>>();
  /** Small label above the name, e.g. the lineup role. */
  readonly badge = input<string>();
}

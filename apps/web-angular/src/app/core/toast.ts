import { Injectable, signal } from '@angular/core';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';
export interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

/** Tiny toast queue; the list is drawn by app.html in a manual popover (top layer). */
@Injectable({ providedIn: 'root' })
export class Toasts {
  readonly items = signal<Toast[]>([]);
  private nextId = 0;

  show(text: string, tone: ToastTone = 'info', ms = 4500): void {
    const id = ++this.nextId;
    this.items.update((list) => [...list.slice(-3), { id, text, tone }]);
    setTimeout(() => this.dismiss(id), ms);
  }

  dismiss(id: number): void {
    this.items.update((list) => list.filter((t) => t.id !== id));
  }
}

import type { SeatDto, SeatMapLayoutDto, TicketTypeDto } from '@eventify/contracts';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SeatMap } from './SeatMap';
import { clampView, zoomAt } from './viewport';

const layout: SeatMapLayoutDto = {
  width: 200,
  height: 100,
  stage: { x: 50, y: 0, width: 100, height: 20, label: 'SÂN KHẤU' },
  sections: [{ code: 'A', name: 'Khu A', labelX: 100, labelY: 35 }],
};
const vip: TicketTypeDto = {
  id: 'vip',
  name: 'VIP',
  price: 1_500_000,
  color: '#F43F5E',
  description: null,
  remaining: 1,
  total: 3,
};
const seat = (n: number, over: Partial<SeatDto> = {}): SeatDto => ({
  id: `s${n}`,
  section: 'A',
  row: 'A',
  number: n,
  label: `Khu A · A${n}`,
  x: 40 * n,
  y: 60,
  rotation: 0,
  ticketTypeId: 'vip',
  status: 'AVAILABLE',
  heldByMe: false,
  ...over,
});

function renderMap(
  selected: string[] = [],
  seats = [seat(1), seat(2, { status: 'SOLD' }), seat(3)],
) {
  const onToggle = vi.fn();
  render(
    <SeatMap
      layout={layout}
      seats={seats}
      ticketTypes={[vip]}
      selected={selected}
      onToggle={onToggle}
    />,
  );
  return { onToggle };
}

describe('SeatMap', () => {
  it('exposes every seat as a checkbox with its state', () => {
    renderMap(['s3']);
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(3);
    expect(screen.getByRole('checkbox', { name: /A1, VIP .* còn trống/ })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByRole('checkbox', { name: /A2.*đã có người đặt/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('checkbox', { name: /A3.*đang chọn/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('toggles free seats by click and keyboard, never sold ones', async () => {
    const user = userEvent.setup();
    const { onToggle } = renderMap();
    await user.click(screen.getByRole('checkbox', { name: /A1,/ }));
    expect(onToggle).toHaveBeenLastCalledWith(expect.objectContaining({ id: 's1' }));

    await user.click(screen.getByRole('checkbox', { name: /A2,/ }));
    expect(onToggle).toHaveBeenCalledTimes(1);

    screen.getByRole('checkbox', { name: /A3,/ }).focus();
    await user.keyboard('{Enter}');
    expect(onToggle).toHaveBeenLastCalledWith(expect.objectContaining({ id: 's3' }));
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it('lets me re-pick seats held by my own booking', () => {
    renderMap([], [seat(1, { status: 'HELD', heldByMe: true }), seat(2, { status: 'HELD' })]);
    expect(screen.getByRole('checkbox', { name: /A1,/ })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('checkbox', { name: /A2,/ })).toHaveAttribute('tabindex', '-1');
  });
  it('keeps the seat tooltip while zooming with ctrl+wheel', async () => {
    const rect = { x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 100, width: 200, height: 100 };
    const spy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue({ ...rect, toJSON: () => rect } as DOMRect);
    const user = userEvent.setup();
    renderMap();
    const seat = screen.getByRole('checkbox', { name: /A1,/ });
    await user.hover(seat);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Ghế 1');

    fireEvent.wheel(seat.closest('svg')!, { deltaY: -120, ctrlKey: true });
    await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent('Ghế 1'));
    spy.mockRestore();
  });
});

describe('viewport math', () => {
  it('keeps the point under the cursor fixed while zooming', () => {
    const v = zoomAt({ k: 1, tx: 0, ty: 0 }, 2, 50, 25, 200, 100);
    expect(v).toEqual({ k: 2, tx: -50, ty: -25 });
    // Content point (50, 25) still maps to screen (50, 25).
    expect(50 * v.k + v.tx).toBe(50);
  });

  it('never zooms out past the whole map or pans off its edges', () => {
    expect(zoomAt({ k: 1, tx: 0, ty: 0 }, 0.5, 100, 50, 200, 100)).toEqual({ k: 1, tx: 0, ty: 0 });
    expect(clampView({ k: 2, tx: 50, ty: -500 }, 200, 100)).toEqual({ k: 2, tx: 0, ty: -100 });
  });
});

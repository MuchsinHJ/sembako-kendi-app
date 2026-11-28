import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { useKeyboardBottomStyle, useVirtualKeyboard } from './useVirtualKeyboard';

function Probe() {
  const kb = useVirtualKeyboard();
  const style = useKeyboardBottomStyle();
  return (
    <div>
      <input aria-label="uang" />
      <footer data-testid="footer" style={style}>
        {kb.open ? 'terbuka' : 'tertutup'}
      </footer>
    </div>
  );
}

/** visualViewport tiruan: tinggi layar 800, keyboard menutupi 300px bawah. */
function mockViewport(height: number, offsetTop = 0) {
  const listeners = new Map<string, Set<() => void>>();
  const vv = {
    height,
    offsetTop,
    addEventListener: (t: string, l: () => void) => {
      const set = listeners.get(t) ?? new Set<() => void>();
      set.add(l);
      listeners.set(t, set);
    },
    removeEventListener: (t: string, l: () => void) => listeners.get(t)?.delete(l),
  };
  Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
  return {
    resize(h: number) {
      vv.height = h;
      listeners.get('resize')?.forEach((l) => l());
    },
  };
}

describe('useVirtualKeyboard', () => {
  afterEach(() => {
    Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
    vi.restoreAllMocks();
  });

  it('footer tetap ada dan naik setinggi keyboard saat field fokus (tidak dihilangkan)', () => {
    const vp = mockViewport(800);
    Element.prototype.scrollIntoView = vi.fn();
    render(<Probe />);
    expect(screen.getByTestId('footer')).toHaveTextContent('tertutup');
    expect(screen.getByTestId('footer').style.bottom).toBe('');

    screen.getByLabelText('uang').focus();
    act(() => vp.resize(500)); // keyboard 300px
    const footer = screen.getByTestId('footer');
    expect(footer).toBeInTheDocument();
    expect(footer).toHaveTextContent('terbuka');
    expect(footer.style.bottom).toBe('300px');

    act(() => {
      screen.getByLabelText('uang').blur();
      vp.resize(800);
    });
    expect(screen.getByTestId('footer')).toHaveTextContent('tertutup');
    expect(screen.getByTestId('footer').style.bottom).toBe('');
  });
});

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from './ThemeToggle';
import { THEME_STORAGE_KEY } from '../../utils/theme';

describe('ThemeToggle', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (document as Document & { startViewTransition?: unknown }).startViewTransition;
    delete (document.documentElement as HTMLElement & { animate?: unknown }).animate;
  });

  it('defaults to light mode with the moon icon and switches to dark mode on click', () => {
    render(<ThemeToggle />);

    const button = screen.getByRole('button', { name: /switch to dark mode/i });
    expect(button).toHaveAttribute('data-theme-state', 'light');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('theme-icon-moon')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');

    fireEvent.click(button);

    expect(screen.getByRole('button', { name: /switch to light mode/i })).toHaveAttribute(
      'data-theme-state',
      'dark',
    );
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('theme-icon-sun')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('restores the persisted theme from localStorage across refreshes', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    const { unmount } = render(<ThemeToggle />);

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('theme-icon-sun')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /switch to light mode/i }));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    unmount();
    document.documentElement.removeAttribute('data-theme');

    render(<ThemeToggle />);
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(screen.getByTestId('theme-icon-moon')).toBeInTheDocument();
  });

  it('uses system dark preference when no saved theme exists', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    render(<ThemeToggle />);

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('theme-icon-sun')).toBeInTheDocument();
  });

  it('renders a radial corner ripple fallback when View Transitions API is unavailable', () => {
    render(<ThemeToggle />);

    const button = screen.getByRole('button', { name: /switch to dark mode/i });
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({
      left: 980,
      top: 720,
      width: 52,
      height: 52,
      right: 1032,
      bottom: 772,
      x: 980,
      y: 720,
      toJSON: () => ({}),
    });

    fireEvent.click(button);

    const ripple = screen.getByTestId('theme-transition-ripple');
    expect(ripple).toBeInTheDocument();
    expect(ripple.style.getPropertyValue('--ripple-x')).toBe('1006px');
    expect(ripple.style.getPropertyValue('--ripple-y')).toBe('746px');

    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(screen.queryByTestId('theme-transition-ripple')).not.toBeInTheDocument();
  });

  it('animates a circular reveal from the bottom-right toggle using View Transitions API when available', async () => {
    vi.useRealTimers();

    const animateSpy = vi.fn();
    Object.defineProperty(document.documentElement, 'animate', {
      configurable: true,
      writable: true,
      value: animateSpy,
    });

    const startViewTransitionSpy = vi.fn((callback: () => void) => {
      callback();
      return {
        ready: Promise.resolve(),
      };
    });
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: startViewTransitionSpy,
    });

    render(<ThemeToggle />);

    const button = screen.getByRole('button', { name: /switch to dark mode/i });
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({
      left: 960,
      top: 700,
      width: 52,
      height: 52,
      right: 1012,
      bottom: 752,
      x: 960,
      y: 700,
      toJSON: () => ({}),
    });

    fireEvent.click(button);

    expect(startViewTransitionSpy).toHaveBeenCalledTimes(1);
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

    await waitFor(() => {
      expect(animateSpy).toHaveBeenCalledWith(
        {
          clipPath: [
            'circle(0px at 986px 726px)',
            expect.stringMatching(/^circle\(\d+(\.\d+)?px at 986px 726px\)$/),
          ],
        },
        expect.objectContaining({
          duration: 550,
          pseudoElement: '::view-transition-new(root)',
        }),
      );
    });
  });
});

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { Moon, Sun } from 'lucide-react';
import {
  applyTheme,
  getInitialTheme,
  isValidTheme,
  THEME_STORAGE_KEY,
  type Theme,
} from '../../utils/theme';

interface RippleState {
  id: number;
  x: number;
  y: number;
  radius: number;
  targetTheme: Theme;
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());
  const [ripple, setRipple] = useState<RippleState | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const rippleTimerRef = useRef<number | null>(null);
  const rippleCounterRef = useRef<number>(0);

  useEffect(() => {
    applyTheme(theme, false);
  }, [theme]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY && isValidTheme(event.newValue)) {
        applyTheme(event.newValue, false);
        setTheme(event.newValue);
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      if (rippleTimerRef.current !== null) {
        window.clearTimeout(rippleTimerRef.current);
      }
    };
  }, []);

  const getOriginCoordinates = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect && (rect.width > 0 || rect.height > 0)) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }

    return {
      x: Math.max(0, window.innerWidth - 40),
      y: Math.max(0, window.innerHeight - 40),
    };
  };

  const triggerFallbackRipple = (x: number, y: number, radius: number, targetTheme: Theme) => {
    if (rippleTimerRef.current !== null) {
      window.clearTimeout(rippleTimerRef.current);
    }

    rippleCounterRef.current += 1;
    setRipple({
      id: rippleCounterRef.current,
      x,
      y,
      radius,
      targetTheme,
    });

    rippleTimerRef.current = window.setTimeout(() => {
      setRipple(null);
      rippleTimerRef.current = null;
    }, 580);
  };

  const handleToggle = () => {
    const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';
    const { x, y } = getOriginCoordinates();
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!prefersReducedMotion && typeof document.startViewTransition === 'function') {
      const transition = document.startViewTransition(() => {
        applyTheme(nextTheme);
        flushSync(() => {
          setTheme(nextTheme);
        });
      });

      transition.ready
        .then(() => {
          if (typeof document.documentElement.animate !== 'function') {
            return;
          }
          document.documentElement.animate(
            {
              clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
            },
            {
              duration: 550,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          );
        })
        .catch(() => {
          // Ignore interrupted view transition animations
        });

      return;
    }

    applyTheme(nextTheme);
    setTheme(nextTheme);

    if (!prefersReducedMotion) {
      triggerFallbackRipple(x, y, endRadius, nextTheme);
    }
  };

  const nextLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  const rippleStyle = ripple
    ? ({
        '--ripple-x': `${ripple.x}px`,
        '--ripple-y': `${ripple.y}px`,
        '--ripple-radius': `${ripple.radius}px`,
        backgroundColor: ripple.targetTheme === 'dark' ? '#161513' : '#f6f1e8',
      } as CSSProperties)
    : undefined;

  return (
    <>
      {ripple && (
        <div
          key={ripple.id}
          data-testid="theme-transition-ripple"
          className="theme-transition-ripple"
          style={rippleStyle}
          aria-hidden="true"
        />
      )}

      <button
        ref={buttonRef}
        type="button"
        className="theme-toggle-btn"
        onClick={handleToggle}
        aria-label={nextLabel}
        title={nextLabel}
        aria-pressed={theme === 'dark'}
        data-theme-state={theme}
      >
        <span key={theme} className="theme-toggle-icon">
          {theme === 'dark' ? (
            <Sun size={22} strokeWidth={2.25} aria-hidden="true" data-testid="theme-icon-sun" />
          ) : (
            <Moon size={22} strokeWidth={2.25} aria-hidden="true" data-testid="theme-icon-moon" />
          )}
        </span>
      </button>
    </>
  );
}

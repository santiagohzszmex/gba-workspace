import { useEffect, useLayoutEffect, useRef } from 'react';

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export default function useCalendarDestination(section, taskId) {
  const destination = useRef(null);
  const openedFromCalendar = useRef(false);

  useClientLayoutEffect(() => {
    if (!openedFromCalendar.current) return;
    openedFromCalendar.current = false;
    const panel = destination.current;
    if (!panel) return;

    const { top } = panel.getBoundingClientRect();
    if (top < 0 || top >= window.innerHeight) panel.scrollIntoView({ block: 'start', behavior: 'instant' });
    panel.focus({ preventScroll: true });

    panel.classList.add('gw-calendar-arrival');
    return () => panel.classList.remove('gw-calendar-arrival');
  }, [section, taskId]);

  function markCalendarDestination() {
    openedFromCalendar.current = true;
  }

  return { destination, markCalendarDestination };
}

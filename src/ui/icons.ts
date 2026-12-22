const svg = (d: string, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${d}</svg>`;
const line = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';

export const icon = {
  star: svg('<path fill="currentColor" d="M12 2.6l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17l-5.7 3.2 1.2-6.4L2.8 9.3l6.4-.8z"/>'),
  pollen: svg('<g fill="currentColor"><circle cx="12" cy="6.4" r="4"/><circle cx="17.4" cy="10.3" r="4"/><circle cx="15.3" cy="16.6" r="4"/><circle cx="8.7" cy="16.6" r="4"/><circle cx="6.6" cy="10.3" r="4"/></g><circle cx="12" cy="12" r="3.2" fill="#d9642c"/>'),
  light: svg('<path fill="currentColor" d="M12 2c6 6.6 6.8 10.200 6.800 12.700A6.800 6.800 0 0 1 12 22a6.800 6.800 0 0 1-6.800-7.300C5.200 12.200 6 8.600 12 2z"/>'),
  pause: svg('<path fill="currentColor" d="M6 4h4v16H6zM14 4h4v16h-4z"/>'),
  back: svg('<path d="M14.500 5l-7 7 7 7"/>', line),
  lock: svg('<path fill="currentColor" d="M6 10V8a6 6 0 0 1 12 0v2h1v11H5V10zm3 0h6V8a3 3 0 0 0-6 0z"/>'),
  play: svg('<path fill="currentColor" d="M7 4l13 8-13 8z"/>'),
  check: svg('<path d="M5 12.500l4.500 4.500L19 7"/>', line),
  wing: svg('<path fill="currentColor" d="M11 12C10 5 3 3 2 6s2 7 6 7c-3 1-4 5-1 6s5-3 4-6zM13 12c1-7 8-9 9-6s-2 7-6 7c3 1 4 5 1 6s-5-3-4-6z"/>'),
  closet: svg('<path d="M12 8V6.500A2 2 0 1 0 10 4.500M12 8l9 7.500c1 .9.400 2.500-1 2.500H4c-1.400 0-2-1.600-1-2.500z"/>', line),
  goal: svg('<path d="M6 21V4M6 5h11l-2.500 4L17 13H6"/>', line),
  gear: svg('<path d="M4 7h9M19 7h1M4 17h2M12 17h8"/><circle cx="16" cy="7" r="2.600"/><circle cx="9" cy="17" r="2.600"/>', line),
  endless: svg('<path d="M12 12c-2-3-3.500-4.500-5.500-4.500a4.500 4.500 0 0 0 0 9C8.500 16.500 10 15 12 12s3.500-4.500 5.500-4.500a4.500 4.500 0 0 1 0 9C15.500 16.500 14 15 12 12z"/>', line),
  ad: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.200v5.600l4.800-2.800z" fill="currentColor"/>', line),
  gift: svg('<path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500C8 7.500 7 3.500 9.500 3.500S12 7.500 12 7.500s0-4 2.500-4S16 7.500 12 7.500z"/>', line),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1 1M17.400 17.400l1 1M5.600 18.400l1-1M17.400 6.600l1-1"/>', line),
};

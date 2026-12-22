/** Browser stand-in for the stores and ads, only with ?debug&fake. Used by the tests and for screenshots. */
export const fake = {
  on: typeof location !== 'undefined' && /[?&]debug\b/.test(location.search) && /[?&]fake\b/.test(location.search),
  owned: [] as string[],
  /** What the next ad or purchase does. */
  ad: 'rewarded' as 'rewarded' | 'dismissed' | 'failed',
  buy: 'bought' as 'bought' | 'pending' | 'cancelled' | 'failed',
  adRequests: 0,
};

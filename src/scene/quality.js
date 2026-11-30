// Render profiles. Layout, state and simulation are identical in all of them; only drawing cost changes.
// "low" and "standard" share the same small models; "high" is the only one that downloads the detailed set.
export const PROFILES = {
  low: { assets: 'low', shadows: false, pixelRatio: 1, windowGlass: false },
  standard: { assets: 'low', shadows: true, pixelRatio: 1.45, windowGlass: true },
  high: { assets: 'high', shadows: true, pixelRatio: 2, windowGlass: true },
};

export function isConstrained({ userAgent = '', shortSide = 1000 }) {
  if (/OculusBrowser|Quest/.test(userAgent)) return true;
  return shortSide < 600 || (/Mobile/.test(userAgent) && !/iPad/.test(userAgent));
}

// setting: 'auto' | 'low' | 'standard' | 'high'
export const resolve = (setting, device) => (PROFILES[setting] ? setting : isConstrained(device) ? 'low' : 'standard');

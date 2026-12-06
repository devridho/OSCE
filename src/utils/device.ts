import { useEffect, useState } from 'react';

export type DeviceKind = 'desktop' | 'tablet' | 'mobile';

export interface DeviceProfile {
  kind: DeviceKind;
  isMobileOrTablet: boolean;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isIOS: boolean;
  isMac: boolean;
  isSafari: boolean;
  isLandscape: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

/**
 * Accurately distinguishes real Mobile / Tablet / iPad devices (including iPadOS 13+ with or
 * without Magic Keyboard/trackpad) from macOS/Windows Desktop & Laptop computers.
 */
export function detectDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      kind: 'desktop',
      isMobileOrTablet: false,
      isPhone: false,
      isTablet: false,
      isDesktop: true,
      isIOS: false,
      isMac: false,
      isSafari: false,
      isLandscape: true,
      viewportWidth: 1440,
      viewportHeight: 900,
    };
  }

  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;
  const navWithUaData = navigator as Navigator & { userAgentData?: { mobile?: boolean } };

  const vw = window.visualViewport?.width || window.innerWidth || 1024;
  const vh = window.visualViewport?.height || window.innerHeight || 768;
  const minDim = Math.min(vw, vh);
  const maxDim = Math.max(vw, vh);

  // 1. OS & browser detection (iOS, iPadOS, macOS, Safari)
  const isIphoneOrIpod = /iPhone|iPod/i.test(ua);
  const isIpadUA =
    /iPad/i.test(ua) ||
    // iPadOS 13+ identifies as Macintosh / MacIntel with multi-touch screen (MacBooks have maxTouchPoints === 0)
    ((/Macintosh/i.test(ua) || platform === 'MacIntel') && maxTouchPoints > 1);
  const isIOS = isIphoneOrIpod || isIpadUA;
  const isMac = !isIOS && (/Macintosh|Mac OS X/i.test(ua) || /Mac/i.test(platform));
  const isSafari = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(ua) || isIOS;

  // 2. Mobile / Tablet detection
  const isPhoneUA =
    isIphoneOrIpod ||
    /Android.*Mobile|Windows Phone|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isAndroidTabletUA = /Android/i.test(ua) && !/Mobile/i.test(ua);
  const isGenericTabletUA = /Tablet|Silk|PlayBook|Kindle|SM-T|SM-X|Lenovo Tab|Mi Pad|Pixel Tablet/i.test(ua);
  const isUaDataMobile = Boolean(navWithUaData.userAgentData?.mobile);

  // Primary pointer media query (coarse + no-hover catches real touch phones/tablets & DevTools emulation)
  const coarseNoHover =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse) and (hover: none)').matches;

  // Also detect tablets that have an attached keyboard/trackpad (iPadOS / Android tablet)
  const anyCoarseTouch =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(any-pointer: coarse)').matches &&
    maxTouchPoints > 1 &&
    !isMac &&
    !/Windows NT/i.test(ua) &&
    maxDim <= 1450;

  const isTablet =
    isIpadUA ||
    isAndroidTabletUA ||
    isGenericTabletUA ||
    (coarseNoHover && !isPhoneUA && minDim >= 600) ||
    (anyCoarseTouch && !isPhoneUA && minDim >= 600);

  const isPhone =
    !isTablet &&
    (isPhoneUA || isUaDataMobile || (coarseNoHover && minDim < 600));

  const isMobileOrTablet = isPhone || isTablet;
  const kind: DeviceKind = isPhone ? 'mobile' : isTablet ? 'tablet' : 'desktop';

  return {
    kind,
    isMobileOrTablet,
    isPhone,
    isTablet,
    isDesktop: !isMobileOrTablet,
    isIOS,
    isMac,
    isSafari,
    isLandscape: vw >= vh,
    viewportWidth: vw,
    viewportHeight: vh,
  };
}

export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => detectDeviceProfile());

  useEffect(() => {
    let orientTimer = 0;
    const update = () => setProfile(detectDeviceProfile());
    const onOrientation = () => {
      update();
      window.clearTimeout(orientTimer);
      orientTimer = window.setTimeout(update, 180);
    };

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', onOrientation);
    window.visualViewport?.addEventListener('resize', update);

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse) and (hover: none)')
        : null;
    if (mq) {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', update);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(update);
      }
    }

    return () => {
      window.clearTimeout(orientTimer);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', onOrientation);
      window.visualViewport?.removeEventListener('resize', update);
      if (mq) {
        if (typeof mq.removeEventListener === 'function') {
          mq.removeEventListener('change', update);
        } else if (typeof mq.removeListener === 'function') {
          mq.removeListener(update);
        }
      }
    };
  }, []);

  return profile;
}

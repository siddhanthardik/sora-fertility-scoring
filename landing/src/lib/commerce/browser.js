/**
 * In-app browser detection (Instagram, Facebook, Messenger, etc.), device/browser
 * categorization, and safe external browser opening helpers.
 */

export function detectInAppBrowser(userAgent = "") {
  const ua = String(userAgent || "");
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const platform = isAndroid ? "android" : isIOS ? "ios" : "desktop";

  const isInstagram = /\bInstagram\b/i.test(ua);
  const isMessenger = /\bMessenger(?:ForiOS|Lite)?\b|\bFBAN\/Messenger|\bOrca-Android\b/i.test(ua);
  const isFacebook = !isMessenger && /\bFBAN\b|\bFBAV\b|\bFB_IAB\b|\bFBIOS\b/i.test(ua);
  const isOtherInApp =
    !isInstagram &&
    !isFacebook &&
    !isMessenger &&
    /\bLine\/|\bMicroMessenger\b|\bLinkedInApp\b|\bSnapchat\b|\bMusical\.ly\b|\bBytedanceWebview\b/i.test(
      ua
    );

  let inAppName = null;
  let browserCategory = "other";
  if (isInstagram) {
    inAppName = "Instagram";
    browserCategory = "instagram";
  } else if (isMessenger) {
    inAppName = "Messenger";
    browserCategory = "messenger";
  } else if (isFacebook) {
    inAppName = "Facebook";
    browserCategory = "facebook";
  } else if (isOtherInApp) {
    inAppName = "In-App Browser";
    browserCategory = "in_app_other";
  } else if (/Edg/i.test(ua)) {
    browserCategory = "edge";
  } else if (/Chrome|CriOS/i.test(ua)) {
    browserCategory = "chrome";
  } else if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) {
    browserCategory = "safari";
  } else if (/Firefox|FxiOS/i.test(ua)) {
    browserCategory = "firefox";
  }

  const deviceCategory = /iPad|Tablet/i.test(ua)
    ? "tablet"
    : isAndroid || isIOS || /Mobile/i.test(ua)
    ? "mobile"
    : "desktop";

  return {
    isInAppBrowser: Boolean(inAppName),
    inAppName,
    platform,
    deviceCategory,
    browserCategory,
  };
}

/**
 * Build a best-effort external browser launch URL for supported mobile platforms.
 * Returns null if the URL is invalid or no external launcher scheme is appropriate.
 */
export function buildExternalBrowserOpenUrl(currentUrl, platform = "android") {
  if (!currentUrl || typeof currentUrl !== "string") return null;
  try {
    const parsed = new URL(currentUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (platform === "android") {
      const hostAndPath = `${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
      const scheme = parsed.protocol.replace(":", "");
      const fallbackUrl = encodeURIComponent(parsed.toString());
      return `intent://${hostAndPath}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${fallbackUrl};end`;
    }
    if (platform === "ios") {
      return `x-safari-${parsed.toString()}`;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getExternalBrowserInstructions(platform = "ios") {
  if (platform === "android") {
    return "Tap the menu icon (⋮) at the top right and select 'Open in Chrome' or 'Open in browser'.";
  }
  return "Tap the menu (•••) or Share icon and choose 'Open in Safari' or 'Open in Browser'.";
}

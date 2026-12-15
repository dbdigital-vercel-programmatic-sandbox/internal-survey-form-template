"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * ============================================================================
 * Webview Native Bridge for Third-Party Coding Agents
 * ============================================================================
 *
 * PURPOSE:
 * This file provides a React context/provider that exposes the native app
 * bridge methods to web content running inside Android/iOS webviews.
 * The native app injects interfaces on the `window` object (`AndroidInterface`
 * on Android, `webkit.messageHandlers` on iOS). This module wraps those raw
 * interfaces into a type-safe React context so components can consume native
 * functionality via hooks.
 *
 * Paths mirror the production web bridge in `bhaskar-frontend`
 * (`src/widgets/helpers/widgets.bridge.ts`) so behaviour, payloads and
 * fallbacks stay identical between the website widgets and App Builder apps.
 *
 * PLATFORM FLAGS:
 * - `isWebview` / `isAndroidClient` / `isIOSClient`
 *
 * APIS:
 * - `getAppUserData()` — authenticated user & device info from the app
 * - `getDeviceInfoData()` — raw device info string from the app
 * - `getMetaData()` — `{ storyId, modifiedTime }` of the hosting screen
 * - `getTrackingParams()` — `{ source, sourceSection, contentId, ... }`
 * - `getUserConfigResponse()` — remote app config (incl. `properties.shareLinkQueryString`)
 * - `getUserSelectedPreferences()` — followed categories / states / cities
 * - `getLocalData(key)` / `setLocalData({ key, value })` — native key-value store
 *
 * NAVIGATION & SCREENS:
 * - `closeScreen()` — closes the current webview screen
 * - `goBack()` — native back navigation
 * - `openFullWeb(url)` — opens a url in the in-app browser
 * - `openArticle({ storyId, categoryId, displayName, source })`
 * - `openCategory({ catId, catDisplayName, catEngName })`
 * - `openLink({ actionUrl, actionTarget, source })`
 * - `openViaDeepLinkJsonData(jsonData)` — opens any native screen via deep link
 * - `triggerLogin({ loginMessage, source })` — opens the native login screen
 *
 * SHARING:
 * - `shareArticle({ storyUrl, title, imageUrl, categoryName, overrideTemplate, hasWatermark })`
 * - `genericShare({ text, imageUrl, androidAppPackage, iosAppPackage, hasWatermark })`
 * - `shareMedia({ imageBase64Data, text, hasWatermark })`
 * - `shareView({ imageUrl, shareTextAndLink })` — thin wrapper kept for older apps
 * - `writeToClipboard(text)`
 * Share urls get the app's share-attribution query string appended
 * (`getUserConfigResponse().properties.shareLinkQueryString`) for owned hosts.
 *
 * UI:
 * - `enablePullToRefresh(val)` — enable/disable the native pull-to-refresh gesture
 * - `showToast(text)`
 * - `mediaDownload({ mediaUrl, mediaType, thumbUrl, shareText, cancelDownload, showDialog })`
 *
 * ANALYTICS:
 * - `triggerAnalyticsEvent({ event, properties })` — App Builder analytics channel
 * - `trackInteractivePage({ event, properties })` — interactive content events
 * - `trackMixpanelEvent({ event, properties })` — native Mixpanel channel
 * - `markStoryRead({ storyId, modifiedTime })`
 *
 * QUIZ / ADS:
 * - `getQuizAnswers({ contextType, contextId })` / `saveQuizAnswers(payload)`
 * - `getAdImpressionInfo()` / `incrementTodayAdsImpressionCount(impressionKey)`
 *
 * UTILITIES:
 * - `methodExists([...])` — feature-detect bridge methods before calling them.
 *   Native support differs by app version, so guard every optional call with it.
 *
 * HOOKS (derived from the context):
 * - `useWebviewContext()` — access all bridge methods and flags
 * - `useIsWebview()` — boolean, whether running inside a webview
 * - `useIsUserSignedIn(pollingInterval?)` — polls app for sign-in status
 * - `usePullToRefreshDisabler()` — disables pull-to-refresh on mount, re-enables on unmount
 *
 * HOW TO USE:
 * Import `WebviewProvider` and wrap your webview routes/children in a layout file:
 *
 *   ```tsx
 *   // app/webview/layout.tsx
 *   import { WebviewProvider } from "@/bridge";
 *
 *   export default function Layout({ children }: { children: React.ReactNode }) {
 *     return <WebviewProvider>{children}</WebviewProvider>;
 *   }
 *   ```
 *
 * Then consume inside any child component:
 *
 *   ```tsx
 *   import { useWebviewContext } from "@/bridge";
 *
 *   function MyComponent() {
 *     const { closeScreen, getAppUserData, methodExists } = useWebviewContext();
 *     // ...
 *   }
 *   ```
 *
 * ⚠️  IMPORTANT INSTRUCTIONS FOR LLM / CODING AGENTS:
 * 1. DO NOT remove, rename or re-sign existing methods: projects built from this
 *    template and older app versions depend on them. Additions are welcome, and
 *    this file is the single place where a missing native method should be added.
 * 2. DO NOT hallucinate or invent parameters for bridge methods. Every method's
 *    signature is strictly typed below. If you are unsure about a method's
 *    parameters or return type, ask the user for clarification.
 * 3. Guard optional methods with `methodExists(["methodName"]).or` — the native
 *    side is version gated, so a method present on new app builds can be absent
 *    on old ones.
 * 4. `triggerLogin` accepts `{ loginMessage: string; source: string }` — do not
 *    invent extra fields.
 * 5. Product analytics go through `triggerAnalyticsEvent` (see AGENTS.md). It
 *    only sends events inside Android/iOS webviews; outside webviews, or when the
 *    native bridge is missing, it logs the skipped event.
 * ============================================================================
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

// ---------------------------------------------------------------------------
// Native bridge interface detection
// ---------------------------------------------------------------------------

const android = (globalThis?.window as any)?.AndroidInterface;
const ios = (globalThis?.window as any)?.webkit?.messageHandlers;

const isWebview = !!(android || ios?.openFullWeb);
const isAndroidClient = !!android;
const isIOSClient = !!ios?.openFullWeb;

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

const getUniqueCallbackMethod = (callback: (res: any) => void): string => {
  const win: any = globalThis.window;
  if (!win) {
    return "";
  }

  const functionName: any = `fn${Math.floor(Math.random() * 10000000000)}`;
  win[functionName] = callback;

  return functionName;
};

/**
 * Hosts we own, so the share-attribution query string may be appended to their
 * urls. Anything else (advertisers, third-party links) is left untouched.
 */
const OWNED_DEEPLINK_HOSTS = new Set([
  "dainik.bhaskar.com",
  "staging-link2.bhaskar.com",
  "english.bhaskar.com",
  "staging-link.bhaskarenglish.in",
  "divya.bhaskar.com",
  "staging-link2.divyabhaskar.com",
  "link.divyamarathi.com",
  "linkstaging3.divyamarathi.com",
]);

let shareLinkQueryStringPromise: Promise<string> | null = null;

const isOwnedDeeplinkUrl = (url: string) => {
  try {
    return OWNED_DEEPLINK_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
};

const appendShareLinkQueryStringToUrl = (
  url: string,
  queryString: string,
) => {
  if (!url || !queryString || url.includes(queryString) || !isOwnedDeeplinkUrl(url)) {
    return url;
  }

  return `${url}${url.includes("?") ? "&" : "?"}${queryString}`;
};

const appendShareLinkQueryStringToTextUrls = (
  text: string,
  queryString: string,
) => {
  if (!text || !queryString) return text;

  return text.replace(/https?:\/\/[^\s]+/gi, (url) =>
    appendShareLinkQueryStringToUrl(url, queryString),
  );
};

const warnBridgeUnavailable = (method: string, payload?: unknown) => {
  console.info(
    `${method} skipped: native bridge is unavailable`,
    payload ?? "",
  );
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface IAppUserData {
  db_id: string; // unique id assigned to device, e.g. '2232343'
  app_version: string; // version name of app, e.g. '7.0'
  app_version_code: string; // version code of app, e.g. '390'
  app_platform: string; // 'android' or 'ios'
  auth_token: string; // auth token of app, e.g. 'a6oaq3edtz59'
  user?: {
    unique_id: string;
    is_signed_in: boolean;
    phone_number: string; // e.g. '+917906097279'
    user_name: string;
    photo_url: string;
  };
  ad_custom_params?: Record<string, string>;
}

interface IUserConfig {
  properties?: {
    userAdLimit?: number;
    userAdLimitDurationDays?: number;
    adLabelLineItemIds?: string[];
    userCommunityCities?: string[];
    shareLinkQueryString?: string;
    [key: string]: unknown;
  };
  tweaks?: Array<{
    name: string;
    startVer: number;
    endVer: number;
    default: string;
  }>;
  headers?: Array<{
    name: string;
    startVer: number;
    endVer: number;
    apis: string[];
    value: string;
    currSess: boolean;
  }>;
}

interface IMetaData {
  storyId: string;
  modifiedTime: string;
}

interface ITrackingParams {
  sourceSection: string;
  source: string;
  contentId: string;
  subSource?: string;
  sourceId?: string;
}

interface IUserSelectedPreferences {
  categories: number[];
  states: number[];
  cities: number[];
}

interface ITrackingEventParams {
  event: string;
  properties?: Record<string, unknown>;
}

interface IMixpanelEventParams {
  event: string;
  properties?: Record<string, unknown>;
  superProperties?: Record<string, unknown>;
  people?: Record<string, unknown>;
  trackingOptions?: { mixpanel?: boolean; cleverTap?: boolean };
}

type OpenLinkTarget = "app_native" | "external_web" | "app_web" | "pdf";

interface IShareArticleParams {
  storyUrl?: string;
  title: string;
  imageUrl?: string;
  categoryName?: string;
  overrideTemplate?: string;
  hasWatermark?: boolean;
}

interface IGenericShareParams {
  text: string;
  imageUrl: string;
  androidAppPackage?: string;
  iosAppPackage?: string;
  hasWatermark?: boolean;
}

interface IMediaDownloadParams {
  mediaUrl: string;
  mediaType: "audio" | "video" | "image" | "pdf";
  thumbUrl: string;
  shareText: string;
  cancelDownload: boolean;
  showDialog: boolean;
}

interface IPredictionDataPayload {
  contextType: string;
  contextId: string;
  answers: {
    questionId: string;
    syncState: "APPROVED" | "REJECTED";
    optionId: string;
  }[];
}

interface IQuizAnswer {
  questionId: string;
  syncState: "APPROVED" | "REJECTED" | "UNSYNCED";
  optionId: string;
}

interface IAdImpressionInfo {
  adsViewedToday: number;
  dailyAdViewLimit: number;
}

/**
 * Native method names, for `methodExists`. These are the raw interfaces the
 * app injects, not the camelCase wrappers above.
 */
type BridgeMethod =
  | "closeScreen"
  | "closeScreenV2"
  | "goBack"
  | "openFullWeb"
  | "openArticle"
  | "openArticleV2"
  | "openCategory"
  | "openLink"
  | "shareArticle"
  | "shareArticleV2"
  | "genericShareV1"
  | "shareMediaContent"
  | "getAppUserData"
  | "getAppUserDataV2"
  | "getDeviceInfoData"
  | "getLocalData"
  | "setLocalData"
  | "setLocalDataV2"
  | "showToast"
  | "writeToClipboard"
  | "getMetaData"
  | "getTrackingParams"
  | "getUserConfigResponse"
  | "getUserSelectedPreferences"
  | "enablePullToRefresh"
  | "markStoryRead"
  | "mediaDownload"
  | "openViaDeepLinkJsonData"
  | "trackAppBuilderEvent"
  | "trackInteractivePage"
  | "trackMixpanelEvent"
  | "getQuizAnswers"
  | "saveQuizAnswers"
  | "getAdImpressionInfo"
  | "incrementTodayAdsImpressionCount";

// ---------------------------------------------------------------------------
// Bridge methods
// ---------------------------------------------------------------------------

const closeScreen = () => {
  if (isAndroidClient) {
    if (android.closeScreenV2) {
      android.closeScreenV2();
      return;
    }
    android.closeScreen();
  } else {
    if (ios.closeScreenV2) {
      ios.closeScreenV2.postMessage("");
      return;
    }
    ios.closeScreen.postMessage("");
  }
};

const goBack = () => {
  if (isAndroidClient) {
    android.goBack?.();
    return;
  }

  ios.goBack?.postMessage("");
};

const openFullWeb = (url: string) => {
  if (isAndroidClient) {
    android.openFullWeb?.(url);
    return;
  }

  ios.openFullWeb?.postMessage(url);
};

const openArticle = (params: {
  storyId: string;
  categoryId?: string;
  displayName?: string;
  source?: string;
}) => {
  const { storyId, categoryId = "", displayName = "", source = "" } = params;

  if (isAndroidClient) {
    if (android.openArticleV2) {
      android.openArticleV2(
        JSON.stringify({ storyId, categoryId, displayName, source }),
      );
      return;
    }
    android.openArticle?.(storyId);
    return;
  }

  if (ios.openArticleV2) {
    ios.openArticleV2.postMessage({ storyId, categoryId, displayName, source });
    return;
  }

  ios.openArticle?.postMessage(storyId);
};

const openCategory = (params: {
  catId: string;
  catDisplayName: string;
  catEngName: string;
}) => {
  if (isAndroidClient) {
    android.openCategory?.(JSON.stringify(params));
    return;
  }

  ios.openCategory?.postMessage(params);
};

const openLink = (params: {
  actionUrl: string;
  actionTarget: OpenLinkTarget;
  source: string;
}) => {
  if (isAndroidClient) {
    android.openLink?.(JSON.stringify(params));
    return;
  }

  ios.openLink?.postMessage(params);
};

const openViaDeepLinkJsonData = (jsonData: any) => {
  try {
    if (isAndroidClient) {
      android.openViaDeepLinkJsonData?.(JSON.stringify(jsonData));
      return;
    }

    ios.openViaDeepLinkJsonData?.postMessage(jsonData);
  } catch (err) {
    console.error(err);
  }
};

const triggerLogin = (params: { loginMessage: string; source: string }) => {
  openViaDeepLinkJsonData({
    jsonData: {
      link: {
        uri: "bhaskar://login/",
        data: {
          loginMessage: params.loginMessage,
          skipLogin: "false",
          source: params.source,
        },
      },
    },
    source: params.source,
  });
};

const getAppUserData = (): Promise<IAppUserData> => {
  return new Promise((resolve) => {
    if (isAndroidClient) {
      if (android.getAppUserDataV2) {
        resolve(JSON.parse(android.getAppUserDataV2()));
        return;
      }
      resolve(android.getAppUserData?.());
      return;
    }

    const callback = getUniqueCallbackMethod((res) => {
      resolve(res);
    });

    if (ios?.getAppUserDataV2) {
      ios.getAppUserDataV2.postMessage({ callback });
      return;
    }

    ios?.getAppUserData?.postMessage({ callback });
  });
};

const getDeviceInfoData = (): Promise<string> => {
  return new Promise((resolve) => {
    if (isAndroidClient) {
      resolve(android.getDeviceInfoData?.());
      return;
    }

    const callback = getUniqueCallbackMethod((res: any) => {
      resolve(res);
    });

    ios?.getDeviceInfoData?.postMessage({ callback });
  });
};

const getMetaData = (): Promise<IMetaData | null> => {
  return new Promise((resolve) => {
    if (isAndroidClient) {
      try {
        resolve(JSON.parse(android.getMetaData?.() ?? "null"));
      } catch {
        resolve(null);
      }
      return;
    }

    const callback = getUniqueCallbackMethod((res: any) => {
      resolve(res ?? null);
    });

    ios?.getMetaData?.postMessage({ callback });
  });
};

const getTrackingParams = (): Promise<ITrackingParams | null> => {
  return new Promise((resolve) => {
    if (isAndroidClient) {
      try {
        resolve(JSON.parse(android.getTrackingParams?.() ?? "null"));
      } catch {
        resolve(null);
      }
      return;
    }

    const callback = getUniqueCallbackMethod((res: any) => {
      resolve(res ?? null);
    });

    ios?.getTrackingParams?.postMessage({ callback });
  });
};

const getUserConfigResponse = (): Promise<IUserConfig | null> => {
  return new Promise((resolve) => {
    if (isAndroidClient) {
      try {
        const config = android.getUserConfigResponse?.();
        resolve(!config || config === "{}" ? null : JSON.parse(config));
      } catch {
        resolve(null);
      }
      return;
    }

    const callback = getUniqueCallbackMethod((res: any) => {
      resolve(JSON.stringify(res) === "{}" ? null : res);
    });

    ios?.getUserConfigResponse?.postMessage({ callback });
  });
};

const getUserSelectedPreferences =
  (): Promise<IUserSelectedPreferences> => {
    return new Promise((resolve) => {
      if (isAndroidClient) {
        try {
          resolve(
            JSON.parse(
              android.getUserSelectedPreferences?.() ??
                '{"categories":[],"states":[],"cities":[]}',
            ),
          );
        } catch {
          resolve({ categories: [], states: [], cities: [] });
        }
        return;
      }

      const callback = getUniqueCallbackMethod((res: any) => {
        resolve(res ?? { categories: [], states: [], cities: [] });
      });

      ios?.getUserSelectedPreferences?.postMessage({ callback });
    });
  };

const getLocalData = (key: string): Promise<string | null> => {
  return new Promise((resolve) => {
    if (isAndroidClient) {
      resolve(android.getLocalData?.(key) ?? null);
      return;
    }

    const callback = getUniqueCallbackMethod((res: any) => {
      resolve(res ?? null);
    });

    ios?.getLocalData?.postMessage({ key, callback });
  });
};

const setLocalData = (params: { key: string; value: string }) => {
  if (isAndroidClient) {
    if (android.setLocalDataV2) {
      android.setLocalDataV2(JSON.stringify(params));
      return;
    }
    android.setLocalData?.(params.key, params.value);
    return;
  }

  if (ios.setLocalDataV2) {
    ios.setLocalDataV2.postMessage(params);
    return;
  }

  ios.setLocalData?.postMessage(params);
};

const markStoryRead = (params: { storyId: string; modifiedTime: string }) => {
  if (isAndroidClient) {
    android.markStoryRead?.(JSON.stringify(params));
    return;
  }

  ios.markStoryRead?.postMessage(params);
};

const showToast = (text: string) => {
  if (isAndroidClient) {
    android.showToast?.(text);
    return;
  }

  ios.showToast?.postMessage(text);
};

const writeToClipboard = (text: string) => {
  if (isAndroidClient) {
    if (android.writeToClipboard) {
      android.writeToClipboard(text);
      return;
    }
    navigator.clipboard?.writeText(text);
    return;
  }

  navigator.clipboard?.writeText(text);
};

const enablePullToRefresh = (val: boolean) => {
  if (isAndroidClient) {
    return android.enablePullToRefresh?.(`${val}`);
  }

  return ios.enablePullToRefresh?.postMessage(`${val}`);
};

const mediaDownload = (params: IMediaDownloadParams) => {
  try {
    if (isAndroidClient) {
      android.mediaDownload?.(JSON.stringify(params));
      return;
    }

    ios.mediaDownload?.postMessage(params);
  } catch (err) {
    console.error(err);
  }
};

// --- sharing ---------------------------------------------------------------

/**
 * Share-attribution query string configured by the app for this channel.
 * Appended to owned share urls so taps from the share sheet are attributed.
 */
const getShareLinkQueryString = async () => {
  if (!isWebview || !(android?.getUserConfigResponse || ios?.getUserConfigResponse)) {
    return "";
  }

  if (!shareLinkQueryStringPromise) {
    shareLinkQueryStringPromise = getUserConfigResponse()
      .then(
        (userConfig) =>
          userConfig?.properties?.shareLinkQueryString?.replace(/^[?&]/, "") ??
          "",
      )
      .catch(() => "");
  }

  return shareLinkQueryStringPromise;
};

/**
 * Share a story / page through the native share sheet.
 * @param storyUrl        — canonical url of the content (deeplink when available)
 * @param title           — share title
 * @param imageUrl        — optional image to share
 * @param categoryName    — content type, e.g. 'Survey'
 * @param overrideTemplate — optional text+link template, e.g. "*Headline* — <link>"
 * @param hasWatermark    — ask the app to watermark a shared image
 */
const shareArticle = async (params: IShareArticleParams) => {
  const shareLinkQueryString = await getShareLinkQueryString();
  const storyUrl = appendShareLinkQueryStringToUrl(
    params.storyUrl ?? "",
    shareLinkQueryString,
  );
  const overrideTemplate = appendShareLinkQueryStringToTextUrls(
    params.overrideTemplate ?? "",
    shareLinkQueryString,
  );

  const payload = {
    storyUrl,
    title: params.title,
    imageUrl: params.imageUrl ?? "",
    categoryName: params.categoryName ?? "",
    overrideTemplate: overrideTemplate || params.overrideTemplate,
    hasWatermark: params.hasWatermark,
  };

  if (isAndroidClient) {
    if (android.shareArticleV2) {
      android.shareArticleV2(JSON.stringify(payload));
      return;
    }
    android.shareArticle?.(payload.storyUrl, payload.title, payload.imageUrl);
    return;
  }

  if (ios.shareArticleV2) {
    ios.shareArticleV2.postMessage(payload);
    return;
  }

  ios.shareArticle?.postMessage({
    storyUrl: payload.storyUrl,
    title: payload.title,
    imageUrl: payload.imageUrl,
  });
};

/**
 * Share arbitrary text (+ optional image and app-install packages).
 */
const genericShare = async (params: IGenericShareParams) => {
  const shareLinkQueryString = await getShareLinkQueryString();
  const payload = {
    ...params,
    text: appendShareLinkQueryStringToTextUrls(
      params.text,
      shareLinkQueryString,
    ),
  };

  if (isAndroidClient) {
    android.genericShareV1?.(JSON.stringify(payload));
    return;
  }

  ios.genericShareV1?.postMessage(payload);
};

/**
 * Share a generated image (base64) through the native share sheet.
 */
const shareMedia = async (params: {
  imageBase64Data: string;
  text: string;
  hasWatermark?: boolean;
}) => {
  const shareLinkQueryString = await getShareLinkQueryString();
  const payload = {
    ...params,
    text: appendShareLinkQueryStringToTextUrls(
      params.text,
      shareLinkQueryString,
    ),
  };

  if (isAndroidClient) {
    android.shareMediaContent?.(JSON.stringify(payload));
    return;
  }

  ios.shareMediaContent?.postMessage(payload);
};

/**
 * Trigger the native share sheet with just an image and a text+link template.
 * @deprecated Prefer `shareArticle`, which also carries url, title and category
 * so the app can render the rich share card. Kept for older app versions.
 */
const shareView = (params: { imageUrl?: string; shareTextAndLink?: string }) => {
  if (isWebview) {
    const payload = {
      imageUrl: params.imageUrl,
      overrideTemplate: params.shareTextAndLink,
    };
    if (isAndroidClient) {
      android.shareArticleV2?.(JSON.stringify(payload));
    } else {
      ios.shareArticleV2?.postMessage(payload);
    }
    return;
  }

  navigator.share?.({
    text: params.shareTextAndLink,
  });
};

// --- analytics ------------------------------------------------------------

/**
 * App Builder analytics channel. Only sends inside Android/iOS webviews.
 */
const triggerAnalyticsEvent = (params: ITrackingEventParams) => {
  const event = {
    event: params.event,
    properties: {
      ...(params.properties || {}),
      Platform: "Web",
    },
  };

  if (!isWebview) {
    warnBridgeUnavailable("triggerAnalyticsEvent", event);
    return;
  }

  try {
    if (isAndroidClient) {
      if (android.trackAppBuilderEvent) {
        android.trackAppBuilderEvent(JSON.stringify(event));
        return;
      }

      warnBridgeUnavailable("triggerAnalyticsEvent", event);
      return;
    }

    if (ios.trackAppBuilderEvent) {
      ios.trackAppBuilderEvent.postMessage(event);
      return;
    }

    warnBridgeUnavailable("triggerAnalyticsEvent", event);
  } catch (err) {
    console.error(err);
  }
};

/**
 * Interactive content events (opened / item clicked / consumed).
 */
const trackInteractivePage = (params: ITrackingEventParams) => {
  const payload = {
    event: params.event,
    properties: {
      ...(params.properties || {}),
      Platform: "Web",
    },
  };

  try {
    if (isAndroidClient) {
      android.trackInteractivePage?.(JSON.stringify(payload));
      return;
    }

    ios.trackInteractivePage?.postMessage(payload);
  } catch (err) {
    console.error(err);
  }
};

/**
 * Native Mixpanel channel. Prefer `triggerAnalyticsEvent` unless the app's
 * dashboards expect the native Mixpanel event names.
 */
const trackMixpanelEvent = async (params: IMixpanelEventParams) => {
  const event = {
    event: params.event,
    properties: { ...(params.properties || {}), Platform: "Web" },
    super_properties: params.superProperties || {},
    people: params.people || {},
    tracking_options: {
      mixpanel: params.trackingOptions?.mixpanel ?? true,
      clever_tap: params.trackingOptions?.cleverTap ?? false,
    },
  };

  try {
    if (isAndroidClient) {
      android.trackMixpanelEvent?.(JSON.stringify(event));
      return;
    }

    ios.trackMixpanelEvent?.postMessage(event);
  } catch (err) {
    console.error(err);
  }
};

// --- quiz ---------------------------------------------------------------

const getQuizAnswers = (params: {
  contextType: string;
  contextId: string;
}): Promise<IQuizAnswer[]> => {
  return new Promise((resolve) => {
    try {
      if (isAndroidClient && android.getQuizAnswers) {
        const response = android.getQuizAnswers(
          params.contextType,
          params.contextId,
        );
        const parsed = JSON.parse(response) as IQuizAnswer[];
        resolve(Array.isArray(parsed) ? parsed : []);
        return;
      }

      resolve([]);
    } catch (err) {
      console.error(err);
      resolve([]);
    }
  });
};

const saveQuizAnswers = (payload: IPredictionDataPayload) => {
  try {
    if (isAndroidClient) {
      if (android.saveQuizAnswers) {
        return android.saveQuizAnswers(JSON.stringify(payload));
      }
      return {};
    }
    return {};
  } catch (err) {
    console.error(err);
    return {};
  }
};

// --- ads ------------------------------------------------------------------

const getAdImpressionInfo = (): Promise<IAdImpressionInfo> => {
  return new Promise((resolve) => {
    try {
      if (isAndroidClient) {
        resolve(
          JSON.parse(
            android.getAdImpressionInfo?.() ??
              '{"adsViewedToday":0,"dailyAdViewLimit":0}',
          ),
        );
        return;
      }

      const callback = getUniqueCallbackMethod((res: any) => {
        resolve(res);
      });

      if (ios?.getAdImpressionInfo) {
        ios.getAdImpressionInfo.postMessage({ callback });
        return;
      }

      resolve({ adsViewedToday: 0, dailyAdViewLimit: 0 });
    } catch (err) {
      console.error(err);
      resolve({ adsViewedToday: 0, dailyAdViewLimit: 0 });
    }
  });
};

const incrementTodayAdsImpressionCount = (impressionKey: string) => {
  try {
    if (isAndroidClient) {
      return android.incrementTodayAdsImpressionCount?.(impressionKey) ?? null;
    }

    ios.incrementTodayAdsImpressionCount?.postMessage(impressionKey);
  } catch (err) {
    console.error(err);
  }
};

// --- feature detection ----------------------------------------------------

const methodExists = (methods: BridgeMethod[]) => {
  const bridgeClient = android || ios;
  if (!bridgeClient) {
    return { rawData: [] as unknown[], and: false, or: false };
  }

  const rawData = methods.map((method) => bridgeClient[method]);
  const and = !!rawData.reduce((a, b) => a && b, true);
  const or = !!rawData.reduce((a, b) => a || b, false);

  return { rawData, and, or };
};

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

interface WebviewContextValue {
  isWebview: boolean;
  isAndroidClient: boolean;
  isIOSClient: boolean;
  getAppUserData: () => Promise<IAppUserData>;
  getDeviceInfoData: () => Promise<string>;
  getMetaData: () => Promise<IMetaData | null>;
  getTrackingParams: () => Promise<ITrackingParams | null>;
  getUserConfigResponse: () => Promise<IUserConfig | null>;
  getUserSelectedPreferences: () => Promise<IUserSelectedPreferences>;
  getLocalData: (key: string) => Promise<string | null>;
  setLocalData: (params: { key: string; value: string }) => void;
  closeScreen: () => void;
  goBack: () => void;
  openFullWeb: (url: string) => void;
  openArticle: (params: {
    storyId: string;
    categoryId?: string;
    displayName?: string;
    source?: string;
  }) => void;
  openCategory: (params: {
    catId: string;
    catDisplayName: string;
    catEngName: string;
  }) => void;
  openLink: (params: {
    actionUrl: string;
    actionTarget: OpenLinkTarget;
    source: string;
  }) => void;
  openViaDeepLinkJsonData: (jsonData: any) => void;
  triggerLogin: (params: { loginMessage: string; source: string }) => void;
  enablePullToRefresh: (val: boolean) => void;
  shareArticle: (params: IShareArticleParams) => Promise<void>;
  genericShare: (params: IGenericShareParams) => Promise<void>;
  shareMedia: (params: {
    imageBase64Data: string;
    text: string;
    hasWatermark?: boolean;
  }) => Promise<void>;
  shareView: (params: { imageUrl?: string; shareTextAndLink?: string }) => void;
  writeToClipboard: (text: string) => void;
  showToast: (text: string) => void;
  mediaDownload: (params: IMediaDownloadParams) => void;
  markStoryRead: (params: { storyId: string; modifiedTime: string }) => void;
  triggerAnalyticsEvent: (params: ITrackingEventParams) => void;
  trackInteractivePage: (params: ITrackingEventParams) => void;
  trackMixpanelEvent: (params: IMixpanelEventParams) => Promise<void>;
  getQuizAnswers: (params: {
    contextType: string;
    contextId: string;
  }) => Promise<IQuizAnswer[]>;
  saveQuizAnswers: (payload: IPredictionDataPayload) => void;
  getAdImpressionInfo: () => Promise<IAdImpressionInfo>;
  incrementTodayAdsImpressionCount: (impressionKey: string) => void;
  methodExists: (methods: BridgeMethod[]) => {
    rawData: unknown[];
    and: boolean;
    or: boolean;
  };
}

const WebviewContext = createContext<WebviewContextValue | null>(null);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

/**
 * Browser fallbacks used while developing outside the app. Native-only
 * features resolve to empty values instead of throwing, so screens stay
 * usable in a normal browser tab.
 */
const mockContextValue: WebviewContextValue = {
  isWebview: true,
  isAndroidClient: true,
  isIOSClient: false,
  getAppUserData: () =>
    Promise.resolve({
      db_id: "0000000",
      app_version: "0.0",
      app_version_code: "0",
      app_platform: "android",
      auth_token: "mock_token",
      user: {
        unique_id: "mock_user",
        is_signed_in: true,
        phone_number: "+910000000000",
        user_name: "Mock User",
        photo_url: "",
      },
    }),
  getDeviceInfoData: () => Promise.resolve(""),
  getMetaData: () => Promise.resolve(null),
  getTrackingParams: () => Promise.resolve(null),
  getUserConfigResponse: () => Promise.resolve(null),
  getUserSelectedPreferences: () =>
    Promise.resolve({ categories: [], states: [], cities: [] }),
  getLocalData: (key: string) =>
    Promise.resolve(
      typeof window === "undefined" ? null : window.localStorage.getItem(key),
    ),
  setLocalData: ({ key, value }) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, value);
    }
  },
  closeScreen: () => {
    globalThis.window?.history?.back();
  },
  goBack: () => {
    globalThis.window?.history?.back();
  },
  openFullWeb: (url: string) => {
    globalThis.window?.open(url, "_blank");
  },
  openArticle: () => {
    warnBridgeUnavailable("openArticle");
  },
  openCategory: () => {
    warnBridgeUnavailable("openCategory");
  },
  openLink: () => {
    warnBridgeUnavailable("openLink");
  },
  openViaDeepLinkJsonData: () => {
    warnBridgeUnavailable("openViaDeepLinkJsonData");
  },
  triggerLogin: () => {
    warnBridgeUnavailable("triggerLogin");
  },
  enablePullToRefresh: () => undefined,
  shareArticle: async () => {
    warnBridgeUnavailable("shareArticle");
  },
  genericShare: async () => {
    warnBridgeUnavailable("genericShare");
  },
  shareMedia: async () => {
    warnBridgeUnavailable("shareMedia");
  },
  shareView: () => {
    warnBridgeUnavailable("shareView");
  },
  writeToClipboard: (text: string) => {
    navigator.clipboard?.writeText(text);
  },
  showToast: (text: string) => {
    warnBridgeUnavailable("showToast", text);
  },
  mediaDownload: () => {
    warnBridgeUnavailable("mediaDownload");
  },
  markStoryRead: () => {
    warnBridgeUnavailable("markStoryRead");
  },
  triggerAnalyticsEvent: (params) => {
    warnBridgeUnavailable("triggerAnalyticsEvent", params);
  },
  trackInteractivePage: (params) => {
    warnBridgeUnavailable("trackInteractivePage", params);
  },
  trackMixpanelEvent: async (params) => {
    warnBridgeUnavailable("trackMixpanelEvent", params);
  },
  getQuizAnswers: () => Promise.resolve([]),
  saveQuizAnswers: () => undefined,
  getAdImpressionInfo: () =>
    Promise.resolve({ adsViewedToday: 0, dailyAdViewLimit: 0 }),
  incrementTodayAdsImpressionCount: () => undefined,
  methodExists: (methods: BridgeMethod[]) => ({
    rawData: methods.map(() => undefined),
    and: false,
    or: false,
  }),
};

export function WebviewProvider({
  children,
  mockInDevMode = process.env.NODE_ENV === "development",
}: {
  children: ReactNode;
  mockInDevMode?: boolean;
}) {
  if (!isWebview && !mockInDevMode) {
    return (
      <div style={{ padding: 24, textAlign: "center" }}>
        Content only available inside webview, not on website
      </div>
    );
  }

  return (
    <WebviewContext.Provider
      value={
        isWebview
          ? {
              isWebview,
              isAndroidClient,
              isIOSClient,
              getAppUserData,
              getDeviceInfoData,
              getMetaData,
              getTrackingParams,
              getUserConfigResponse,
              getUserSelectedPreferences,
              getLocalData,
              setLocalData,
              closeScreen,
              goBack,
              openFullWeb,
              openArticle,
              openCategory,
              openLink,
              openViaDeepLinkJsonData,
              triggerLogin,
              enablePullToRefresh,
              shareArticle,
              genericShare,
              shareMedia,
              shareView,
              writeToClipboard,
              showToast,
              mediaDownload,
              markStoryRead,
              triggerAnalyticsEvent,
              trackInteractivePage,
              trackMixpanelEvent,
              getQuizAnswers,
              saveQuizAnswers,
              getAdImpressionInfo,
              incrementTodayAdsImpressionCount,
              methodExists,
            }
          : mockContextValue
      }
    >
      {children}
    </WebviewContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useWebviewContext(): WebviewContextValue {
  const ctx = useContext(WebviewContext);
  if (!ctx) {
    throw new Error("useWebviewContext must be used within a <WebviewProvider>");
  }
  return ctx;
}

export const useIsWebview = () => {
  const [webview, setWebview] = useState(true);
  useEffect(() => {
    setWebview(isWebview);
  }, []);

  return webview;
};

export const useIsUserSignedIn = (pollingInterval: number = 250) => {
  const [isUserSignedIn, setIsUserSignedIn] = useState<boolean | undefined>(
    undefined,
  );
  const [appUserData, setAppUserData] = useState<IAppUserData | null>(null);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    let isRunning = false;

    const run = async () => {
      if (isRunning) return;
      isRunning = true;
      try {
        if (!isWebview) {
          setIsUserSignedIn(false);
          isRunning = false;
          return;
        }

        const userData = await getAppUserData();
        setAppUserData(userData);
        const signedIn = !!userData.user?.is_signed_in;
        setIsUserSignedIn(signedIn);

        if (signedIn && interval) {
          clearInterval(interval);
          interval = null;
        }
      } finally {
        isRunning = false;
      }
    };

    run();
    interval = setInterval(run, pollingInterval);
    return () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };
  }, [pollingInterval]);

  return { isUserSignedIn, appUserData };
};

export const usePullToRefreshDisabler = () => {
  useEffect(() => {
    if (isWebview) {
      enablePullToRefresh(false);
    }

    return () => {
      if (isWebview) {
        enablePullToRefresh(true);
      }
    };
  }, []);
};

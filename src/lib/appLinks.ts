/** Public release that ships the Android APK. */
export const ANDROID_RELEASE_URL =
  'https://github.com/m4rc3lex/CountFirst/releases/tag/android-v1.0.0';

/** Direct download of the signed APK. */
export const ANDROID_APK_URL =
  'https://github.com/m4rc3lex/CountFirst/releases/download/android-v1.0.0/countfirst-android-1.0.0.apk';

/** Source repository of the Android shell. */
export const ANDROID_SOURCE_URL = 'https://github.com/m4rc3lex/CountFirstAndroid';

/**
 * True inside the Android APK, where `MainActivity` exposes this bridge.
 * The download card is pointless there, so it is hidden.
 */
export function isRunningInAndroidApp(): boolean {
  return typeof window !== 'undefined' && 'CountFirstAndroid' in window;
}

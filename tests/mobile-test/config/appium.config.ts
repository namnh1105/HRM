import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const MOBILE_CONFIG = {
  appiumHost: process.env.APPIUM_HOST || '127.0.0.1',
  appiumPort: Number(process.env.APPIUM_PORT || 4723),
  apiBaseUrl: process.env.API_BASE_URL || 'http://136.85.82.55/api/v1',
  appPackage: process.env.APP_PACKAGE || 'com.scrolla.fe',
  appActivity: process.env.APP_ACTIVITY ?? '.MainActivity',
  udid: process.env.ANDROID_UDID || undefined,
  platformVersion: process.env.ANDROID_PLATFORM_VERSION || undefined,
  accounts: {
    employee: {
      email: process.env.EMP_EMAIL || 'employee@worksphere.com',
      password: process.env.EMP_PASSWORD || '123456',
    },
    unregisteredFace: {
      email: process.env.UNREGISTERED_EMP_EMAIL || '',
      password: process.env.UNREGISTERED_EMP_PASSWORD || '',
    },
    noShift: {
      email: process.env.NO_SHIFT_EMP_EMAIL || '',
      password: process.env.NO_SHIFT_EMP_PASSWORD || '',
    },
    locked: {
      email: process.env.LOCKED_EMP_EMAIL || '',
      password: process.env.LOCKED_EMP_PASSWORD || '',
    },
  },
  storeLocation: {
    lat: Number(process.env.STORE_LAT || 21.028511),
    lng: Number(process.env.STORE_LNG || 105.804817),
  },
};

export function buildAndroidCapabilities() {
  const capabilities: Record<string, any> = {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:appPackage': MOBILE_CONFIG.appPackage,
    'appium:noReset': true,
    'appium:dontStopAppOnReset': true,
    'appium:autoGrantPermissions': false,
    'appium:ignoreHiddenApiPolicyError': true,
    'appium:disableWindowAnimation': true,
    'appium:uiautomator2ServerReadTimeout': 30000,
    'appium:settings[enforceXPath1]': true,
    'appium:settings[waitForIdleTimeout]': 0,
    'appium:settings[shouldUseCompactResponses]': true,
    'appium:settings[actionAcknowledgmentTimeout]': 500,
    'appium:settings[scrollAcknowledgmentTimeout]': 200,
    'appium:newCommandTimeout': 180,
  };

  if (MOBILE_CONFIG.appActivity) {
    capabilities['appium:appActivity'] = MOBILE_CONFIG.appActivity;
  }

  if (MOBILE_CONFIG.udid) {
    capabilities['appium:udid'] = MOBILE_CONFIG.udid;
  }
  if (MOBILE_CONFIG.platformVersion) {
    capabilities['appium:platformVersion'] = MOBILE_CONFIG.platformVersion;
  }

  return capabilities;
}

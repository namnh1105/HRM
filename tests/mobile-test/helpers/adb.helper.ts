import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { MOBILE_CONFIG } from '../config/appium.config';

export function resolveAdbPath(): string {
  const localAppData = process.env.LOCALAPPDATA || '';
  const sdkAdb = path.join(localAppData, 'Android', 'Sdk', 'platform-tools', 'adb.exe');
  if (fs.existsSync(sdkAdb)) {
    return sdkAdb;
  }
  return 'adb';
}

export function runAdb(args: string[]): string {
  const adb = resolveAdbPath();
  const deviceArgs = MOBILE_CONFIG.udid ? ['-s', MOBILE_CONFIG.udid, ...args] : args;
  return execFileSync(adb, deviceArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function grantPermission(permission: string) {
  try {
    runAdb(['shell', 'pm', 'grant', MOBILE_CONFIG.appPackage, permission]);
  } catch {
    // Một số máy OPPO/Realme chặn pm grant nếu chưa bật "Disable permission monitoring"
  }
}

export function revokePermission(permission: string) {
  try {
    runAdb(['shell', 'pm', 'revoke', MOBILE_CONFIG.appPackage, permission]);
  } catch {
    // Bỏ qua nếu quyền chưa từng được cấp
  }
}

export function grantAllAttendancePermissions() {
  grantPermission('android.permission.CAMERA');
  grantPermission('android.permission.ACCESS_FINE_LOCATION');
  grantPermission('android.permission.ACCESS_COARSE_LOCATION');
}

export function revokeCameraPermission() {
  revokePermission('android.permission.CAMERA');
}

export function revokeLocationPermission() {
  revokePermission('android.permission.ACCESS_FINE_LOCATION');
  revokePermission('android.permission.ACCESS_COARSE_LOCATION');
}

export function setNetworkOffline(offline: boolean) {
  const state = offline ? 'disable' : 'enable';
  try {
    runAdb(['shell', 'svc', 'wifi', state]);
  } catch {
    // Một số thiết bị cần cấp quyền hoặc không có wifi
  }
  try {
    runAdb(['shell', 'svc', 'data', state]);
  } catch {
    // Bỏ qua nếu không có SIM / 4G
  }
}

export function clearAppData() {
  try {
    runAdb(['shell', 'pm', 'clear', MOBILE_CONFIG.appPackage]);
  } catch {
    // Một số máy OPPO/Realme chặn pm clear qua ADB
  }
}

export function forceStopApp() {
  try {
    runAdb(['shell', 'am', 'force-stop', MOBILE_CONFIG.appPackage]);
  } catch {
    // Bỏ qua nếu app chưa chạy
  }
}

export function pressAndroidBack() {
  runAdb(['shell', 'input', 'keyevent', '4']);
}

export function pressCameraKey() {
  runAdb(['shell', 'input', 'keyevent', '27']);
}

/**
 * Tính tọa độ mới lệch về hướng Bắc đúng `meters` mét so với tọa độ chi nhánh.
 * Dùng để tạo điểm test đúng biên 50m (TC17.2.12) và ngoài biên 51m (TC17.2.11).
 */
export function offsetCoordinatesMeters(lat: number, lng: number, metersNorth: number) {
  const deltaLat = metersNorth / 111320;
  return {
    latitude: Number((lat + deltaLat).toFixed(7)),
    longitude: lng,
  };
}

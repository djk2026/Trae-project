/**
 * 本地存储适配层
 * 统一使用 uni.setStorageSync / uni.getStorageSync
 * 不在页面中散写存储逻辑
 */

const STORAGE_VERSION = 1;
const STORAGE_PREFIX = "fe_";

interface StorageSchema {
  version: number;
  lastVisit: string;
}

function getKey(key: string): string {
  return `${STORAGE_PREFIX}${key}`;
}

/** 写入存储 */
export function setStorage<T>(key: string, value: T): void {
  try {
    uni.setStorageSync(getKey(key), JSON.stringify(value));
  } catch (e) {
    console.error(`[Storage] Failed to write ${key}:`, e);
  }
}

/** 读取存储 */
export function getStorage<T>(key: string, fallback: T): T {
  try {
    const raw = uni.getStorageSync(getKey(key));
    if (raw) return JSON.parse(raw) as T;
  } catch (e) {
    console.error(`[Storage] Failed to read ${key}:`, e);
  }
  return fallback;
}

/** 删除存储 */
export function removeStorage(key: string): void {
  try {
    uni.removeStorageSync(getKey(key));
  } catch (e) {
    console.error(`[Storage] Failed to remove ${key}:`, e);
  }
}

/** 检查存储版本，版本不匹配则清空 */
export function ensureStorageVersion(): void {
  const schema = getStorage<StorageSchema | null>("schema", null);
  if (schema && schema.version === STORAGE_VERSION) return;
  clearAllStorage();
  setStorage("schema", { version: STORAGE_VERSION, lastVisit: new Date().toISOString() });
}

/** 清空全部应用数据 */
export function clearAllStorage(): void {
  try {
    const { keys } = uni.getStorageInfoSync();
    for (const key of keys) {
      if (key.startsWith(STORAGE_PREFIX)) {
        uni.removeStorageSync(key);
      }
    }
  } catch (e) {
    console.error("[Storage] Failed to clear:", e);
  }
}

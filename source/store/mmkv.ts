/** @format */

import { createMMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

import { getKeeptTurboModule } from '@/specs/keeptTurboModuleClient';

import { MMKV_INSTANCE_ID } from './persistSchema';

const nativeStorage = getKeeptTurboModule();

if (nativeStorage == null) {
  throw new Error('KeeptTurboModule is required to open encrypted storage.');
}

const encryptionKey = nativeStorage.getMmkvEncryptionKey();
const alreadyEncrypted = nativeStorage.isMmkvEncrypted();

/** Shared MMKV instance for Zustand persistence and native monitor config reads. */
export const storage = createMMKV({
  id: MMKV_INSTANCE_ID,
  ...(alreadyEncrypted ? { encryptionKey } : {}),
  mode: 'multi-process',
  readOnly: false,
  // Skip identical Zustand/history rewrites that are common on the live-usage path.
  compareBeforeSet: true,
});

if (!alreadyEncrypted) {
  // Copy the plaintext file first. A crash during recrypt restores it on the next launch.
  nativeStorage.captureMmkvPlaintextBackup();
  // AES-128, matching Android `reKey(key)` and the 16-byte device key.
  storage.recrypt(encryptionKey);
  nativeStorage.markMmkvEncrypted();
}

/** Zustand `StateStorage` adapter backed by MMKV. */
export const zustandStorage: StateStorage = {
  setItem: (name, value) => {
    return storage.set(name, value);
  },
  getItem: (name) => {
    const value = storage.getString(name);
    return value ?? null;
  },
  removeItem: (name) => {
    return storage.remove(name);
  },
};

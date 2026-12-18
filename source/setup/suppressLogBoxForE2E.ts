/** @format */

import { LogBox } from 'react-native';

/**
 * Inlined by babel when Metro is started with E2E=true or MAESTRO=true.
 * Absent from the device environment, so a normal dev bundle leaves LogBox on.
 */
declare const __E2E__: boolean | undefined;

export const isE2ERun = typeof __E2E__ !== 'undefined' && __E2E__ === true;

if (isE2ERun) {
  LogBox.ignoreAllLogs();
}

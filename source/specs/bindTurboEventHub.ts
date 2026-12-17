/** @format */

import { createNativeEventHub } from './createNativeEventHub';

/** Registers one Turbo Module event emitter, skipping registration when the module is missing. */
export const bindTurboEventHub = <TModule, TEvent>(
  getModule: () => TModule | null,
  subscribe: (module: TModule, listener: (event: TEvent) => void) => void,
) =>
  createNativeEventHub<TEvent>((listener) => {
    const module = getModule();

    if (module == null) {
      return false;
    }

    subscribe(module, listener);
    return true;
  });

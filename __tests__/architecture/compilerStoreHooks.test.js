const fs = require('fs');
const path = require('path');

const SOURCE_ROOT = path.join(__dirname, '../../source');
const STORE_HOOK_CALL_PATTERN =
  /\b(selectedAppsStore|appLimitsStore|settingsStore|onboardingStore|monitoringStore|trackedUsageStore|usageHistoryStore)\s*\(/;

const collectSourceFiles = (directory) => {
  const entries = fs.readdirSync(directory, { withFileTypes: true });

  return entries.flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      return collectSourceFiles(fullPath);
    }

    if (!/\.(ts|tsx)$/.test(entry.name)) {
      return [];
    }

    return [fullPath];
  });
};

describe('architecture / compiler store hooks', () => {
  it('subscribes to Zustand stores through use* hook aliases', () => {
    const offenders = collectSourceFiles(SOURCE_ROOT).filter((filePath) => {
      const contents = fs.readFileSync(filePath, 'utf8');
      return STORE_HOOK_CALL_PATTERN.test(contents);
    });

    expect(offenders).toEqual([]);
  });
});

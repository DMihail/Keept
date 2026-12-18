/** @format */

const isTruthyEnv = (value) => value === 'true' || value === '1';

/**
 * Metro only inlines NODE_ENV into the device bundle. This replaces `__E2E__`
 * so LogBox can be suppressed for Maestro without another dependency.
 * The worklets plugin must stay last.
 */
const inlineE2EFlag = ({ types: t }) => ({
  name: 'inline-e2e-flag',
  visitor: {
    ReferencedIdentifier(path) {
      if (path.node.name !== '__E2E__') {
        return;
      }

      const isE2E = isTruthyEnv(process.env.E2E) || isTruthyEnv(process.env.MAESTRO);
      path.replaceWith(t.booleanLiteral(isE2E));
    },
  },
});

module.exports = function (api) {
  api.cache.using(
    () =>
      `${process.env.BABEL_ENV ?? ''}|${process.env.NODE_ENV ?? ''}|${process.env.E2E ?? ''}|${process.env.MAESTRO ?? ''}`,
  );

  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [
      [
        'module-resolver',
        {
          root: ['.'],
          alias: {
            '@': './source',
          },
          extensions: ['.ios.js', '.android.js', '.js', '.jsx', '.json', '.ts', '.tsx'],
        },
      ],
      inlineE2EFlag,
      'react-native-worklets/plugin',
    ],
    env: {
      production: {
        plugins: [
          [
            'transform-remove-console',
            {
              exclude: ['error', 'warn'],
            },
          ],
        ],
      },
    },
  };
};

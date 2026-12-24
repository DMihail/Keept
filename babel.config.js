/** @format */

const isTruthyEnv = (value) => value === 'true' || value === '1';

/**
 * Metro only inlines NODE_ENV into the device bundle. This replaces `__E2E__`
 * so LogBox can be suppressed for Maestro without another dependency.
 * React Compiler must run first. The worklets plugin must stay last.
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

  const plugins = [
    [
      'babel-plugin-react-compiler',
      {
        target: '19',
        sources: (filename) =>
          typeof filename === 'string' && filename.includes('/source/') && !filename.includes('/__tests__/'),
      },
    ],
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
  ];

  if (api.env('production')) {
    plugins.push([
      'transform-remove-console',
      {
        exclude: ['error', 'warn'],
      },
    ]);
  }

  plugins.push('react-native-worklets/plugin');

  return {
    presets: ['module:@react-native/babel-preset'],
    plugins,
  };
};

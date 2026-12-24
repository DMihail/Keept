/** @format */

const reactNativeConfig = require('@react-native/eslint-config/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');
const reactHooksPlugin = require('eslint-plugin-react-hooks');
const simpleImportSort = require('eslint-plugin-simple-import-sort');

const importGroups = [
  ['^react$', '^react-native$'],
  ['^@(?!/)', '^[a-z]'],
  ['^@/'],
  ['^\\.\\.(?!.*/components)(?!components/)', '^\\.(?!components/)(?!\\.\\./)'],
  ['^.*/components', '^\\./components', '^\\.\\./components'],
  ['^\\.'],
];

module.exports = [
  {
    ignores: [
      'node_modules/**',
      'android/**',
      'ios/**',
      'vendor/**',
      '.bundle/**',
      'build/**',
      'dist/**',
      'coverage/**',
      '.prettierrc.js',
      'eslint.config.js',
      'babel.config.js',
      'jest.config.js',
    ],
  },
  ...reactNativeConfig,
  eslintPluginPrettierRecommended,
  {
    plugins: {
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      'simple-import-sort/imports': ['error', { groups: importGroups }],
      'simple-import-sort/exports': 'error',
      'import/order': 'off',
      'sort-imports': 'off',
      ...reactHooksPlugin.configs['recommended-latest'].rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react/react-in-jsx-scope': 'off',
      'react-native/no-inline-styles': 'warn',
      semi: ['error', 'always'],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-restricted-globals': ['error', 'event'],
    },
  },
  {
    files: ['source/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-expect-error': 'allow-with-description',
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-check': false,
          minimumDescriptionLength: 3,
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['NativeModules', 'DeviceEventEmitter', 'NativeEventEmitter'],
              message: 'Use Turbo Modules from @/specs instead of legacy bridge APIs.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['source/specs/**/*Client*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          fixStyle: 'separate-type-imports',
          disallowTypeAnnotations: false,
        },
      ],
      '@typescript-eslint/consistent-type-exports': 'error',
      '@typescript-eslint/no-import-type-side-effects': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSAnyKeyword',
          message: 'Do not use `any`. Prefer `unknown` or a concrete type.',
        },
      ],
    },
  },
  {
    files: ['**/*.{spec,test}.{js,ts,tsx}', '**/__tests__/**/*.{js,ts,tsx}', 'jest.setup.js'],
    languageOptions: {
      globals: {
        afterEach: 'readonly',
        beforeEach: 'readonly',
        describe: 'readonly',
        expect: 'readonly',
        it: 'readonly',
        jest: 'readonly',
        test: 'readonly',
      },
    },
    rules: {
      'no-console': 'off',
      'react-native/no-inline-styles': 'off',
    },
  },
  {
    files: ['scripts/**/*.js'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    files: ['source/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSAnyKeyword',
          message: 'Do not use `any`. Prefer `unknown` or a concrete type.',
        },
        {
          selector: 'CallExpression[callee.name="setTimeout"]',
          message: 'Do not use setTimeout in production JS. Use native Turbo Module events or scheduleMicrotask.',
        },
        {
          selector: 'CallExpression[callee.name="setInterval"]',
          message: 'Do not use setInterval in production JS. Use native Turbo Module event subscriptions.',
        },
      ],
    },
  },
];

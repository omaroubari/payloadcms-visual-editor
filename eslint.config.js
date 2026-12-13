// @ts-check

import payloadEsLintConfig from '@payloadcms/eslint-config'

export default [
  ...payloadEsLintConfig,
  { ignores: ['**/.next/**', 'dist/**', 'test-results/**', 'playwright-report/**'] },
  {
    rules: {
      'no-restricted-exports': 'off',
    },
  },
  {
    languageOptions: {
      parserOptions: {
        sourceType: 'module',
        ecmaVersion: 'latest',
        project: './tsconfig.eslint.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
]

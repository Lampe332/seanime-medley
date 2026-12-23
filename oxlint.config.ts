import cloudflare from '@cloudflare/oxlint-config'
import { defineConfig } from 'oxlint'

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [...cloudflare.ignorePatterns, 'src/providers/**'],
  overrides: [
    // Build scripts and Node tests are explicit CommonJS entry points.
    { files: ['**/*.cjs'], rules: { 'typescript/no-require-imports': 'off' } },
    { files: ['tests/*.test.cjs'], rules: { 'unicorn/consistent-function-scoping': 'off', 'unicorn/prefer-structured-clone': 'off' } },
    { files: ['src/request.js'], globals: {CryptoJS:'readonly', $store: 'readonly', $sleep: 'readonly' }, rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^(publicRequest|timed|within)$' }] } },
    { files: ['src/sama.js'], globals: { Catalogue:'readonly', parseLecteurs:'readonly', pageUrl:'readonly', serverNameFor:'readonly', extractVidmoly:'readonly' },
      rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^Provider$' }] } },
    // Seanime loads these scripts together. The build supplies the cross-file names.
    { files: ['src/hosts.js'], globals: { CryptoJS: 'readonly', publicRequest: 'readonly', probeMedia: 'readonly' },
      rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^(firstOpen|openPage|blogger)$' }] } },
    { files: ['src/library.js'], globals: { $store: 'readonly', publicRequest: 'readonly', within: 'readonly', ownTimer: 'readonly', lineStarts: 'readonly', valid: 'readonly', knownTracks: 'readonly', sameTiming: 'readonly', subtitleWish: 'readonly' },
      rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^(openLibrary|libraryTracks)$' }] } },
    { files: ['src/provider.js'], globals: { openLibrary: 'readonly', libraryTracks: 'readonly', sources: 'readonly', publicRequest: 'readonly', timed: 'readonly', within: 'readonly', $getUserPreference: 'readonly', $store: 'readonly' },
      rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^(Provider|publicRequest)$' }] } },
  ],
})




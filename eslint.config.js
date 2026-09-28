// https://docs.expo.dev/guides/using-eslint/
const fs = require('node:fs')
const path = require('node:path')

const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')

// ---------------------------------------------------------------------------------------------
// Layer boundaries (.claude/rules/architecture.md). Imports only point down:
// app → bootstrap → screens → features → entities → shared; mocks is reachable from bootstrap and tests.
// Flat config replaces a rule's options per matching block, so every block below carries its full list.
// ---------------------------------------------------------------------------------------------

const SRC = path.join(__dirname, 'src')
const TEST_FILES = ['**/*.test.ts', '**/*.test.tsx']

const NO_PARENT_RELATIVE = {
  group: ['../*'],
  message: 'Use the `@/` alias instead of `../` imports.',
}

const layer = (name, why) => ({ regex: `^@/${name}(/|$)`, message: `\`${name}\` is off limits here: ${why}` })

const otherSlice = (layerName, slice) => ({
  regex: `^@/${layerName}/(?!${slice}(/|$))`,
  message: `Slices of \`${layerName}\` do not import each other. Share through a lower layer or props.`,
})

const ownBarrel = (layerName, slice) => {
  const barrel = slice ? `@/${layerName}/${slice}` : `@/${layerName}`
  const message = 'Inside a slice, import the file directly, not the slice barrel.'
  return [barrel, `${barrel}/index`].map((name) => ({ name, message }))
}

const APP = layer('app', 'routes are the top layer.')
const BOOTSTRAP = layer('bootstrap', 'only route layouts use the composition root.')
const SCREENS = layer('screens', 'screens compose features; nothing below them may know screens.')
const FEATURES = layer('features', 'features sit above this layer.')
const ENTITIES = layer('entities', 'entities sit above this layer.')
const SHARED_FROM_APP = layer('shared', 'routes render screens and get providers from bootstrap.')
const MOCKS = layer(
  'mocks',
  'only bootstrap and tests may use the fake backend. Depend on the shared/api port.'
)

function listSlices(layerName) {
  const dir = path.join(SRC, layerName)
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
}

/** Two blocks per scope: app code gets every restriction, tests may also import mocks. */
function boundary(files, { patterns, paths = [] }) {
  const rule = (list) => ['error', { paths, patterns: [NO_PARENT_RELATIVE, ...list] }]
  const withoutMocks = patterns.filter((pattern) => pattern.regex !== MOCKS.regex)
  return [
    { files, ignores: TEST_FILES, rules: { 'no-restricted-imports': rule(patterns) } },
    {
      files: files.map((glob) => glob.replace('*.{ts,tsx}', '*.test.{ts,tsx}')),
      rules: { 'no-restricted-imports': rule(withoutMocks) },
    },
  ]
}

const code = (dir) => [`src/${dir}/**/*.{ts,tsx}`]

const boundaryConfigs = [
  ...boundary(code('app'), { patterns: [FEATURES, ENTITIES, SHARED_FROM_APP, MOCKS] }),
  ...boundary(code('bootstrap'), { patterns: [APP, SCREENS], paths: ownBarrel('bootstrap') }),
  ...boundary(code('mocks'), { patterns: [APP, BOOTSTRAP, SCREENS, FEATURES], paths: ownBarrel('mocks') }),
  ...listSlices('screens').flatMap((slice) =>
    boundary(code(`screens/${slice}`), {
      patterns: [APP, BOOTSTRAP, MOCKS, otherSlice('screens', slice)],
      paths: ownBarrel('screens', slice),
    })
  ),
  ...listSlices('features').flatMap((slice) =>
    boundary(code(`features/${slice}`), {
      patterns: [APP, BOOTSTRAP, SCREENS, MOCKS, otherSlice('features', slice)],
      paths: ownBarrel('features', slice),
    })
  ),
  ...listSlices('entities').flatMap((slice) =>
    boundary(code(`entities/${slice}`), {
      patterns: [APP, BOOTSTRAP, SCREENS, FEATURES, MOCKS, otherSlice('entities', slice)],
      paths: ownBarrel('entities', slice),
    })
  ),
  ...listSlices('shared').flatMap((slice) =>
    boundary(code(`shared/${slice}`), {
      patterns: [APP, BOOTSTRAP, SCREENS, FEATURES, ENTITIES, MOCKS],
      paths: ownBarrel('shared', slice),
    })
  ),
]

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
          pathGroups: [
            {
              pattern: '*react**',
              group: 'external',
              position: 'before', // Goes BEFORE other external imports: Places the matched imports before other imports in the same group
            },
            {
              pattern: '*expo**',
              group: 'external',
              position: 'after', // Goes AFTER other external imports: Places the matched imports after other imports in the same group
            },
            {
              pattern: '@/**',
              group: 'internal',
              position: 'before',
            },
          ],
          pathGroupsExcludedImportTypes: ['react', 'react-native'],
          'newlines-between': 'always',
          alphabetize: {
            order: 'asc',
            caseInsensitive: true,
          },
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/shared/lib/logger.ts'],
    rules: { 'no-console': 'error' },
  },
  ...boundaryConfigs,
])

import { fileURLToPath, URL } from 'node:url'
// import netlify from '@netlify/vite-plugin-tanstack-start'
import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite-plus'

const isTest = process.env.NODE_ENV === 'test' || !!process.env.VITEST
const isViteDevtoolsDisabled = process.env.DISABLE_TANSTACK_VITE_DEVTOOLS === 'true'

const config = defineConfig((configEnv) => {
  // Vite only exposes VITE_-prefixed vars, and only to import.meta.env. Server
  // code reads process.env (AI provider keys, DATABASE_URL, auth secrets), which
  // `vite dev` never populates — so every server-side secret resolved empty and
  // the AI providers all reported AUTH_REQUIRED with a key sitting in .env.
  // Load the full env and merge it in, without clobbering anything the shell
  // already set (CI and Docker pass real values that must win).
  // Not under test: the suite asserts the built-in defaults, and leaking a
  // developer's .env into it makes the results depend on whose machine it runs on.
  if (!isTest && configEnv.mode !== 'test') {
    const fileEnv = loadEnv(configEnv.mode, process.cwd(), '')
    for (const [key, value] of Object.entries(fileEnv)) {
      if (process.env[key] === undefined) process.env[key] = value
    }
  }

  // NOTE: TanStack Start's Vite plugin does not set isSsrBuild=true for its
  // server bundle (it uses the Environment API internally). This alias therefore
  // applies to the CLIENT bundle only — server-only code must import via the
  // explicit subpath '@/shared/lib/db/index' to bypass this alias.
  const shouldStubDbForClientBuild = configEnv.command === 'build' && !configEnv.isSsrBuild
  const streamWebShim = fileURLToPath(
    new URL('./src/shared/lib/node/stream-web.ts', import.meta.url),
  )

  return {
    lint: {
      plugins: ['typescript'],
      categories: {
        correctness: 'off',
      },
      env: {
        builtin: true,
      },
      ignorePatterns: [
        'dist/**',
        'node_modules/**',
        '.tanstack/**',
        '.netlify/**',
        '.agents/**',
        '.github/**',
        'src/routeTree.gen.ts',
        'playwright-report/**',
        'test-results/**',
        'src/components/ui/**',
      ],
      rules: {
        'constructor-super': 'error',
        'for-direction': 'error',
        'getter-return': 'error',
        'no-async-promise-executor': 'error',
        'no-case-declarations': 'error',
        'no-class-assign': 'error',
        'no-compare-neg-zero': 'error',
        'no-cond-assign': 'error',
        'no-const-assign': 'error',
        'no-constant-binary-expression': 'error',
        'no-constant-condition': 'error',
        'no-control-regex': 'error',
        'no-debugger': 'error',
        'no-delete-var': 'error',
        'no-dupe-class-members': 'error',
        'no-dupe-else-if': 'error',
        'no-dupe-keys': 'error',
        'no-duplicate-case': 'error',
        'no-empty': 'error',
        'no-empty-character-class': 'error',
        'no-empty-pattern': 'error',
        'no-empty-static-block': 'error',
        'no-ex-assign': 'error',
        'no-extra-boolean-cast': 'error',
        'no-fallthrough': 'error',
        'no-func-assign': 'error',
        'no-global-assign': 'error',
        'no-import-assign': 'error',
        'no-invalid-regexp': 'error',
        'no-irregular-whitespace': 'error',
        'no-loss-of-precision': 'error',
        'no-misleading-character-class': 'error',
        'no-new-native-nonconstructor': 'error',
        'no-nonoctal-decimal-escape': 'error',
        'no-obj-calls': 'error',
        'no-prototype-builtins': 'error',
        'no-redeclare': 'error',
        'no-regex-spaces': 'error',
        'no-self-assign': 'error',
        'no-setter-return': 'error',
        'no-shadow-restricted-names': 'error',
        'no-sparse-arrays': 'error',
        'no-this-before-super': 'error',
        'no-unassigned-vars': 'error',
        'no-undef': 'error',
        'no-unexpected-multiline': 'error',
        'no-unreachable': 'error',
        'no-unsafe-finally': 'error',
        'no-unsafe-negation': 'error',
        'no-unsafe-optional-chaining': 'error',
        'no-unused-labels': 'error',
        'no-unused-private-class-members': 'error',
        'no-unused-vars': 'error',
        'no-useless-assignment': 'error',
        'no-useless-backreference': 'error',
        'no-useless-catch': 'error',
        'no-useless-escape': 'error',
        'no-with': 'error',
        'preserve-caught-error': 'error',
        'require-yield': 'error',
        'use-isnan': 'error',
        'valid-typeof': 'error',
        'no-array-constructor': 'error',
        'no-unused-expressions': 'error',
        'typescript/ban-ts-comment': 'error',
        'typescript/no-duplicate-enum-values': 'error',
        'typescript/no-empty-object-type': 'error',
        'typescript/no-explicit-any': 'error',
        'typescript/no-extra-non-null-assertion': 'error',
        'typescript/no-misused-new': 'error',
        'typescript/no-namespace': 'error',
        'typescript/no-non-null-asserted-optional-chain': 'error',
        'typescript/no-require-imports': 'error',
        'typescript/no-this-alias': 'error',
        'typescript/no-unnecessary-type-constraint': 'error',
        'typescript/no-unsafe-declaration-merging': 'error',
        'typescript/no-unsafe-function-type': 'error',
        'typescript/no-wrapper-object-types': 'error',
        'typescript/prefer-as-const': 'error',
        'typescript/prefer-namespace-keyword': 'error',
        'typescript/triple-slash-reference': 'error',
        'vite-plus/prefer-vite-plus-imports': 'error',
      },
      overrides: [
        {
          files: ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts'],
          rules: {
            'constructor-super': 'off',
            'getter-return': 'off',
            'no-class-assign': 'off',
            'no-const-assign': 'off',
            'no-dupe-class-members': 'off',
            'no-dupe-keys': 'off',
            'no-func-assign': 'off',
            'no-import-assign': 'off',
            'no-new-native-nonconstructor': 'off',
            'no-obj-calls': 'off',
            'no-redeclare': 'off',
            'no-setter-return': 'off',
            'no-this-before-super': 'off',
            'no-undef': 'off',
            'no-unreachable': 'off',
            'no-unsafe-negation': 'off',
            'no-var': 'error',
            'no-with': 'off',
            'prefer-const': 'error',
            'prefer-rest-params': 'error',
            'prefer-spread': 'error',
          },
        },
        {
          files: ['**/*.{ts,tsx}'],
          rules: {
            'no-console': 'warn',
            eqeqeq: ['error', 'always'],
            'prefer-const': 'error',
            'prefer-template': 'error',
            'no-unused-vars': [
              'error',
              {
                argsIgnorePattern: '^_',
                varsIgnorePattern: '^_',
              },
            ],
            'import/no-duplicates': 'error',
            'react/rules-of-hooks': 'error',
            'react/exhaustive-deps': 'warn',
            'react/static-components': 'error',
            'react/use-memo': 'error',
            'react/preserve-manual-memoization': 'error',
            'react/incompatible-library': 'warn',
            'react/immutability': 'error',
            'react/globals': 'error',
            'react/refs': 'error',
            'react/set-state-in-effect': 'error',
            'react/error-boundaries': 'error',
            'react/purity': 'error',
            'react/set-state-in-render': 'error',
            'react/unsupported-syntax': 'warn',
            'react/only-export-components': [
              'error',
              {
                allowConstantExport: true,
              },
            ],
            'typescript/consistent-type-imports': [
              'error',
              {
                prefer: 'type-imports',
                fixStyle: 'separate-type-imports',
              },
            ],
          },
          plugins: ['react', 'import'],
        },
        {
          files: [
            'scripts/**/*.{ts,js,mjs,cjs}',
            'tools/**/*.{ts,js,mjs,cjs}',
            'server.prod.mjs',
            '**/*.cjs',
          ],
          rules: {
            'no-console': 'off',
            'no-undef': 'off',
            'typescript/ban-ts-comment': 'off',
            'typescript/consistent-type-imports': 'off',
            'typescript/no-explicit-any': 'off',
            'typescript/no-require-imports': 'off',
          },
          globals: {
            Buffer: 'readonly',
            Headers: 'readonly',
            Request: 'readonly',
            Response: 'readonly',
            URL: 'readonly',
            __dirname: 'readonly',
            console: 'readonly',
            fetch: 'readonly',
            module: 'readonly',
            process: 'readonly',
            require: 'readonly',
          },
        },
        {
          files: ['tests/**/*.{ts,tsx}'],
          rules: {
            'typescript/consistent-type-imports': 'off',
            'typescript/no-explicit-any': 'off',
          },
        },
        {
          files: ['src/routes/**/*.tsx'],
          rules: {
            'react/only-export-components': 'off',
          },
          plugins: ['react'],
        },
        {
          files: ['src/**/*.fn.ts', 'src/modules/ai/**/*.ts', 'src/shared/lib/db/index.ts'],
          rules: {
            'no-console': 'off',
          },
        },
        {
          files: [
            'src/components/data-table.tsx',
            'src/shared/ui/DataTable.tsx',
            'src/modules/tasks/ui/views/KanbanBoard.tsx',
          ],
          rules: {
            'react/incompatible-library': 'off',
          },
          plugins: ['react'],
        },
      ],
      options: {
        typeAware: true,
        typeCheck: true,
      },
      jsPlugins: [
        {
          name: 'vite-plus',
          specifier: 'vite-plus/oxlint-plugin',
        },
      ],
    },
    staged: {
      '*': 'vp check --fix',
    },
    fmt: {
      semi: false,
      singleQuote: true,
      trailingComma: 'all',
      printWidth: 100,
      tabWidth: 2,
      useTabs: false,
      bracketSpacing: true,
      arrowParens: 'always',
      endOfLine: 'lf',
      jsxSingleQuote: false,
      sortPackageJson: false,
      ignorePatterns: [
        'dist',
        'node_modules',
        '.tanstack',
        'src/routeTree.gen.ts',
        'pnpm-lock.yaml',
        'playwright-report',
        'test-results',
        '**/*.umd.js',
      ],
    },
    server: {
      port: 2999,
      hmr: {
        protocol: 'ws',
        host: 'localhost',
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./tests/setup.ts'],
      exclude: ['**/node_modules/**', '**/dist/**', '**/tests/e2e/**'],
      include: [
        'tests/unit/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
        'tests/integration/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
      ],
      // The theme defaults are read from the stylesheet, which tests otherwise blank.
      css: { include: [/globals\.css/] },
      // The chat package imports its own CSS, which Node cannot load unless Vite transforms it.
      server: { deps: { inline: ['@edd_remonts/ai-schadcn-chat'] } },
      deps: {
        optimizer: {
          client: {
            include: ['react', 'react-dom'],
          },
        },
      },
    },
    resolve: {
      tsconfigPaths: true,
      dedupe: ['react', 'react-dom'],
      alias: [
        ...(shouldStubDbForClientBuild
          ? [
              {
                find: /^@\/shared\/lib\/db$/,
                replacement: fileURLToPath(
                  new URL('./src/shared/lib/db/browser.ts', import.meta.url),
                ),
              },
            ]
          : []),
        ...(configEnv.isSsrBuild
          ? [
              {
                find: /^stream\/web$/,
                replacement: streamWebShim,
              },
              {
                find: /^stream-browserify\/web$/,
                replacement: streamWebShim,
              },
            ]
          : []),
        {
          find: '@',
          replacement: fileURLToPath(new URL('./src', import.meta.url)),
        },
        {
          find: 'use-sync-external-store/shim/with-selector.js',
          replacement: fileURLToPath(
            new URL('./src/shared/lib/shim-with-selector.ts', import.meta.url),
          ),
        },
        {
          find: 'use-sync-external-store/shim/with-selector',
          replacement: fileURLToPath(
            new URL('./src/shared/lib/shim-with-selector.ts', import.meta.url),
          ),
        },
        {
          find: 'use-sync-external-store/shim/index.js',
          replacement: fileURLToPath(new URL('./src/shared/lib/shim.ts', import.meta.url)),
        },
        {
          find: 'use-sync-external-store/shim',
          replacement: fileURLToPath(new URL('./src/shared/lib/shim.ts', import.meta.url)),
        },
      ],
    },
    ssr: {
      external: ['pdf-parse'],
    },
    plugins: [
      !isViteDevtoolsDisabled &&
        devtools({
          // The console-piping SSE (/__tsd/console-pipe/sse) was crashing the
          // renderer with ERR_INCOMPLETE_CHUNKED_ENCODING during client-side
          // navigation, killing the page on transitions between admin routes.
          consolePiping: { enabled: false },
        }),
      tailwindcss(),
      !isTest &&
        tanstackStart({
          srcDirectory: './src',
          router: {
            routeToken: 'route',
          },
        }),
      viteReact(),
      // netlify(),
    ].filter(Boolean),
  }
})

export default config

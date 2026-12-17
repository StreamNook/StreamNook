import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default tseslint.config(
  { ignores: ['dist', 'src-tauri', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      'no-console': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'CallExpression[callee.property.name=/^toLocale(Date|Time)String$/][arguments.length>1]',
          message: 'Builds a formatter on every call. Use formatWhen from utils/formatWhen.',
        },
        {
          selector: 'CallExpression[callee.name=/^use(App|multiNook)Store$/][arguments.length=0]',
          message: 'Redraws on every change in the store. Select the fields this component reads.',
        },
        {
          selector:
            "CallExpression[callee.property.name='then'] > ArrowFunctionExpression > CallExpression.body[callee.property.name='push']",
          message: 'Leaks the listener when the component closes first. Stop it on arrival if already closed.',
        },
        {
          selector: "Property[kind='get'] CallExpression[callee.name=/^(translate|tOr)$/]",
          message: 'The React Compiler caches this getter, so the text never changes language. Keep a labelKey and render t(labelKey) from useT().',
        },
        {
          selector: 'JSXExpressionContainer CallExpression[callee.name=/^(translate|tOr)$/]',
          message: 'The React Compiler caches this call, so the text never changes language. Use t() from useT() in the component.',
        },
        {
          selector: 'JSXAttribute CallExpression[callee.name=/^(translate|tOr)$/]',
          message: 'The React Compiler caches this call, so the text never changes language. Use t() from useT() in the component.',
        },
      ],

      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],

      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
  // React Compiler rollout boundary. eslint-plugin-react-hooks 7.1 reports
  // every compiler-rule violation; inside the paths the compiler actually
  // compiles (vite.config.mjs REACT_COMPILER_SOURCES) they stay errors, so a
  // regression there fails the gate. Everywhere else they are warnings until
  // that path joins the rollout: visible, counted, not blocking.
  {
    files: ['**/*.{ts,tsx}'],
    ignores: [
      'src/components/ChatMessage.tsx',
      'src/components/ChatMessageList.tsx',
      'src/components/PlayerStatsOverlay.tsx',
      'src/components/chat/**',
      'src/components/multichat/**',
      'src/components/settings/**',
      'src/components/ui/**',
    ],
    rules: {
      'react-hooks/static-components': 'warn',
      'react-hooks/use-memo': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-render': 'warn',
      'react-hooks/error-boundaries': 'warn',
      'react-hooks/globals': 'warn',
    },
  },
  // Inside the settings directory but not yet in the rollout (mirrors
  // REACT_COMPILER_EXCLUDES in vite.config.mjs).
  {
    files: [
      'src/components/settings/ProfileSettings.tsx',
      'src/components/settings/ProfileOverview.tsx',
      'src/components/settings/PluginsSettings.tsx',
      'src/components/multichat/BlendedChatPane.tsx',
    ],
    rules: {
      'react-hooks/immutability': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
    },
  },
  {
    files: ['src/utils/logger.ts', 'src/services/logService.ts', 'src/utils/llDiagnostics.ts'],
    rules: {
      'no-console': 'off',
    },
  },
);

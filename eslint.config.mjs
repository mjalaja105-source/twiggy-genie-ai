import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'src/**/*', 'server/**/*', 'evaluation/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];

module.exports = {
  root: true,
  extends: '@react-native/eslint-config',
  ignorePatterns: [
    'node_modules/',
    'dist/',
    'backend/',
    'infra/',
    'fastlane/',
    'scripts/',
    'coverage/',
  ],
  rules: {
    // Inline styles is codebase ka design pattern hai (StyleSheet.create
    // har screen me hai) — isliye ye rule band hai.
    'react-native/no-inline-styles': 'off',
    // @react-native/eslint-config 0.73 ka prettier plugin prettier v3 ke
    // saath crash karta hai (resolveConfig.sync). Formatting prettier CLI
    // se alag check hoti hai, isliye ye rule yahan band hai.
    'prettier/prettier': 'off',
  },
};

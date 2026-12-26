module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/__tests__'],
  transform: {
    '^.+\\.(js|ts|tsx)$': 'babel-jest',
  },
  // Native libraries that ship untranspiled ESM in their package entry
  // (Phase 10: datetimepicker; image-picker for symmetry/safety).
  transformIgnorePatterns: [
    'node_modules/(?!(@react-native-community/datetimepicker|react-native-image-picker)/)',
  ],
};

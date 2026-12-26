module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/__tests__'],
  transform: {
    '^.+\\.(js|ts|tsx)$': 'babel-jest',
  },
};

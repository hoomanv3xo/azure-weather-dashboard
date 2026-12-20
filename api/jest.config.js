/** Unit tests: no Azure or Azurite needed. */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testPathIgnorePatterns: ['\\.integration\\.test\\.ts$'],
};

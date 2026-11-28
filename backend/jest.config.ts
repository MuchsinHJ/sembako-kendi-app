/** @type {import('ts-jest').JestConfigWithTsJest} */
export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  maxWorkers: 1, // Run tests sequentially to avoid database conflicts
  testTimeout: 30000, // 30 second timeout for API tests
  // Arahkan Prisma ke database test (<nama>_test), bukan database dev.
  setupFiles: ['<rootDir>/tests/setup/env.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        useESM: true,
      },
    ],
  },
  extensionsToTreatAsEsm: ['.ts'],
};

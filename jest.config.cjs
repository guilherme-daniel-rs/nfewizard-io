module.exports = {
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/examples/'],
  modulePathIgnorePatterns: ['<rootDir>/examples'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: '<rootDir>/tsconfig.base.json',
      useESM: true,
    }],
  },
  moduleNameMapper: {
    '^@nfewizard/shared$': '<rootDir>/packages/shared/src/index.ts',
    '^@nfewizard/shared/(.*)$': '<rootDir>/packages/shared/src/$1',
    '^@nfewizard/types$': '<rootDir>/packages/types/src/index.ts',
    '^@nfewizard/types/(.*)$': '<rootDir>/packages/types/src/$1',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
};

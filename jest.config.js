module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/pruebas/jest'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.jest.json' }],
  },
};

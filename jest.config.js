module.exports = {
  preset: '@react-native/jest-preset',
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'mjs', 'json', 'node'],
  testMatch: [
    '**/__tests__/**/*.(test|spec).(ts|tsx|js)',
    '**/*.(test|spec).(ts|tsx|js)'
  ],
  transform: {
    // mjs: msw 3 depèn de paquets només ESM (rettime) que Jest ha de transpilar
    '^.+\\.(js|jsx|mjs|ts|tsx)$': '<rootDir>/jest.transform.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|expo|expo-[^/]+|@expo|@expo-google-fonts|react-native-reanimated|react-native-worklets|react-native-gesture-handler|react-native-svg|react-native-webview|@react-native-async-storage|@react-native-google-signin|@react-native-community|@react-native-clipboard|msw|@msw|@mswjs|rettime|@open-draft|headers-polyfill|tough-cookie|cookie|until-async)/)',
  ],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testEnvironment: 'node',
  // Marge per a renders freds sota càrrega (CI, workers en paral·lel): evita timeouts intermitents
  testTimeout: 15000,
  // Force exit to handle worker processes that don't exit cleanly
  forceExit: true,
  // Run tests in a single worker to reduce open handle issues
  maxWorkers: '50%',
  moduleNameMapper: {
    '\\.(jpg|jpeg|png|gif|svg|ttf)$': '<rootDir>/__mocks__/fileMock.js',
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@env$': '<rootDir>/__mocks__/env.js',
    '^expo-linear-gradient$': '<rootDir>/__mocks__/expo-linear-gradient.js',
    '^expo-constants$': '<rootDir>/__mocks__/expo-constants.js',
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx,js,jsx}',
    '!src/**/*.d.ts',
    '!src/**/__tests__/**',
    '!src/**/*.test.{ts,tsx,js,jsx}',
    '!src/**/*.spec.{ts,tsx,js,jsx}',
    '!src/services/dto/**',
    '!src/types/**',
    '!src/models/index.ts',
    '!src/hooks/index.ts',
    '!src/services/mappers/index.ts',
    '!src/utils/mockData.ts',
    '!src/services/firebase.ts'
  ],
  coverageReporters: ['json', 'lcov', 'text', 'clover', 'html'],
  coverageDirectory: 'coverage',
};

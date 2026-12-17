import nextJest from 'next/jest.js';

const createJestConfig = nextJest({ dir: './' });

/** @type {import('jest').Config} */
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testEnvironment: 'jest-environment-jsdom',
  // `e2e/` es de Playwright, no de jest (ver e2e/README.md). La convención de nombrarlas
  // `*.e2e.ts` ya las deja fuera del testMatch por defecto, pero basta con que alguien copie una
  // prueba como `*.spec.ts` ahí para que `npm test` la intente correr con el runner equivocado y
  // falle con un críptico "Class extends value undefined" — ya pasó una vez. Ignorar la carpeta
  // entera cierra esa puerta sin depender de recordar la convención.
  testPathIgnorePatterns: [
    '<rootDir>/.next/',
    '<rootDir>/node_modules/',
    '<rootDir>/e2e/',
  ],
  modulePathIgnorePatterns: ['<rootDir>/.next/'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
};

/**
 * `next-intl` y `use-intl` sólo se publican como ESM, y `next/jest` deja todo `node_modules` sin
 * transformar. Se reabre la lista para ellos y sus dependencias de formato de mensajes; el resto
 * de los paquetes sigue igual.
 */
const ESM_PACKAGES = ['next-intl', 'use-intl', '@formatjs', 'intl-messageformat', '@schummar'];

export default async function jestConfig() {
  const config = await createJestConfig(customJestConfig)();
  config.transformIgnorePatterns = [
    `/node_modules/(?!(${ESM_PACKAGES.join('|')})/)`,
    '^.+\\.module\\.(css|sass|scss)$',
  ];
  return config;
}

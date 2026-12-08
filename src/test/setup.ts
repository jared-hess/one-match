import '@testing-library/jest-dom/vitest';
import { transferableAbortController } from 'node:util';

// React Router uses Node's Request implementation in the DOM test environment.
Object.defineProperty(globalThis, 'AbortController', {
  configurable: true,
  value: transferableAbortController().constructor
});

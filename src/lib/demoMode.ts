export const ACTIVE_DEMO_ACCOUNT = 'one-match:demo-account';
import type { MutationResult } from '../types';

export function isDemoModeEnabled(options?: { demoMode?: boolean }): boolean {
  return options?.demoMode === true;
}

export function createDemoMutationResult<T>(data: T | null = null): MutationResult<T> {
  return {
    data,
    error: null,
    demoMode: true
  };
}

export function createUnavailableMutationResult<T>(message: string): MutationResult<T> {
  return {
    data: null,
    error: new Error(message),
    demoMode: false
  };
}

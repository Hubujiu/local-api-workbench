import { signal } from "nsh";
import type { RecordData } from "./workspace";

export function createCaseSession() {
  return {
    selection: signal<string[]>([]),
    evidence: signal<Record<string, { data: RecordData; open: boolean }>>(
      Object.create(null),
    ),
    batch: signal<{
      running: boolean;
      total: number;
      completed: number;
      passed: number;
      failed: number;
      cancelled: boolean;
      stoppedOnError: boolean;
      currentName?: string;
    } | null>(null),
  };
}

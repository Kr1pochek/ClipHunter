import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';

export class CancellationContext {
  private cancelled = false;
  private readonly children = new Set<ChildProcess>();

  get isCancelled(): boolean { return this.cancelled; }
  add(child: ChildProcess): void { this.children.add(child); }
  remove(child: ChildProcess): void { this.children.delete(child); }
  throwIfCancelled(): void { if (this.cancelled) throw new CancellationError(); }

  cancel(): void {
    this.cancelled = true;
    for (const child of this.children) {
      if (!child.pid || child.killed) continue;
      if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
      else child.kill('SIGTERM');
    }
  }
}

export class CancellationError extends Error {
  constructor() { super('Operation cancelled'); this.name = 'CancellationError'; }
}

import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { distinctBy } from './distinct-by';

interface User {
  id: number;
  name: string;
}

describe('distinctBy', () => {
  const users = signal<User[]>([
    { id: 1, name: 'Ann' },
    { id: 2, name: 'Bob' },
    { id: 1, name: 'Ann (dup)' },
  ]);

  it('keeps the first element for every key', () => {
    expect(distinctBy<User, number>((u) => u.id)(users)().map((u) => u.name)).toEqual([
      'Ann',
      'Bob',
    ]);
  });

  it('calls the key selector once per element', () => {
    const key = vi.fn((u: User) => u.id);
    distinctBy(key)(users)();
    expect(key).toHaveBeenCalledTimes(3);
  });

  it('works with pipe() and from()', () => {
    expect(
      pipe(
        users,
        distinctBy((u) => u.name.length),
      )(),
    ).toHaveLength(2);
    expect(from(users).distinctBy((u) => u.id)()).toHaveLength(2);
  });
});

import { describe, expect, it } from 'vitest';
import { modelliNoti } from '../../src/domain/Sessioni/Policies/ModelliNoti';

describe('Modelli noti', () => {
  it('Propone gli alias di ogni agente; la shell non ne ha', () => {
    expect(modelliNoti('claude')).toContain('sonnet');
    expect(modelliNoti('codex')).toContain('gpt-5-codex');
    expect(modelliNoti('shell')).toEqual([]);
  });
});

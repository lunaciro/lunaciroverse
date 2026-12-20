import { describe, it, expect } from 'vitest';
import { rankVoices } from '../src/voice';

const v = (name: string, lang = 'en-US', localService = true) => ({ name, lang, localService });

describe('voice ranking', () => {
  it('prefers natural/neural voices over plain ones', () => {
    const r = rankVoices([v('Microsoft David'), v('Microsoft Aria Online (Natural)'), v('Alex')]);
    expect(r[0].name).toBe('Microsoft Aria Online (Natural)');
  });

  it('never offers novelty or robotic voices', () => {
    const r = rankVoices([v('Zarvox'), v('Fred'), v('Bad News'), v('Samantha'), v('eSpeak English')]);
    expect(r.map((x) => x.name)).toEqual(['Samantha']);
  });

  it('drops non-English voices', () => {
    const r = rankVoices([v('Thomas', 'fr-FR'), v('Anna', 'de-DE'), v('Karen', 'en-AU')]);
    expect(r.map((x) => x.name)).toEqual(['Karen']);
  });

  it('prefers en-US over other English at equal quality', () => {
    const r = rankVoices([v('Voice B', 'en-GB'), v('Voice A', 'en-US')]);
    expect(r[0].name).toBe('Voice A');
  });

  it('ranks premium Apple voices above standard ones', () => {
    const r = rankVoices([v('Samantha'), v('Ava (Premium)'), v('Daniel', 'en-GB')]);
    expect(r[0].name).toBe('Ava (Premium)');
  });

  it('returns an empty list when nothing suitable exists', () => {
    expect(rankVoices([v('Zarvox'), v('Amelie', 'fr-FR')])).toEqual([]);
    expect(rankVoices([])).toEqual([]);
  });
});

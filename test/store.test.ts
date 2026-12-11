import { describe, expect, it } from 'vitest';
import { examStart, examSubmit, getProgress } from '../src/store/progress';

describe('Klausur', () => {
  it('eine abgegebene (auch nicht bestandene) Klausur schreibt nichts in die Wiederholung', () => {
    const before = JSON.stringify(getProgress().cards);
    examStart('ZK');
    examSubmit();
    const p = getProgress();
    expect(JSON.stringify(p.cards)).toBe(before);
    const last = p.exams[p.exams.length - 1];
    expect(last.grade).toBe('5,0');
  });
});

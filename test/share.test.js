import { describe, it, expect, beforeEach } from 'vitest';
import { loadApp } from './loadApp.js';

let share;
beforeEach(() => {
  share = loadApp().app.share;
  share.emails = []; // fresh recipient list per test
});

describe('share._isValid', () => {
  it('accepts well-formed addresses', () => {
    for (const e of ['a@b.com', 'gabriel.volfzon@telecine.com.br', 'x+tag@dominio.io']) {
      expect(share._isValid(e), e).toBe(true);
    }
  });
  it('rejects malformed addresses', () => {
    for (const e of ['', 'plainaddress', 'a@b', 'a@@b.com', 'a b@c.com']) {
      expect(share._isValid(e), e).toBe(false);
    }
  });
  it('tolerates surrounding whitespace', () => {
    expect(share._isValid('  a@b.com  ')).toBe(true);
  });
});

describe('share.add / remove', () => {
  it('adds a trimmed address to the list', () => {
    share.add('  user@x.com ');
    expect(share.emails).toEqual(['user@x.com']);
  });

  it('strips trailing commas and semicolons left by the input handler', () => {
    share.add('user@x.com,');
    share.add('two@x.com;');
    expect(share.emails).toEqual(['user@x.com', 'two@x.com']);
  });

  it('ignores empty input', () => {
    share.add('   ');
    expect(share.emails).toEqual([]);
  });

  it('de-duplicates repeated addresses', () => {
    share.add('dup@x.com');
    share.add('dup@x.com');
    expect(share.emails).toEqual(['dup@x.com']);
  });

  it('removes an address by value', () => {
    share.add('a@x.com');
    share.add('b@x.com');
    share.remove('a@x.com');
    expect(share.emails).toEqual(['b@x.com']);
  });
});

import { describe, it, expect } from 'vitest';
import { vttToText } from '../src/capture/vtt.js';

const SAMPLE = `WEBVTT
Kind: captions
Language: en

00:00:00.080 --> 00:00:01.280
hello world

00:00:01.280 --> 00:00:02.500
hello world

00:00:02.500 --> 00:00:03.900
this is <c>a</c> test
`;

describe('vttToText', () => {
  it('strips headers/timing and dedups consecutive repeats', () => {
    expect(vttToText(SAMPLE)).toBe('hello world this is a test');
  });

  it('returns empty string for empty input', () => {
    expect(vttToText('WEBVTT\n')).toBe('');
  });
});

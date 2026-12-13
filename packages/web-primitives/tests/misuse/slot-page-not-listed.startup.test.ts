// Case i (start-up): a fill names its point by reference, so a point that no page declares cannot be
// written. What can happen is a fill for a page the web app does not list: it fails at start.
import { createWebApp } from '@joistkit/web-primitives';
import { describe, expect, it } from 'vitest';
import { notesList } from '../fixture/notes/web/pages/notes-list.tsx';
import { fills } from '../fixture/notes/web/slots.tsx';

describe('misuse case i: a slot fill for a page the web app does not list', () => {
  it('fails naming the point and its page', () => {
    expect(() => createWebApp({ pages: [notesList], slots: fills })).toThrow('slot notes.detail.sidebar: page notes.detail is not listed in the web app');
  });
});

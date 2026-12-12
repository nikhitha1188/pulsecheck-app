import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildHeadline } from '../src/utils/headline.js';

describe('buildHeadline', () => {
  it('returns empty headline when there are no monitors', () => {
    assert.deepEqual(buildHeadline([]), {
      primary: 'Nothing to watch yet.',
      secondary: null,
      tone: 'neutral',
    });
  });

  it('returns healthy headline when all monitors are up', () => {
    const monitors = [
      { name: 'API', isActive: true, lastStatus: 'up', recentChecks: [] },
      { name: 'Web', isActive: true, lastStatus: 'up', recentChecks: [] },
      { name: 'Docs', isActive: true, lastStatus: 'up', recentChecks: [] },
      { name: 'Auth', isActive: true, lastStatus: 'up', recentChecks: [] },
    ];

    assert.deepEqual(buildHeadline(monitors), {
      primary: 'All 4 sites are breathing.',
      secondary: null,
      tone: 'neutral',
    });
  });

  it('reports down count and when the monitor went quiet from recentChecks', () => {
    const now = new Date('2026-12-11T12:00:00Z').getTime();
    const monitors = [
      { name: 'API', isActive: true, lastStatus: 'up', recentChecks: [] },
      { name: 'Web', isActive: true, lastStatus: 'up', recentChecks: [] },
      { name: 'Docs', isActive: true, lastStatus: 'up', recentChecks: [] },
      {
        name: 'Billing',
        isActive: true,
        lastStatus: 'down',
        lastCheckedAt: '2026-12-11T11:59:00Z',
        recentChecks: [
          { status: 'up', checkedAt: '2026-12-11T11:50:00Z' },
          { status: 'down', checkedAt: '2026-12-11T11:55:00Z' },
          { status: 'down', checkedAt: '2026-12-11T11:59:00Z' },
        ],
      },
    ];

    assert.deepEqual(buildHeadline(monitors, now), {
      primary: '3 of 4 sites are breathing.',
      secondary: 'Billing went quiet 5 min ago.',
      tone: 'down',
    });
  });

  it('notes degraded slow monitors without counting them as down', () => {
    const monitors = [
      { name: 'API', isActive: true, lastStatus: 'up', recentChecks: [] },
      { name: 'Search', isActive: true, lastStatus: 'degraded', recentChecks: [] },
    ];

    assert.deepEqual(buildHeadline(monitors), {
      primary: 'All 2 sites are breathing.',
      secondary: 'Search is responding slowly.',
      tone: 'muted',
    });
  });

  it('ignores paused monitors when counting outages', () => {
    const monitors = [
      { name: 'API', isActive: true, lastStatus: 'up', recentChecks: [] },
      { name: 'Staging', isActive: false, lastStatus: 'down', recentChecks: [] },
    ];

    assert.deepEqual(buildHeadline(monitors), {
      primary: 'All 2 sites are breathing.',
      secondary: null,
      tone: 'neutral',
    });
  });
});

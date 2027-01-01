import test from 'node:test';
import assert from 'node:assert/strict';
import {
  destinationToPath,
  hubPath,
  normalizePidSlug,
  parseRoute,
  profilePath,
  projectPath,
  routeToDestination,
} from './router';

test('parseRoute resolves core destinations and trailing slashes', () => {
  assert.deepEqual(parseRoute('/'), { name: 'home' });
  assert.deepEqual(parseRoute('/explore/'), { name: 'explore' });
  assert.deepEqual(parseRoute('/match'), { name: 'match' });
  assert.deepEqual(parseRoute('/inbox'), { name: 'inbox' });
  assert.deepEqual(parseRoute('/profile'), { name: 'profile' });
});

test('parseRoute handles search query, project PIDs, hubs, and public usernames', () => {
  assert.deepEqual(parseRoute('/search', '?q=rust%20security'), {
    name: 'search',
    query: 'rust security',
  });
  assert.deepEqual(parseRoute('/p/xy-482910'), { name: 'project', pid: 'XY-482910' });
  assert.deepEqual(parseRoute('/p/%23XY-519042'), { name: 'project', pid: 'XY-519042' });
  assert.deepEqual(parseRoute('/hub/hub-web'), { name: 'hub', hubId: 'hub-web', tab: 'overview' });
  assert.deepEqual(parseRoute('/hub/hub-ai/channel/'), { name: 'hub', hubId: 'hub-ai', tab: 'channel' });
  assert.deepEqual(parseRoute('/hub/hub-hack/unknown'), { name: 'notFound', pathname: '/hub/hub-hack/unknown' });
  assert.deepEqual(parseRoute('/u/ananyav'), { name: 'publicProfile', username: 'ananyav' });
  assert.deepEqual(parseRoute('/u/@devansh_k'), { name: 'publicProfile', username: 'devansh_k' });
});

test('parseRoute handles P0 compliance, admin, auth, and 404 routes', () => {
  assert.deepEqual(parseRoute('/auth'), { name: 'auth' });
  assert.deepEqual(parseRoute('/onboarding'), { name: 'onboarding' });
  assert.deepEqual(parseRoute('/settings/profile'), { name: 'settingsProfile' });
  assert.deepEqual(parseRoute('/notifications'), { name: 'notifications' });
  assert.deepEqual(parseRoute('/saved'), { name: 'saved' });
  assert.deepEqual(parseRoute('/admin'), { name: 'admin', section: 'overview' });
  assert.deepEqual(parseRoute('/admin/moderation'), { name: 'admin', section: 'moderation' });
  assert.deepEqual(parseRoute('/admin/users'), { name: 'admin', section: 'users' });
  assert.deepEqual(parseRoute('/legal/grievance'), { name: 'legal', doc: 'grievance' });
  assert.deepEqual(parseRoute('/legal'), { name: 'legal', doc: 'privacy' });
  assert.deepEqual(parseRoute('/legal/unknown-doc'), {
    name: 'notFound',
    pathname: '/legal/unknown-doc',
  });
  assert.deepEqual(parseRoute('/nope/route'), { name: 'notFound', pathname: '/nope/route' });
});

test('path builders and destination mapping stay canonical', () => {
  assert.equal(normalizePidSlug('#xy-102938'), 'XY-102938');
  assert.equal(projectPath('#XY-482910'), '/p/XY-482910');
  assert.equal(hubPath('hub-web'), '/hub/hub-web');
  assert.equal(hubPath('hub-web', 'channel'), '/hub/hub-web/channel');
  assert.equal(profilePath('@meilin_ux'), '/u/meilin_ux');
  assert.equal(destinationToPath('Mind Match'), '/match');
  assert.equal(routeToDestination({ name: 'search', query: 'ai' }), 'Explore');
  assert.equal(routeToDestination({ name: 'hub', hubId: 'hub-web', tab: 'projects' }), 'Explore');
});

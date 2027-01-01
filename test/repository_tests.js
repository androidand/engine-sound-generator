// This repository is public. Applications that use it are not: their plans, paths and
// agent working files belong in their own repositories.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

const FORBIDDEN = 'brick.?now|/Users/[a-z]';

test('no private application names or home paths are committed', () => {
    let found = '';
    try {
        found = execFileSync('git', ['grep', '-I', '-n', '-i', '-E', FORBIDDEN, '--', '.', ':!test/repository_tests.js'], { encoding: 'utf8' });
    } catch (error) {
        if (error.status !== 1) throw error;
    }
    assert.equal(found, '');
});

test('no agent working files are committed', () => {
    const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n');
    assert.deepEqual(files.filter((file) => /(^|\/)\.(skein|opencode)(\/|$)/.test(file)), []);
});

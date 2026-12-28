import test from 'node:test';
import assert from 'node:assert/strict';

const main = 'sector-zero-reborn';
for (const version of ['0.7a', '0.7b']) {
  const legacy = main + '-preview-' + version.replace('.', '');
  const key = legacy + '-rc';
  const original = await import('../test-builds/' + version + '/src/profile.js');
  const rc = await import('../test-builds/' + version + '-rc/src/profile.js');
  function storage() {
    const data = new Map([[main, '{"xp":800}']]);
    return {getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v)};
  }

  test(version + ' acceptance imports the previous preview once and cannot overwrite it', () => {
    const store = storage();
    const before = original.readProfile(store, true);
    before.xp = 900;
    assert.ok(original.saveProfile(before, store));
    const saved = store.getItem(legacy);
    const copy = rc.readProfile(store, true);
    assert.equal(copy.xp, 900);
    copy.xp = 1000;
    assert.ok(rc.saveProfile(copy, store));
    assert.equal(store.getItem(legacy), saved);
    assert.ok(original.saveProfile(before, store));
    assert.equal(rc.readProfile(store, true).xp, 1000);
    assert.equal(store.getItem(main), '{"xp":800}');
  });

  test(version + ' fresh acceptance seeds from main and protects malformed data', () => {
    const store = storage();
    assert.equal(rc.readProfile(store, true).xp, 800);
    assert.ok(store.getItem(key));
    assert.equal(store.getItem(legacy), null);
    store.setItem(key, '{');
    const invalid = rc.readProfile(store, true);
    assert.ok(rc.readOnly(invalid));
    assert.equal(rc.saveProfile(invalid, store), false);
    assert.equal(store.getItem(key), '{');
    assert.equal(store.getItem(main), '{"xp":800}');
  });
}

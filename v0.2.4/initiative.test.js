'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { selectReadyActor, spendAction, predictActionOrder } = require('./initiative.js');

function runTests(assert, selectReadyActor, spendAction) {
  const actor = (label, rate, order = 0, isPlayer = false) => ({
    label, apRate: rate, currentAp: 0, hp: 10, tieOrder: order, isPlayer
  });
  function sequence(actors, count) {
    const result = [];
    for (let i = 0; i < count; i++) {
      const ready = selectReadyActor(actors);
      assert.equal(ready.currentAp, 1);
      result.push(ready.label);
      spendAction(ready);
    }
    return result.join(' ');
  }
  assert.equal(sequence([actor('P',1,0,true),actor('E2',1,1),actor('E1',1,0)], 9), 'P E1 E2 P E1 E2 P E1 E2');
  assert.equal(sequence([actor('P',2,0,true),actor('E',1)], 6), 'P P E P P E');
  assert.equal(sequence([actor('P',1,0,true),actor('E',1.5)], 10), 'E P E P E E P E P E');
  assert.equal(sequence([actor('P',3,0,true),actor('E',2)], 5), 'P E P P E');
  const p = actor('P',2,0,true), e = actor('E',1);
  assert.equal(selectReadyActor([p,e]),p);
  assert.equal(p.currentAp,1);
  assert.equal(e.currentAp,0.5);
  assert.equal(selectReadyActor([p,e]),p);
  assert.equal(e.currentAp,0.5);
  spendAction(p);
  assert.equal(selectReadyActor([p,e]),p);
  assert.equal(e.currentAp,1);
  spendAction(p);
  assert.equal(selectReadyActor([p,e]),e);
  assert.equal(p.currentAp,0);
  e.hp=0;
  assert.equal(selectReadyActor([e,p]),p);
  assert.equal(selectReadyActor([e]),null);
  assert.throws(()=>spendAction(actor('E',1)));
  assert.throws(()=>selectReadyActor([actor('E',0)]));
  const counts = sequence([actor('P',1.1,0,true),actor('E',1.9)],3000).split(' ');
  assert.equal(counts.filter(x=>x==='P').length,1100);
  assert.equal(counts.filter(x=>x==='E').length,1900);
}

test('initiative timing, ties, freeze, dead actors, and fractional accumulation', () => {
  runTests(assert, selectReadyActor, spendAction);
});

test('forecast agrees with actual initiative and never mutates live actors', () => {
  const actor = (label, apRate, isPlayer = false, tieOrder = 0, currentAp = 0, hp = 10) =>
    ({ label, apRate, isPlayer, tieOrder, currentAp, hp });
  for (const actors of [
    [actor('P', 1, true), actor('E2', 1, false, 1), actor('E1', 1)],
    [actor('P', 1.5, true), actor('E1', 1), actor('E2', 0.75, false, 1)],
    [actor('P', 1, true, 0, 1), actor('E1', 2, false, 0, 1), actor('E2', 1, false, 1, 0.2, 0)],
    [actor('P', 1.1, true, 0, 0.42), actor('E1', 1.9, false, 0, 0.85)],
  ]) {
    const before = JSON.stringify(actors);
    const actual = actors.map(a => ({ ...a }));
    const expected = [];
    for (let i = 0; i < 8; i++) {
      const ready = selectReadyActor(actual);
      expected.push(ready.label);
      spendAction(ready);
    }
    assert.deepEqual(predictActionOrder(actors), expected);
    assert.equal(JSON.stringify(actors), before);
  }
  const p = actor('P', 1, true, 0, 1);
  const e = actor('E1', 1, false, 0, 1);
  assert.deepEqual(predictActionOrder([p, e], 4), ['P', 'E1', 'P', 'E1']);
  spendAction(p);
  assert.deepEqual(predictActionOrder([p, e], 4), ['E1', 'P', 'E1', 'P']);
  e.hp = 0;
  assert.deepEqual(predictActionOrder([p, e], 4), ['P', 'P', 'P', 'P']);
  assert.deepEqual(predictActionOrder([e]), []);
  assert.deepEqual(predictActionOrder([p], 0), []);
});

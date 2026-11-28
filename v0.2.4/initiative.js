/* Independent action gauge scheduler (normalized 0..1). */
'use strict';
const AP_THRESHOLD = 1;
const AP_EPSILON = 1e-9;

function selectReadyActor(actors) {
  const living = actors.filter(actor => actor.hp > 0);
  if (!living.length) return null;
  for (const actor of living) {
    if (!Number.isFinite(actor.apRate) || actor.apRate <= 0 ||
        !Number.isFinite(actor.currentAp) || actor.currentAp < 0 ||
        actor.currentAp > AP_THRESHOLD + AP_EPSILON) {
      throw new RangeError('Invalid initiative state for ' + actor.label);
    }
  }
  const time = Math.min(...living.map(actor =>
    Math.max(0, (AP_THRESHOLD - actor.currentAp) / actor.apRate)));
  for (const actor of living) {
    actor.currentAp = Math.min(AP_THRESHOLD, actor.currentAp + time * actor.apRate);
    if (AP_THRESHOLD - actor.currentAp <= AP_EPSILON) actor.currentAp = AP_THRESHOLD;
  }
  // Simultaneously ready actors retain their gauges until they act.
  return living.filter(actor => actor.currentAp === AP_THRESHOLD)
    .sort((a, b) => Number(b.isPlayer) - Number(a.isPlayer) || a.tieOrder - b.tieOrder)[0];
}

function spendAction(actor) {
  if (actor.currentAp !== AP_THRESHOLD) throw new Error('Actor is not ready');
  actor.currentAp = 0;
}

function predictActionOrder(actors, count = 8) {
  // Work on copies: rendering must never advance the actual encounter.
  const copies = actors.map(actor => ({ ...actor }));
  const order = [];
  for (let i = 0; i < count; i++) {
    const actor = selectReadyActor(copies);
    if (!actor) break;
    order.push(actor.label);
    spendAction(actor);
  }
  return order;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { selectReadyActor, spendAction, predictActionOrder };
}

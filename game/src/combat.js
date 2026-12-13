// Combat maths and resolution: damage preview, hit chance, counterattacks,
// abilities, healing. Every number the player sees comes from previewAttack.
import { terrainAt, rand, killUnit, pushLog } from './state.js';
import { manhattan } from './path.js';

// Damage and hit chance if `attacker` strikes `defender` from (fx, fy).
export function previewAttack(state, attacker, defender, fx = attacker.x, fy = attacker.y) {
  const ground = terrainAt(fx, fy);
  const cover = terrainAt(defender.x, defender.y);
  let damage = attacker.damage + attacker.bonusDamage;
  const notes = [];
  if (ground?.highGround && attacker.range[1] > 1) { damage += 2; notes.push('high ground +2'); }
  if (attacker.bonusDamage) notes.push(`rallied +${attacker.bonusDamage}`);
  if (attacker.aimed) { damage += 4; notes.push('aimed shot +4'); }
  const defence = cover ? cover.defence : 0;
  if (defence) notes.push(`terrain defence −${defence}`);
  damage = Math.max(1, damage - defence);
  let hitChance = 100 - (cover ? cover.cover : 0);
  if (attacker.aimed) hitChance = 100;
  if (hitChance < 100) notes.push(`pinewood cover: ${hitChance}% to hit`);
  // Counterattack: defender strikes back if the attacker is inside its band.
  const d = manhattan(fx, fy, defender.x, defender.y);
  const canCounter = d >= defender.range[0] && d <= defender.range[1];
  const counterDamage = canCounter
    ? Math.max(1, Math.floor(defender.damage / 2) - (ground ? ground.defence : 0))
    : 0;
  return { damage, hitChance, counterDamage, canCounter, notes, lethal: damage >= defender.hp };
}

// Resolve one attack. Returns an event list the renderer turns into flashes
// and floating numbers: {type:'hit'|'miss'|'counter'|'splash'|'burn', unit, amount, why}
export function resolveAttack(state, attacker, defender) {
  const events = [];
  const p = previewAttack(state, attacker, defender);
  const roll = rand(state) * 100;
  if (roll >= p.hitChance) {
    pushLog(state, `${attacker.name} shoots at ${defender.name} — missed! Pinewood cover (${p.hitChance}% to hit).`);
    events.push({ type: 'miss', unit: defender, why: 'pinewood cover' });
    return events;
  }
  defender.hp -= p.damage;
  defender.flash = 1;
  pushLog(state, `${attacker.name} hits ${defender.name} for ${p.damage}${p.notes.length ? ` (${p.notes.join(', ')})` : ''}.`);
  events.push({ type: 'hit', unit: defender, amount: p.damage });

  if (attacker.cls === 'hexer' && defender.hp > 0) {
    defender.burning = 2;
    pushLog(state, `${defender.name} is cursed and burning.`);
    events.push({ type: 'burn', unit: defender });
  }
  if (attacker.nova) {
    for (const other of state.units) {
      if (other.dead || other.side === attacker.side || other.id === defender.id) continue;
      if (manhattan(other.x, other.y, defender.x, defender.y) === 1) {
        other.hp -= 4; other.flash = 1;
        pushLog(state, `Ember Nova splashes ${other.name} for 4.`);
        events.push({ type: 'splash', unit: other, amount: 4 });
        if (other.hp <= 0) killUnit(state, other, 'the Ember Nova');
      }
    }
    attacker.nova = false;
  }
  if (defender.hp <= 0) {
    killUnit(state, defender, attacker.name);
    return events;
  }
  if (p.canCounter && p.counterDamage > 0) {
    attacker.hp -= p.counterDamage;
    attacker.flash = 1;
    pushLog(state, `${defender.name} counterattacks ${attacker.name} for ${p.counterDamage}.`);
    events.push({ type: 'counter', unit: attacker, amount: p.counterDamage });
    if (attacker.hp <= 0) killUnit(state, attacker, `${defender.name}'s counterattack`);
  }
  return events;
}

export function resolveMend(state, mender, ally) {
  const healed = Math.min(12, ally.maxHp - ally.hp);
  ally.hp += healed;
  ally.burning = 0;
  pushLog(state, `${mender.name} mends ${ally.name} for ${healed} HP and douses any curse.`);
  return [{ type: 'heal', unit: ally, amount: healed }];
}

// Instant abilities that do not need a target tile. Targeted ones (Mend, Nova,
// Aimed Shot) arm a flag the next attack/heal consumes.
export function useAbility(state, unit) {
  if (unit.abilityUsed) return null;
  unit.abilityUsed = true;
  switch (unit.cls) {
    case 'knight': {
      let rallied = 0;
      for (const ally of state.units) {
        if (ally.dead || ally.side !== unit.side || ally.id === unit.id) continue;
        if (manhattan(ally.x, ally.y, unit.x, unit.y) === 1) { ally.bonusDamage += 3; rallied += 1; }
      }
      pushLog(state, `${unit.name} raises the banner — Rally! ${rallied} adjacent ${rallied === 1 ? 'ally deals' : 'allies deal'} +3 damage this round.`);
      return { kind: 'instant' };
    }
    case 'archer':
      unit.aimed = true;
      pushLog(state, `${unit.name} draws a long breath — Aimed Shot ready (+4 damage, never misses).`);
      return { kind: 'arm-attack' };
    case 'mage':
      unit.nova = true;
      pushLog(state, `${unit.name} kindles an Ember Nova — the next attack splashes.`);
      return { kind: 'arm-attack' };
    case 'mender':
      pushLog(state, `${unit.name} readies bandages — choose an ally to Mend.`);
      return { kind: 'arm-mend' };
    case 'scout':
      pushLog(state, `${unit.name} Dashes — +3 movement this turn.`);
      return { kind: 'dash' };
    default:
      return null;
  }
}

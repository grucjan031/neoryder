// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { DamageLog, demoDeathReport } from '../../src/combat/damage/damageLog';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { appendDeathReport, createDeathReport } from '../../src/ui/deathReport';
import { Hud } from '../../src/ui/hud';

afterEach(() => document.body.replaceChildren());

function player() {
  const bus = new EventBus();
  const health = { current: 100, max: 100 };
  const log = new DamageLog(bus, { playerId: 1, health, yaw: () => 0 });
  const die = (): void => {
    health.current = 0;
    bus.emit('damage_dealt', {
      source: null,
      target: 1,
      amount: 100,
      tags: ['#hazard', '#laser'],
      point: null,
      dir: null,
      knockback: 0,
      killed: true,
    });
    bus.emit('player_died', { id: 1, cause: 'laserHazard' });
  };
  return { bus, health, log, die };
}

describe('raport po śmierci', () => {
  it('pokazuje źródła, kierunki, linię zdrowia i radę także jako tekst', () => {
    const node = createDeathReport(demoDeathReport(2)!);
    const sr = node.querySelector('.death-report__sr')!.textContent!;
    expect(sr).toContain('Łowca 30%');
    expect(sr).toContain('Tył 60%');
    expect(sr).toContain('Rada:');
    expect(node.querySelectorAll('.death-report__source')).toHaveLength(4);
    expect(node.querySelectorAll('[data-direction]')).toHaveLength(4);
    expect(node.querySelector('polyline')!.getAttribute('points')).toContain(
      '99.00,39.00',
    );
    expect(
      node.querySelector('.death-report__visual')!.getAttribute('aria-hidden'),
    ).toBe('true');
    expect(node.querySelector('button')).toBeNull();
  });

  it('bez znanych kierunków nie pokazuje rozetki z samymi zerami', () => {
    const s = player();
    s.die();
    const host = document.createElement('div');
    appendDeathReport(host);
    expect(host.querySelector('.death-report__source')).not.toBeNull();
    expect(host.querySelector('.death-report__compass')).toBeNull();
    expect(host.querySelector('.death-report__sr')!.textContent).not.toContain(
      'Przód',
    );
  });

  it('nic nie dokłada przy pustym dzienniku', () => {
    player();
    const host = document.createElement('div');
    appendDeathReport(host);
    expect(host.childElementCount).toBe(0);
  });

  it('na ekranie śmierci zastępuje wskazówkę i zostawia fokus na „Jeszcze raz”', () => {
    const s = player();
    const hud = new Hud(s.bus, { playerId: 1, damageLog: s.log });
    s.die();
    const death = document.querySelector('.hud__death')!;
    expect(death.querySelector('.death-report')).not.toBeNull();
    expect(death.querySelector<HTMLElement>('.hud__death-tip')!.hidden).toBe(
      true,
    );
    expect(death.querySelector('.hud__death-cause')!.textContent).toContain(
      'Laser otoczenia',
    );
    expect(death.querySelector<HTMLElement>('.hud__death-cause')!.hidden).toBe(
      true,
    );
    expect(document.activeElement?.className).toBe('hud__retry');
    hud.dispose();
  });

  it('bez wpisów zostaje dotychczasowa przyczyna i wskazówka', () => {
    const s = player();
    const hud = new Hud(s.bus, { playerId: 1, damageLog: s.log });
    s.bus.emit('player_died', { id: 1, cause: 'gunner' });
    expect(document.querySelector('.death-report')).toBeNull();
    expect(document.querySelector<HTMLElement>('.hud__death-tip')!.hidden).toBe(
      false,
    );
    hud.dispose();
  });

  it('w misji pokazuje boczny panel na czas z tuningu', () => {
    const s = player();
    const hud = new Hud(s.bus, {
      playerId: 1,
      damageLog: s.log,
      deathScreen: false,
      respawnReport: true,
    });
    s.die();
    const panel = document.querySelector<HTMLElement>('.hud__death-report')!;
    expect(panel.hidden).toBe(false);
    expect(document.querySelector<HTMLElement>('.hud__death')!.hidden).toBe(
      true,
    );
    hud.step(tuning.damageLog.respawnPanelS + 0.1);
    expect(panel.hidden).toBe(true);
    hud.dispose();
  });
});

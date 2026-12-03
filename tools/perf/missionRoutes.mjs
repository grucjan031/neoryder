import { createServer } from 'vite';

export async function missionRoutes(filter) {
  const server = await createServer({
    configLoader: 'runner',
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
  });
  try {
    const { missionRoute } = await server.ssrLoadModule(
      '/src/balance/speedrunModel.ts',
    );
    const { missionCatalog } = await server.ssrLoadModule(
      '/src/world/missionCatalog.ts',
    );
    const { levelForMission } = await server.ssrLoadModule(
      '/src/world/levels.ts',
    );
    const { tuning } = await server.ssrLoadModule('/src/core/tuning.ts');
    const ids =
      filter === undefined
        ? [...missionCatalog.keys()].sort()
        : [...new Set(filter.split(',').map((id) => id.trim()))];
    return ids.map((name) => {
      const mission = missionCatalog.get(name);
      if (!mission) throw Error('Nieznana misja: ' + name);
      try {
        const level = levelForMission(mission);
        const { stops } = missionRoute(level, level.objectiveOrder, (a, b) =>
          Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z),
        );
        const route = stops.map(({ id, point }, index) => {
          const objective = mission.objectives.find((o) => o.id === id);
          const stop = { id, point, label: objective?.label ?? id };
          if (
            objective?.kind !== 'exit' &&
            !(
              (mission.kind === 'side' || level.chorusCore) &&
              id === level.objectiveOrder.at(-1)
            )
          )
            return stop;
          // Postój w strefie końcowej otworzyłby podsumowanie przed czwartym widokiem.
          const previous =
            stops
              .slice(0, index)
              .reverse()
              .find((s) => s.point.x !== point.x || s.point.z !== point.z)
              ?.point ?? level.playerSpawn;
          const dx = previous.x - point.x,
            dz = previous.z - point.z;
          const length = Math.hypot(dx, dz);
          const radius =
            (objective?.radiusM ?? tuning.mission.zoneRadiusM) +
            tuning.player.capsuleRadius;
          return {
            ...stop,
            cameraPoint: {
              x: point.x + (length ? dx / length : 1) * radius,
              y: point.y,
              z: point.z + (length ? dz / length : 0) * radius,
            },
          };
        });
        return {
          scenario: 'missions',
          name,
          route,
          requires: mission.requires,
          contract: mission.contract,
        };
      } catch (error) {
        return { scenario: 'missions', name, error: error.message };
      }
    });
  } finally {
    await server.close();
  }
}

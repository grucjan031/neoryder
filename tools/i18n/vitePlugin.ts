import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { normalizePath, type Plugin } from 'vite';

export function i18nPlugin(): Plugin {
  let dataRoot: string;
  const prefix = '\0neoryder-i18n:';
  return {
    name: 'neoryder-localize',
    enforce: 'pre',
    configResolved(config) {
      dataRoot = normalizePath(path.resolve(config.root, 'src/data')) + '/';
    },
    async resolveId(source, importer, options) {
      if (source.startsWith(prefix)) return source;
      if (!source.endsWith('.json')) return;
      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true,
      });
      if (!resolved) return;
      const id = normalizePath(resolved.id);
      if (id.startsWith(dataRoot) && !id.startsWith(dataRoot + 'i18n/'))
        return prefix + id.slice(dataRoot.length) + '.js';
    },
    // Moduł danych jest wirtualny, więc zmianę pliku JSON trzeba z nim skojarzyć samemu.
    handleHotUpdate({ file, server, modules }) {
      const changed = normalizePath(file);
      if (!changed.startsWith(dataRoot) || !changed.endsWith('.json')) return;
      const relative = changed
        .slice(dataRoot.length)
        .replace(/^i18n\/en\//, '');
      const data = server.moduleGraph.getModuleById(prefix + relative + '.js');
      return data && !modules.includes(data) ? [...modules, data] : modules;
    },
    load(id) {
      if (!id.startsWith(prefix)) return;
      const relative = id.slice(prefix.length, -3);
      const file = dataRoot + relative;
      const translation = dataRoot + 'i18n/en/' + relative;
      this.addWatchFile(file);
      const available = existsSync(translation);
      if (available) this.addWatchFile(translation);
      const english = available
        ? readFileSync(translation, 'utf8')
        : 'undefined';
      return `import {localize} from '/src/core/i18n.ts';\nexport default localize(${readFileSync(file, 'utf8')}, () => (${english}), ${JSON.stringify(relative)});`;
    },
  };
}

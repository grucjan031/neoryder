import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';
import { expect, test } from 'vitest';
import exceptions from './data/localizationExceptions.json';
test('interfejs i sceny korzystają z tekstów w danych', () => {
  const ui = readdirSync('src/ui', { recursive: true, encoding: 'utf8' })
    .map((n) => 'src/ui/' + n.replaceAll('\\', '/'))
    .filter((n) => n.endsWith('.ts'));
  const scenes = [
    'hub',
    'mission',
    'run',
    'arena',
    'roomScene',
    'range',
    'tutorial',
  ].map((n) => 'src/scenes/' + n + '.ts');
  const found: string[] = [];
  for (const file of [...ui, ...scenes]) {
    if (exceptions.files.includes(file)) continue;
    const code = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(n: ts.Node) {
      if (
        ts.isMethodDeclaration(n) &&
        n.name.getText(code) === 'registerCommands'
      )
        return;
      if (
        ts.isCallExpression(n) &&
        /^console\.(error|warn|log|debug)$/.test(n.expression.getText(code))
      )
        return;
      if (ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) {
        const value = ts.isTemplateExpression(n)
          ? n.head.text + n.templateSpans.map((s) => s.literal.text).join('')
          : n.text;
        if (
          /[ąćęłńóśźż]/iu.test(value) &&
          !exceptions.literals.some((e) => e.file === file && e.value === value)
        )
          found.push(
            file +
              ':' +
              (code.getLineAndCharacterOfPosition(n.getStart(code)).line + 1) +
              ' ' +
              value,
          );
      }
      ts.forEachChild(n, visit);
    }
    visit(code);
  }
  expect(found).toEqual([]);
});

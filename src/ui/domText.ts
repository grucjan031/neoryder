/**
 * Wpis tekstu tylko przy zmianie. `textContent` zawsze tworzy nowy węzeł tekstu, więc powtarzanie
 * tej samej wartości co klatkę unieważnia style i układ HUD-u (3–5 ms na klatkę w M04 i M16).
 */
export function setText(node: Node, content: string): void {
  if (node.textContent !== content) node.textContent = content;
}

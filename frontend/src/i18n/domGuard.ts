/**
 * Website translators wrap text in new elements, which can leave React holding
 * references to nodes that have moved. Without a guard React then throws
 * "Failed to execute 'removeChild'" and blanks the page. These wrappers make
 * those two DOM calls tolerant, which is the standard fix for this conflict.
 */
export function installDomGuard() {
  if (typeof Node !== "function" || !Node.prototype) return;
  const proto = Node.prototype as Node & { __btbGuarded?: boolean };
  if (proto.__btbGuarded) return;
  proto.__btbGuarded = true;

  const originalRemove = Node.prototype.removeChild;
  Node.prototype.removeChild = function removeChild<T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return originalRemove.call(this, child) as T;
  };

  const originalInsert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function insertBefore<T extends Node>(this: Node, node: T, reference: Node | null): T {
    if (reference && reference.parentNode !== this) return node;
    return originalInsert.call(this, node, reference) as T;
  };
}

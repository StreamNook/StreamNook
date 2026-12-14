// framer-motion keeps the last element drawn with each `layoutId` after it closes, and through
// it that element's whole tree and data, so every closed tab bar or stream card stayed in memory.
// It needs that element only to hand its place to one that replaces it, so it is let go soon after.
import { NodeStack } from 'framer-motion';

const HANDOFF_MS = 1000;

let installed = false;

export function releaseClosedLayouts(): void {
  if (installed) return;
  installed = true;
  const remove = NodeStack.prototype.remove;
  NodeStack.prototype.remove = function (this: NodeStack, node) {
    remove.call(this, node);
    if (this.members.length > 0) return;
    setTimeout(() => {
      if (this.members.length > 0) return;
      this.lead = undefined;
      this.prevLead = undefined;
    }, HANDOFF_MS);
  };
}

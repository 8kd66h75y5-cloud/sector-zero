// Factories clone a preloaded asset or build a procedural one. Each instance owns
// its animation state and releases only its own resources, never a shared asset.
export function createVisuals(defaults, overrides = {}, appearance = {}) {
  const instances = new WeakMap();
  function create(type, definition, look) {
    const factory = overrides[type]?.[definition.id] ?? defaults[type];
    const instance = factory({ definition, appearance: appearance[type]?.[definition.id], look });
    instances.set(instance.root, instance);
    return instance.root;
  }
  function animate(root, pose) {
    instances.get(root)?.animate?.(pose);
  }
  function release(root) {
    const instance = instances.get(root);
    instances.delete(root);
    instance?.dispose?.();
  }
  return { create, animate, release };
}

// Libera le risorse GPU della scena alla chiusura dell'esperienza. Owner: web-engineering.
// Geometrie, materiali e texture condivisi a livello di modulo sopravvivono allo smontaggio:
// il renderer vi lascia dei listener "dispose" che lo trattengono in memoria (con canvas e DOM).
// dispose() li rimuove; gli oggetti restano riutilizzabili e vengono ricaricati alla riapertura.
import type { Material, Object3D, Texture } from "three";

type Disposable = { dispose: () => void };

export function releaseSceneResources(scene: Object3D & { background?: unknown; environment?: unknown }): void {
  const found = new Set<Disposable>();
  const addTexture = (value: unknown) => {
    if ((value as Texture | null)?.isTexture) found.add(value as Texture);
  };

  addTexture(scene.background);
  addTexture(scene.environment);
  scene.traverse(object => {
    const o = object as Object3D & {
      geometry?: Disposable;
      material?: Material | Material[];
      skeleton?: Disposable;
      shadow?: Disposable;
      isInstancedMesh?: boolean;
      dispose?: () => void;
    };
    if (o.geometry) found.add(o.geometry);
    if (o.skeleton) found.add(o.skeleton);
    if (o.shadow) found.add(o.shadow);
    if (o.isInstancedMesh) found.add(o as unknown as Disposable);
    for (const material of o.material ? [o.material].flat() : []) {
      found.add(material);
      Object.values(material).forEach(addTexture);
      const uniforms = (material as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
      if (uniforms) Object.values(uniforms).forEach(u => addTexture(u?.value));
    }
  });
  found.forEach(resource => resource.dispose());
}

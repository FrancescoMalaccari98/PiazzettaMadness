// TEMPORANEO: camera e contatori per screenshot dello scenario (?envcam=0..3). Da rimuovere.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

export function DebugCam() {
  const n = useRef(0);
  useFrame(({ camera, gl, size }) => {
    const v = new URLSearchParams(location.search).get("envcam");
    if (v === null) return;
    const [x, z] = [[1, 0], [0, 1], [-1, 0], [0, -1]][Number(v) % 4];
    camera.position.set(0, 1.72, 0);
    const fov = size.height > size.width ? 78 : 60;
    if ((camera as any).fov !== fov) { (camera as any).fov = fov; (camera as any).updateProjectionMatrix(); }
    camera.lookAt(x * 10, 2.1, z * 10);
    if (++n.current === 20) console.log("ENVINFO calls", gl.info.render.calls, "tri", gl.info.render.triangles, "geo", gl.info.memory.geometries, "tex", gl.info.memory.textures);
  });
  return null;
}

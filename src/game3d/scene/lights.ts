// Lights that one sees from far away: windows, lanterns, the ring by night. Each is a soft spot that never gets smaller than a few pixels.
import * as THREE from 'three';

export class Lights {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private pos: Float32Array;
  private tint: Float32Array;
  private c = new THREE.Color();
  /** "least" is how many pixels wide a light is, however far away it may be */
  constructor(private many: number, least = 5) {
    // Place and size, and then colour and how hard the middle of it is.
    this.pos = new Float32Array(many * 4);
    this.tint = new Float32Array(many * 3);
    const g = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(2, 2);
    g.index = plane.index;
    g.attributes.position = plane.attributes.position;
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(this.pos, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('tint', new THREE.InstancedBufferAttribute(this.tint, 3).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = many;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { pixel: { value: 0.001 }, least: { value: least } },
      vertexShader: `
        attribute vec4 spot; attribute vec3 tint; uniform float pixel; uniform float least; varying vec3 vTint; varying float vCore; varying vec2 vQ;
        void main(){
          vec4 p = modelViewMatrix * vec4(spot.xyz, 1.0);
          float far = max(0.1, -p.z);
          float wide = max(spot.w, 0.0001) / (far * pixel);
          // A spot that fills the screen would only be fog, and a tiny one is fainter.
          vTint = tint * smoothstep(2.0, 20.0, far) * (wide < least ? 0.5 + 0.5 * wide / least : 1.0);
          vCore = clamp(wide / least, 1.0, 9.0);
          vQ = position.xy;
          p.xy += position.xy * 0.5 * max(wide, least) * far * pixel;
          // A little nearer, so that it does not sink into the lamp it belongs to.
          float near = min(1.2, far * 0.1) / far;
          p.xyz *= 1.0 - near;
          gl_Position = spot.w > 0.0 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vTint; varying float vCore; varying vec2 vQ;
        void main(){
          float r = dot(vQ, vQ);
          if (r > 1.0) discard;
          gl_FragColor = vec4(vTint * ((1.0 - r) * (1.0 - r) * 0.32 + exp(-r * 9.0 * vCore) * 1.1), 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }
  /** Puts one light somewhere. "size" is how many metres wide its glow is, and no brightness puts it out. */
  set(i: number, x: number, y: number, z: number, color: string, bright = 1, size = 4) {
    if (i >= this.many) return;
    const [p, t] = [i * 4, i * 3];
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z; this.pos[p + 3] = bright > 0 ? size : 0;
    this.c.set(color);
    this.tint[t] = this.c.r * bright; this.tint[t + 1] = this.c.g * bright; this.tint[t + 2] = this.c.b * bright;
  }
  /** Call this after the lights have moved. */
  show(stage: { renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera }) {
    this.mesh.material.uniforms.pixel.value = (2 * Math.tan((stage.camera.fov * Math.PI) / 360)) / stage.renderer.domElement.height;
    const a = this.mesh.geometry.attributes;
    a.spot.needsUpdate = a.tint.needsUpdate = true;
  }
  remove() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

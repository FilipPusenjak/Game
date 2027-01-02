// The pale ship that flies beside one: one's own best flight.
import * as THREE from 'three';
import { makeShip } from './models';

export class Ghost {
  ship = makeShip();
  private glass: THREE.ShaderMaterial;
  constructor(color = '#cfe6f2') {
    this.glass = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: { color: { value: new THREE.Color(color) }, show: { value: 1 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 color; uniform float show; void main(){ float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(color, (0.1 + 0.75 * e * e) * show); }',
    });
    this.ship.traverse(o => {
      if (o instanceof THREE.Mesh) { o.material = this.glass; o.castShadow = o.receiveShadow = false; }
      if (o instanceof THREE.Light) o.visible = false;
    });
  }
  /** "near" is how far the real ship is away, and "eye" how far the camera is: a ghost must never stand in one's way. */
  set(at: { x: number; y: number; z: number; leanX: number; leanZ: number; burn: number }, turn: number, legs: number, time: number, near: number, eye: number) {
    this.ship.quaternion.setFromEuler(new THREE.Euler(at.leanZ, 0, -at.leanX)).multiply(new THREE.Quaternion().setFromAxisAngle(UP, turn));
    this.ship.position.set(at.x, at.y, at.z);
    (this.ship.userData.set as (a: number, b: number, c: number) => void)(at.burn, legs, time);
    this.ship.traverse(o => { if (o instanceof THREE.Light) o.visible = false; });
    this.glass.uniforms.show.value = Math.min(1, Math.max(0.12, (near - 2) / 9)) * Math.min(1, Math.max(0.1, (eye - 22) / 24));
  }
  remove() { this.ship.removeFromParent(); this.glass.dispose(); }
}
const UP = new THREE.Vector3(0, 1, 0);

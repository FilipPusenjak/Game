// The numbers of the little night, and the piece of shader that reads them. scene/air.ts gives both to every material.
/** Three times four numbers.  0: middle x and z, radius, how much there is of it   1: how it leans, height of the ground there, how deep the eye is inside
 *  2: the colour of its air, time */
export const SHADE = new Float32Array(12);

export const SHADE_WORDS = `
  uniform vec4 uShade[3];
  /** 0 in the light of day, 1 in the middle of the little night. */
  float nightAt(vec3 at) {
    if (uShade[0].w < 0.001) return 0.0;
    vec2 q = at.xz - uShade[0].xy - uShade[1].xy * (at.y - uShade[1].z);
    return uShade[0].w * (1.0 - smoothstep(uShade[0].z - 9.0, uShade[0].z + 1.0, length(q)));
  }
  /** Where a line of sight goes into the dark column, and where it comes out again, in metres from the eye. */
  vec2 nightWay(vec3 d) {
    vec2 o = cameraPosition.xz - uShade[0].xy - uShade[1].xy * (cameraPosition.y - uShade[1].z);
    vec2 v = d.xz - uShade[1].xy * d.y;
    float a = max(dot(v, v), 0.0001); float b = dot(o, v);
    float h = b * b - a * (dot(o, o) - uShade[0].z * uShade[0].z);
    if (h <= 0.0) return vec2(0.0);
    h = sqrt(h);
    return max(vec2(-b - h, -b + h) / a, 0.0);
  }
  /** So much light does this much of its dark air take away. It begins softly, or the column would look like a glass. */
  float nightThick(float far) { float k = far / 60.0; return 1.0 - exp(-k * k * k * k); }
  /** How much daylight is left in the sky on this side. Inside it is dark above, and bright where one looks out. */
  float skyLeft(vec3 d) {
    if (uShade[0].w < 0.001) return 1.0;
    vec2 t = nightWay(d); float up = max(d.y, 0.0);
    float outside = 1.0 - 0.95 * nightThick(t.y - t.x) * exp(-t.x * up * 0.008);
    float inside = exp(-pow(t.y * up / 15.0, 1.3));
    return mix(1.0, mix(outside, inside, uShade[1].w), uShade[0].w);
  }`;

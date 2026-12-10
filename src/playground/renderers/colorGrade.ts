import { defaultFilterVert, Filter } from 'pixi.js';

// The Pixi sprite layer and View3D's encoded output both carry premultiplied sRGB.
export const colorGrade = `
vec4 gradeWorld(vec4 pixel, vec2 uv) {
  vec3 rgb = pixel.rgb / max(pixel.a, 0.001);
  float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  float peak = max(max(rgb.r, rgb.g), rgb.b);
  float chroma = peak - min(min(rgb.r, rgb.g), rgb.b);

  // Expand muted pigments first. Leave room for saturated clothes and lamp cores.
  float vibrance = (1.0 - smoothstep(0.10, 0.82, chroma)) * 0.32;
  rgb += (rgb - luma) * vibrance * (1.0 - smoothstep(0.81, 1.0, peak));
  rgb += rgb * (1.0 - rgb) * (luma - 0.38) * 0.56;

  float shade = 1.0 - smoothstep(0.20, 0.62, luma);
  rgb += vec3(0.016, 0.021, 0.059) * shade;
  vec2 edge = uv * 2.0 - 1.0;
  rgb *= 1.0 - 0.105 * smoothstep(0.23, 1.8, dot(edge, edge));
  return vec4(clamp(rgb, 0.0, 1.0) * pixel.a, pixel.a);
}
`;

export function overheadGrade() {
  return Filter.from({
    resolution: 'inherit', antialias: 'inherit',
    gl: {
      vertex: defaultFilterVert,
      fragment: `
        precision highp float;
        in vec2 vTextureCoord;
        uniform sampler2D uTexture;
        uniform vec4 uInputSize;
        uniform vec4 uOutputFrame;
        out vec4 finalColor;
        ${colorGrade}
        void main() {
          vec2 uv = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
          finalColor = gradeWorld(texture(uTexture, vTextureCoord), uv);
        }
      `,
    },
  });
}

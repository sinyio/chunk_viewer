export default `
#define SHADER_NAME voxel-layer-fragment-shader

#ifdef GL_ES
precision highp float;
#endif

uniform sampler2D atlasTexture;

varying float isVisible;
varying vec4 vColorScale;
varying vec2 vTextureCoords;

void main(void) {
  if (isVisible == 0.) {
    discard;
  }

  vec4 color = texture2D(atlasTexture, vTextureCoords);

  if (color.a == 0.) {
    discard;
  }
  geometry.uv = vTextureCoords;

  gl_FragColor = color * vColorScale;
  DECKGL_FILTER_COLOR(gl_FragColor, geometry);
}
`

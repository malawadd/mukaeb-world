import { updateView3DTransforms, type View3D } from '@pixi/3d';
import { getGlobalGlData } from '@pixi/3d/webgl';
import { WebGLRenderer, type Renderer, type GlProgram } from 'pixi.js';

function submit(gl: WebGL2RenderingContext, source: GlProgram) {
  if (!source.vertex || !source.fragment) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, code] of [[gl.VERTEX_SHADER, source.vertex], [gl.FRAGMENT_SHADER, source.fragment]] as const) {
    const part = gl.createShader(type);
    if (!part) { gl.deleteProgram(program); return; }
    gl.shaderSource(part, code);
    gl.compileShader(part);
    gl.attachShader(program, part);
    gl.deleteShader(part);
  }
  gl.linkProgram(program);
  return program;
}

// Make the driver compile all the plaza materials in parallel. Pixi normally asks
// for a link result synchronously at each material's first visible draw.
export async function warmPlazaShaders(renderer: Renderer, view: View3D, signal: AbortSignal) {
  if (typeof WebGL2RenderingContext === 'undefined'
    || !(renderer instanceof WebGLRenderer) || !(renderer.gl instanceof WebGL2RenderingContext)) return;
  const gl = renderer.gl;
  const extension = gl.getExtension('KHR_parallel_shader_compile');
  if (!extension || typeof view._ensureInitialized !== 'function' || typeof view._syncShadowSampling !== 'function'
    || !view._meshBatches || typeof renderer.material3d?.ensureMaterial !== 'function') return;
  const jobs: WebGLProgram[] = [];
  try {
    // Use the same graph and shadow settings as the first normal WebGL frame.
    view._ensureInitialized(renderer, getGlobalGlData(view, renderer), renderer.resolution);
    updateView3DTransforms(view);
    view._syncShadowSampling();
    const variants = new Set<GlProgram>();
    for (const batch of view._meshBatches) {
      for (const mesh of batch.items) {
        if (mesh?.geometry && mesh.material) variants.add(renderer.material3d.ensureMaterial(mesh, batch, view).glProgram);
      }
    }
    for (const program of variants) {
      const job = submit(gl, program);
      if (job) jobs.push(job);
    }
    gl.flush();
    const start = performance.now();
    while (!signal.aborted && performance.now() - start < 8000 &&
      jobs.some(job => !gl.getProgramParameter(job, extension.COMPLETION_STATUS_KHR))) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  } finally {
    for (const job of jobs) gl.deleteProgram(job);
  }
}

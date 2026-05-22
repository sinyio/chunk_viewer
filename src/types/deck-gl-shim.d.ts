declare module '@deck.gl/react' {
  import type { ComponentType } from 'react'
  const DeckGL: ComponentType<Record<string, unknown>>
  export default DeckGL
}

declare module 'deck.gl' {
  import type { Layer as DeckLayer } from '@deck.gl/core'
  export * from '@deck.gl/core'
  export const DeckGL: React.ComponentType<Record<string, unknown>>
  export default DeckGL
  export { DeckLayer as Layer }
}

declare module '@deck.gl/core' {
  export {
    AmbientLight,
    DirectionalLight,
    LightingEffect,
    OrbitView,
    Layer,
    gouraudLighting,
    picking,
    project32,
  }
  export type OrbitViewState = Record<string, unknown>
  export type PickingInfo = { object?: unknown }
  export class Layer<Props = Record<string, unknown>> {
    constructor(props: Props)
    props: Props
    state: Record<string, unknown>
    context: { gl: WebGLRenderingContext }
    getAttributeManager(): {
      addInstanced(attrs: Record<string, unknown>): void
    }
    getShaders(): Record<string, unknown>
    setState(state: Record<string, unknown>): void
    encodePickingColor(index: number, target?: Uint8Array): Uint8Array
  }
  export const gouraudLighting: unknown
  export const picking: unknown
  export const project32: unknown
  export class LightingEffect {
    constructor(lights: Record<string, unknown>)
  }
  export class AmbientLight {
    constructor(opts: Record<string, unknown>)
  }
  export class DirectionalLight {
    constructor(opts: Record<string, unknown>)
  }
  export class OrbitView {}
  export type OrbitViewState = Record<string, unknown>
  export type PickingInfo = { object?: unknown }
  export type Layer = InstanceType<typeof Layer>
}

declare module '@luma.gl/core' {
  export class Model {
    constructor(gl: WebGLRenderingContext, opts: Record<string, unknown>)
    setUniforms(u: Record<string, unknown>): { draw(): void }
  }
  export class CubeGeometry {}
  export class Texture2D {
    width: number
    height: number
    constructor(gl: WebGLRenderingContext, opts: Record<string, unknown>)
  }
}

declare module '@luma.gl/constants' {
  const GL: Record<string, number>
  export default GL
}

declare module '@loaders.gl/images' {
  export function loadImage(url: string): Promise<unknown>
}

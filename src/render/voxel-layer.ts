import { Layer, gouraudLighting, picking, project32 } from '@deck.gl/core'
import { Model, CubeGeometry, Texture2D } from '@luma.gl/core'
import GL from '@luma.gl/constants'
import { loadImage } from '@loaders.gl/images'
import type { VoxelBlock } from '@/types/region'

import blocksAtlasUrl from '@/assets/data/blocks.png'
import texturesAtlasUrl from '@/assets/data/textures.png'
import foliageAtlasUrl from '@/assets/data/foliage.png'

import vs from './shaders/vertex'
import fs from './shaders/fragment'

function createTexture(gl: WebGLRenderingContext, url: string) {
  return loadImage(url).then(
    (data) =>
      new Texture2D(gl, {
        data,
        parameters: {
          [GL.TEXTURE_WRAP_S]: GL.CLAMP_TO_EDGE,
          [GL.TEXTURE_WRAP_T]: GL.CLAMP_TO_EDGE,
          [GL.TEXTURE_MIN_FILTER]: GL.NEAREST,
          [GL.TEXTURE_MAG_FILTER]: GL.NEAREST,
        },
        mipmaps: false,
      }),
  )
}

const layerDefaults = {
  data: [],
  sliceY: 256,
  getPosition: { type: 'accessor', value: (d: VoxelBlock) => d.position },
  getBlockId: { type: 'accessor', value: (d: VoxelBlock) => d.blockId },
  getBlockData: { type: 'accessor', value: (d: VoxelBlock) => d.blockData },
  getTemperature: { type: 'accessor', value: (d: VoxelBlock) => d.blockId },
  getHumidity: { type: 'accessor', value: (d: VoxelBlock) => d.blockId },
  getLighting: { type: 'accessor', value: (d: VoxelBlock) => d.lighting },
  getIsBlockOpaque: {
    type: 'accessor',
    value: (_x: number, _y: number, _z: number) => false,
  },
  material: {},
}

type VoxelLayerProps = {
  id: string
  sliceY?: number
  data: VoxelBlock[]
  pickable?: boolean
  autoHighlight?: boolean
  highlightColor?: [number, number, number, number]
  onHover?: (info: { object?: unknown }) => void
  getPosition?: (d: VoxelBlock) => [number, number, number]
  getBlockId?: (d: VoxelBlock) => number
  getBlockData?: (d: VoxelBlock) => number
  getTemperature?: (d: VoxelBlock) => number
  getHumidity?: (d: VoxelBlock) => number
  getLighting?: (d: VoxelBlock) => number
  getIsBlockOpaque?: (x: number, y: number, z: number) => number
}

type LayerState = {
  model: Model
  texturesReady?: boolean
}

export default class VoxelBlockLayer extends Layer<VoxelLayerProps> {
  static layerName = 'VoxelBlockLayer'
  static defaultProps = layerDefaults
  declare state: LayerState

  initializeState() {
    const { gl } = this.context

    this.getAttributeManager().addInstanced({
      instancePositions: {
        size: 3,
        type: GL.DOUBLE,
        accessor: 'getPosition',
      },
      instanceBlockIds: { size: 1, accessor: 'getBlockId' },
      instanceBlockData: {
        size: 4,
        type: gl.UNSIGNED_BYTE,
        accessor: [
          'getBlockData',
          'getTemperature',
          'getHumidity',
          'getLighting',
        ],
        update: this.fillInstanceMeta,
      },
      instanceVisibilities: {
        size: 1,
        type: gl.UNSIGNED_BYTE,
        accessor: ['getPosition', 'getIsBlockOpaque'],
        update: this.fillFaceVisibility,
      },
      instancePickingColors: {
        size: 3,
        type: gl.UNSIGNED_BYTE,
        accessor: (object: VoxelBlock, info: { index: number; target?: Uint8Array }) =>
          this.encodePickingColor(object.index ?? info.index, info.target),
      },
    })

    this.setState({ model: this.getModel(gl) })
    void this.loadAtlases()
  }

  getShaders() {
    return { vs, fs, modules: [project32, picking, gouraudLighting] }
  }

  getModel(gl: WebGLRenderingContext) {
    return new Model(gl, {
      ...this.getShaders(),
      id: this.props.id,
      geometry: new CubeGeometry(),
      isInstanced: true,
    })
  }

  draw({ uniforms }: { uniforms: Record<string, unknown> }) {
    if (this.state.texturesReady) {
      const { sliceY } = this.props
      this.state.model
        .setUniforms({ ...uniforms, sliceY })
        .draw()
    }
  }

  loadAtlases = async () => {
    const { gl } = this.context
    const { model } = this.state

    try {
      const [blockDefsTexture, atlasTexture, biomeTexture] = await Promise.all([
        createTexture(gl, blocksAtlasUrl),
        createTexture(gl, texturesAtlasUrl),
        createTexture(gl, foliageAtlasUrl),
      ])

      model.setUniforms({
        blockDefsTexture,
        blockDefsTextureDim: [blockDefsTexture.width, blockDefsTexture.height],
        atlasTexture,
        atlasTextureDim: [atlasTexture.width, atlasTexture.height],
        biomeTexture,
      })

      this.setState({ texturesReady: true })
    } catch (err) {
      console.error('Не удалось загрузить атласы текстур:', err)
    }
  }

  fillInstanceMeta = (attribute: { value: Uint8Array }) => {
    const { data, getBlockData, getTemperature, getHumidity, getLighting } =
      this.props
    const { value } = attribute
    let i = 0
    for (const row of data) {
      value[i++] = getBlockData!(row)
      value[i++] = (getTemperature!(row) / 2) * 255
      value[i++] = getHumidity!(row) * 255
      value[i++] = getLighting!(row)
    }
  }

  fillFaceVisibility = (attribute: { value: Uint8Array }) => {
    const { data, getPosition, getIsBlockOpaque } = this.props
    const { value } = attribute
    let i = 0
    for (const row of data) {
      const [x, y, z] = getPosition!(row)
      if (getIsBlockOpaque!(x, y, z)) {
        const neighbors = [
          getIsBlockOpaque!(x, y - 1, z),
          getIsBlockOpaque!(x, y + 1, z),
          getIsBlockOpaque!(x, y, z - 1),
          getIsBlockOpaque!(x + 1, y, z),
          getIsBlockOpaque!(x, y, z + 1),
          getIsBlockOpaque!(x - 1, y, z),
        ]
        value[i++] = neighbors.reduce((acc, n) => (acc << 1) + Number(!n), 0)
      } else {
        value[i++] = 0b111111
      }
    }
  }
}

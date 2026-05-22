export type ChunkCoord = [number, number]

export interface BlockMeta {
  name: string
  opaque: boolean | number
  model?: string
}

export interface BiomeMeta {
  name: string
  temp: number
  humidity: number
}

export interface VoxelBlock {
  position: [number, number, number]
  block: BlockMeta
  biome: BiomeMeta
  blockId: number
  blockData: number
  lighting: number
  parent?: VoxelBlock
  index?: number
}

export interface RegionMeta {
  availableChunks: ChunkCoord[]
  heightMap: Uint8ClampedArray
  error?: unknown
}

export interface SelectionBounds {
  minX: number
  minY: number
  minZ: number
  maxX: number
  maxY: number
  maxZ: number
}

export interface ChunkSelection {
  chunks: ChunkCoord[]
  data: VoxelBlock[]
  blockCount: number
  bounds: SelectionBounds | null
}

export interface HoveredVoxel extends VoxelBlock {
  position: [number, number, number]
}

import parseRegion from 'minecraft-region'
import blockCatalog from '@/constants/blocks.json'
import biomeCatalog from '@/constants/biomes.json'
import type {
  BiomeMeta,
  BlockMeta,
  ChunkCoord,
  ChunkSelection,
  RegionMeta,
  VoxelBlock,
} from '@/types/region'

/** Формат региона: https://minecraft.wiki/w/Region_file_format */
const SECTION_VOXELS = 16 * 16 * 16

export const MCA_FILE_REGEX = /\.mca$/i

type BlockKey = `${number}:${number}`
type BlockLookup = Record<BlockKey, BlockMeta>
type BiomeLookup = Record<string, BiomeMeta> & { default: BiomeMeta }

const blocks = blockCatalog as unknown as BlockLookup
const biomes = biomeCatalog as BiomeLookup

let activeRegion: ReturnType<typeof parseRegion> | null = null
let currentSelection: ChunkSelection = emptySelection()
let layersByY: VoxelBlock[][] = Array.from({ length: 256 }, () => [])
let occupancyGrid: Record<number, Record<number, Uint16Array | null>> = {}

function emptySelection(): ChunkSelection {
  return { chunks: [], data: [], blockCount: 0, bounds: null }
}

function resetCaches(): void {
  currentSelection = emptySelection()
  layersByY = Array.from({ length: 256 }, () => [])
  occupancyGrid = {}
}

export function parseRegionFile(_filename: string, buffer: ArrayBuffer): RegionMeta {
  try {
    activeRegion = parseRegion(buffer)
  } catch (error) {
    activeRegion = null
    resetCaches()
    return { availableChunks: [], heightMap: new Uint8ClampedArray(0), error }
  }

  const availableChunks: ChunkCoord[] = []
  const heightMap = new Uint8ClampedArray(512 * 512)

  for (let cx = 0; cx < 32; cx++) {
    for (let cz = 0; cz < 32; cz++) {
      const chunk = activeRegion.getChunk(cx, cz)
      if (!chunk) continue

      availableChunks.push([cx, cz])
      const baseX = cx << 4
      const baseZ = cz << 4

      chunk.root.Level.HeightMap.forEach((height, index) => {
        const lx = index % 16
        const lz = index >> 4
        heightMap[(lz + baseZ) << 9 | (lx + baseX)] = height
      })
    }
  }

  resetCaches()
  return { availableChunks, heightMap }
}

export function locateChunkCoords(list: ChunkCoord[], x: number, z: number): number {
  return list.findIndex(([cx, cz]) => cx === x && cz === z)
}

export function buildChunkSelection(requested: ChunkCoord[]): ChunkSelection {
  if (!activeRegion) return currentSelection

  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  let dirty = false
  let rendered = 0

  const wipeAll =
    currentSelection.chunks.length > 0 &&
    currentSelection.chunks.every(
      ([cx, cz]) => locateChunkCoords(requested, cx, cz) < 0,
    )

  if (wipeAll) {
    resetCaches()
    dirty = true
  } else {
    for (const [cx, cz] of currentSelection.chunks) {
      if (locateChunkCoords(requested, cx, cz) < 0) {
        unloadChunk(cx, cz)
        dirty = true
      }
    }
  }

  for (const [cx, cz] of requested) {
    if (locateChunkCoords(currentSelection.chunks, cx, cz) < 0) {
      loadChunk(cx, cz)
      dirty = true
    }
  }

  if (!dirty) return currentSelection

  const flat: VoxelBlock[] = layersByY.reduce<VoxelBlock[]>(
    (acc, layer) => acc.concat(layer),
    [],
  )

  flat.forEach((voxel, i) => {
    if (voxel.parent) {
      voxel.index = voxel.parent.index
    } else {
      voxel.index = i
      rendered++
      const [x, y, z] = voxel.position
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
      minZ = Math.min(minZ, z)
      maxZ = Math.max(maxZ, z)
    }
  })

  currentSelection = {
    chunks: requested,
    data: flat,
    blockCount: rendered,
    bounds: rendered
      ? { minX, minY, minZ, maxX, maxY, maxZ }
      : null,
  }

  return currentSelection
}

function unloadChunk(chunkX: number, chunkZ: number): void {
  const chunk = activeRegion?.getChunk(chunkX, chunkZ)
  if (!chunk) return

  const { xPos, zPos } = chunk.root.Level
  const ox = xPos * 16
  const oz = zPos * 16

  for (let y = 0; y < layersByY.length; y++) {
    layersByY[y] = layersByY[y].filter((v) => {
      const [x, , z] = v.position
      return x < ox || x >= ox + 16 || z < oz || z >= oz + 16
    })
  }

  if (occupancyGrid[xPos]) occupancyGrid[xPos][zPos] = null
}

function loadChunk(chunkX: number, chunkZ: number): void {
  const chunk = activeRegion?.getChunk(chunkX, chunkZ)
  if (!chunk) return

  const { xPos, zPos, Sections, Biomes } = chunk.root.Level
  const biomeData = Biomes ?? new Uint8Array(256).fill(4)
  const ox = xPos * 16
  const oz = zPos * 16

  const columnMask = new Uint16Array(4096)
  if (!occupancyGrid[xPos]) occupancyGrid[xPos] = {}
  occupancyGrid[xPos][zPos] = columnMask

  for (const section of Sections) {
    const yBase = section.Y * 16

    for (let i = 0; i < SECTION_VOXELS; i++) {
      let blockId = section.Blocks[i]
      if (section.Add) blockId += readNibble(section.Add, i) << 8

      const blockData = readNibble(section.Data, i)
      const lighting = Math.min(
        readNibble(section.BlockLight, i) + readNibble(section.SkyLight, i),
        0xf,
      )

      if (blockId === 0) continue

      const meta = resolveBlockMeta(blockId, blockData)
      if (!meta) continue

      const lx = i & 0xf
      const ly = (i >> 8) + yBase
      const lz = (i >> 4) & 0xf
      const biome = biomes[String(biomeData[i % 256])] ?? biomes.default

      columnMask[(ly << 4) + lz] |= Number(meta.opaque) << lx

      const voxel: VoxelBlock = {
        position: [lx + ox, ly, lz + oz],
        block: meta,
        biome,
        blockId,
        blockData,
        lighting,
      }

      layersByY[ly].push(voxel)

      if (meta.model === 'stairs') {
        layersByY[ly].push({
          ...voxel,
          parent: voxel,
          blockData: blockData + 8,
        })
      }
    }
  }
}

function readNibble(bytes: Uint8Array, index: number): number {
  const cell = bytes[index >> 1]
  return index % 2 === 0 ? cell & 0xf : cell >> 4
}

export function resolveBlockMeta(id: number, data: number): BlockMeta | undefined {
  return blocks[`${id}:${data}`] ?? blocks[`${id}:0`]
}

export function isSolidAt(x: number, y: number, z: number): number {
  const regionX = x >> 4
  const regionZ = z >> 4
  const mask = occupancyGrid[regionX]?.[regionZ]
  if (!mask) return 0
  return mask[y * 16 + (z - (regionZ << 4))] & (1 << (x - (regionX << 4)))
}

export function blockClimate(block: VoxelBlock): number {
  return block.biome.temp - Math.max(0, 0.00166667 * (block.position[1] - 64))
}

export function blockMoisture(block: VoxelBlock): number {
  return block.biome.humidity
}

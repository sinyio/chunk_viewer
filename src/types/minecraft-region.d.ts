declare module 'minecraft-region' {
  interface ChunkLevel {
    HeightMap: number[]
    xPos: number
    zPos: number
    Sections: Array<{
      Y: number
      Blocks: Uint8Array
      Data: Uint8Array
      Add?: Uint8Array
      BlockLight: Uint8Array
      SkyLight: Uint8Array
    }>
    Biomes?: Uint8Array
  }

  interface ChunkRoot {
    root: { Level: ChunkLevel }
  }

  interface RegionFile {
    getChunk(x: number, z: number): ChunkRoot | null
  }

  export default function parseRegion(data: ArrayBuffer): RegionFile
}

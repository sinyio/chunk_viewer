import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AmbientLight,
  DirectionalLight,
  LightingEffect,
  OrbitView,
} from '@deck.gl/core'
import DeckGL from '@deck.gl/react'
import type { Layer, OrbitViewState, PickingInfo } from '@deck.gl/core'
import { InfoDialog } from '@/components/InfoDialog'
import { RegionMap } from '@/components/RegionMap'
import { StatsPanel } from '@/components/StatsPanel'
import VoxelBlockLayer from '@/render/voxel-layer'
import {
  blockClimate,
  blockMoisture,
  buildChunkSelection,
  isSolidAt,
  MCA_FILE_REGEX,
  parseRegionFile,
} from '@/utils/region-loader'
import type { ChunkCoord, ChunkSelection, HoveredVoxel, RegionMeta } from '@/types/region'

import sampleRegionUrl from '@/assets/samples/r.5.13.mca?url'

const DEMO_REGION = 'r.5.15.mca'

const INITIAL_VIEW: OrbitViewState = {
  target: [0, 0, 0],
  zoom: 0,
  orbitAxis: 'Y',
  rotationX: 30,
  rotationOrbit: 30,
  minZoom: -3,
  maxZoom: 10,
}

const SCENE_LIGHTING = new LightingEffect({
  ambient: new AmbientLight({ color: [255, 255, 255], intensity: 0.6 }),
  key: new DirectionalLight({
    color: [255, 255, 255],
    intensity: 1,
    direction: [-3, -6, -1],
  }),
  fill: new DirectionalLight({
    color: [255, 255, 255],
    intensity: 0.5,
    direction: [3, -1, 0],
  }),
})

function fitCameraToBounds(bounds: NonNullable<ChunkSelection['bounds']>): OrbitViewState {
  const spanX = bounds.maxX - bounds.minX
  const spanY = bounds.maxY - bounds.minY
  const spanZ = bounds.maxZ - bounds.minZ
  const scale =
    Math.min(window.innerWidth, window.innerHeight) /
    Math.max(spanX, spanY, spanZ)

  return {
    ...INITIAL_VIEW,
    target: [
      (bounds.minX + bounds.maxX) / 2,
      (bounds.minY + bounds.maxY) / 2,
      (bounds.minZ + bounds.maxZ) / 2,
    ],
    zoom: Math.log2(scale),
  }
}

export default function App() {
  const [viewState, setViewState] = useState<OrbitViewState>(INITIAL_VIEW)
  const [heightSlice, setHeightSlice] = useState(0.01)
  const [region, setRegion] = useState<RegionMeta | null>(null)
  const [selection, setSelection] = useState<ChunkSelection>({
    chunks: [],
    data: [],
    blockCount: 0,
    bounds: null,
  })
  const [hovered, setHovered] = useState<HoveredVoxel | null>(null)

  const applyChunks = useCallback((chunks: ChunkCoord[]) => {
    const next = buildChunkSelection(chunks)
    setSelection(next)
    if (next.bounds) {
      setViewState(fitCameraToBounds(next.bounds))
    }
  }, [])

  const ingestRegion = useCallback(
    (name: string, buffer: ArrayBuffer) => {
      const parsed = parseRegionFile(name, buffer)
      if (parsed.error) {
        alert(`Не удалось прочитать файл: ${String(parsed.error)}`)
        setRegion(null)
        setSelection({ chunks: [], data: [], blockCount: 0, bounds: null })
        return
      }

      setRegion(parsed)
      const idx = Math.floor(Math.random() * parsed.availableChunks.length)
      applyChunks(parsed.availableChunks.slice(idx, idx + 1))
    },
    [applyChunks],
  )

  useEffect(() => {
    fetch(sampleRegionUrl)
      .then((r) => r.arrayBuffer())
      .then((buf) => ingestRegion(DEMO_REGION, buf))
  }, [ingestRegion])

  const onFileDrop = useCallback(
    (evt: React.DragEvent) => {
      evt.preventDefault()
      const file = evt.dataTransfer.files[0]
      if (!file) return

      if (!MCA_FILE_REGEX.test(file.name)) {
        alert(`Файл ${file.name} не похож на регион (.mca).`)
        return
      }

      const reader = new FileReader()
      reader.onerror = () => alert(`Ошибка чтения ${file.name}`)
      reader.onload = () => {
        if (reader.result instanceof ArrayBuffer) {
          ingestRegion(file.name, reader.result)
        }
      }
      reader.readAsArrayBuffer(file)
    },
    [ingestRegion],
  )

  const sliceLevel = useMemo(() => {
    if (!selection.bounds) return 0
    const { minY, maxY } = selection.bounds
    return Math.floor(heightSlice * maxY + (1 - heightSlice) * minY)
  }, [heightSlice, selection.bounds])

  const layers = useMemo((): Layer[] => {
    if (!selection.data.length) return []
    return [
      new VoxelBlockLayer({
        id: 'voxel-blocks',
        data: selection.data,
        sliceY: sliceLevel,
        getTemperature: blockClimate,
        getHumidity: blockMoisture,
        getIsBlockOpaque: isSolidAt,
        pickable: true,
        autoHighlight: true,
        highlightColor: [255, 255, 0, 128],
        onHover: (info: PickingInfo) => {
          setHovered((info.object as HoveredVoxel | undefined) ?? null)
        },
      }),
    ]
  }, [selection.data, sliceLevel, setHovered])

  const initGl = useCallback((gl: WebGLRenderingContext) => {
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.enable(gl.CULL_FACE)
  }, [])

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#222] select-none"
      onDragOver={(e) => e.preventDefault()}
      onDrop={onFileDrop}
    >
      <DeckGL
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        views={new OrbitView()}
        viewState={viewState}
        controller={true}
        effects={[SCENE_LIGHTING]}
        layers={layers}
        onViewStateChange={({ viewState: next }: { viewState: OrbitViewState }) =>
          setViewState(next)
        }
        onWebGLInitialized={initGl}
        getCursor={() => 'crosshair'}
      />

      <InfoDialog />
      <StatsPanel selection={selection} hovered={hovered} />

      <input
        type="range"
        className="absolute top-1/2 left-0 w-40 -translate-x-[46px] -rotate-90 focus:outline-none"
        min={0.01}
        max={1}
        step={0.01}
        value={heightSlice}
        onChange={(e) => setHeightSlice(Number(e.target.value))}
      />

      <RegionMap
        region={region}
        selected={selection.chunks}
        heading={Number(viewState.rotationOrbit ?? 0)}
        onChunksChange={(chunks) => applyChunks(chunks)}
      />
    </div>
  )
}

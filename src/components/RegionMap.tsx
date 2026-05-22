import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { locateChunkCoords } from '@/utils/region-loader'
import type { ChunkCoord, RegionMeta } from '@/types/region'

type RegionMapProps = {
  region: RegionMeta | null
  selected: ChunkCoord[]
  heading: number
  onChunksChange: (chunks: ChunkCoord[]) => void
}

export function RegionMap({
  region,
  selected,
  heading,
  onChunksChange,
}: RegionMapProps) {
  const [hoverCell, setHoverCell] = useState<ChunkCoord>([-1, -1])

  const pickChunk = useCallback(
    (evt: React.MouseEvent) => {
      const [hx, hz] = hoverCell
      if (hx < 0) return

      if (evt.altKey || evt.shiftKey || evt.ctrlKey) {
        const next = [...selected]
        const idx = locateChunkCoords(next, hx, hz)
        if (idx < 0) next.push([hx, hz])
        else if (next.length > 1) next.splice(idx, 1)
        onChunksChange(next)
      } else {
        onChunksChange([[hx, hz]])
      }
    },
    [hoverCell, onChunksChange, selected],
  )

  const trackPointer = useCallback(
    (evt: React.MouseEvent<HTMLDivElement>) => {
      if (!region) return
      const x = evt.nativeEvent.offsetX >> 4
      const z = evt.nativeEvent.offsetY >> 4
      if (hoverCell[0] === x && hoverCell[1] === z) return

      if (locateChunkCoords(region.availableChunks, x, z) >= 0) {
        setHoverCell([x, z])
      } else {
        setHoverCell([-1, -1])
      }
    },
    [hoverCell, region],
  )

  if (!region) return null

  const [hx, hz] = hoverCell

  return (
    <div
      className={cn(
        'group/minimap pointer-events-auto absolute right-0 bottom-0 z-[1] m-6',
        'h-32 w-32 cursor-pointer overflow-hidden rounded-full border border-[#ccc] bg-transparent',
        'transition-[width,height,border-radius] duration-500',
        'hover:h-[512px] hover:w-[512px] hover:rounded-none',
      )}
      onMouseMove={trackPointer}
      onMouseLeave={() => setHoverCell([-1, -1])}
      onClick={pickChunk}
    >
      <HeightFieldCanvas
        heightMap={region.heightMap}
        present={region.availableChunks}
        active={selected}
      />

      <div
        className={cn(
          'pointer-events-none absolute h-4 w-4 bg-[#fd0] opacity-0 transition-opacity',
          'group-hover/minimap:opacity-80 group-hover/minimap:delay-500 group-hover/minimap:duration-0',
        )}
        style={{ left: `${hx * 16}px`, top: `${hz * 16}px` }}
      />

      <div
        className={cn(
          'pointer-events-none absolute top-1/2 z-[2] w-full -mt-1 opacity-100',
          'transition-opacity duration-200 delay-500',
          'group-hover/minimap:opacity-0 group-hover/minimap:delay-0 group-hover/minimap:duration-0',
        )}
        style={{ transform: `rotate(${heading - 90}deg)` }}
      >
        <div className="h-0 w-0 border-y-4 border-y-transparent border-l-8 border-l-white" />
      </div>
    </div>
  )
}

type HeightFieldProps = {
  heightMap: Uint8ClampedArray
  present: ChunkCoord[]
  active: ChunkCoord[]
}

function HeightFieldCanvas({ heightMap, present, active }: HeightFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
    ctx.fillRect(0, 0, 512, 512)

    ctx.fillStyle = '#fff'
    for (const [cx, cz] of present) {
      ctx.fillRect(cx * 16, cz * 16, 16, 16)
    }

    ctx.fillStyle = '#08d'
    for (const [cx, cz] of active) {
      ctx.fillRect(cx * 16, cz * 16, 16, 16)
    }

    const img = ctx.getImageData(0, 0, 512, 512)
    const pixels = img.data

    let lo = 255
    let hi = 0
    for (let i = 0; i < heightMap.length; i++) {
      const h = heightMap[i]
      if (h) {
        lo = Math.min(lo, h)
        hi = Math.max(hi, h)
      }
    }

    for (let i = 0; i < heightMap.length; i++) {
      const t = (heightMap[i] - lo) / (hi - lo)
      if (pixels[i * 4] === 255) {
        const g = Math.round(128 * t)
        pixels[i * 4] = g
        pixels[i * 4 + 1] = g
        pixels[i * 4 + 2] = g
        pixels[i * 4 + 3] = g + 127
      } else {
        pixels[i * 4] = Math.round(pixels[i * 4] * t)
        pixels[i * 4 + 1] = Math.round(pixels[i * 4 + 1] * t)
        pixels[i * 4 + 2] = Math.round(pixels[i * 4 + 2] * t)
      }
    }

    ctx.putImageData(img, 0, 0)
  }, [heightMap, present, active])

  let minX = 31
  let maxX = 0
  let minZ = 31
  let maxZ = 0
  for (const [cx, cz] of active) {
    minX = Math.min(minX, cx)
    maxX = Math.max(maxX, cx)
    minZ = Math.min(minZ, cz)
    maxZ = Math.max(maxZ, cz)
  }

  const offset = {
    marginLeft: `${-((minX + maxX + 1) / 2) * 16}px`,
    marginTop: `${-((minZ + maxZ + 1) / 2) * 16}px`,
  }

  return (
    <canvas
      ref={canvasRef}
      width={512}
      height={512}
      className={cn(
        'pointer-events-none absolute top-1/2 left-1/2 transition-[margin] duration-500',
        'group-hover/minimap:!-mt-64 group-hover/minimap:!-ml-64',
      )}
      style={offset}
    />
  )
}

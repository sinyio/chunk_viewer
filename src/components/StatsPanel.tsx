import type { ChunkSelection, HoveredVoxel } from '@/types/region'

type StatsPanelProps = {
  selection: ChunkSelection
  hovered: HoveredVoxel | null
}

function StatRows(rows: Record<string, string | number>) {
  return Object.entries(rows).map(([label, value]) => (
    <tr key={label}>
      <td>
        <b>{label}</b>
      </td>
      <td>{value}</td>
    </tr>
  ))
}

export function StatsPanel({ selection, hovered }: StatsPanelProps) {
  const summary =
    selection.data.length > 0
      ? {
          'Загружено чанков': selection.chunks.length,
          'Блоков на сцене': selection.blockCount,
        }
      : null

  const tooltip = hovered
    ? {
        'Блок': hovered.block.name,
        'ID': `${hovered.blockId}:${hovered.blockData}`,
        'Координаты': `X ${hovered.position[0]} Y ${hovered.position[1]} Z ${hovered.position[2]}`,
        'Биом': hovered.biome.name,
      }
    : null

  return (
    <div className="pointer-events-none absolute top-2 right-[18px] z-10 w-[280px] p-2 text-[11px] text-white">
      <table>
        <tbody>
          {summary && StatRows(summary)}
          {tooltip && StatRows(tooltip)}
        </tbody>
      </table>
    </div>
  )
}

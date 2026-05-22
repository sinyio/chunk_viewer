import { useState } from 'react'
import { cn } from '@/lib/utils'

export function InfoDialog() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        aria-label="Справка"
        className={cn(
          'absolute top-[18px] right-[18px] z-10 flex h-[30px] w-[30px] cursor-pointer',
          'items-center justify-center rounded-full border-0 bg-[#444] font-serif text-xl font-extrabold text-[#222]',
          'hover:bg-[#666]',
        )}
        onClick={() => setOpen(true)}
      >
        i
      </button>

      <div
        className={cn(
          'fixed inset-0 z-20 bg-black/30 transition-opacity',
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={() => setOpen(false)}
      >
        <div
          className="absolute top-1/2 left-1/2 max-w-[90%] -translate-x-1/2 -translate-y-1/2 bg-white p-4 text-xs leading-[15px] text-black"
          style={{ width: 480 }}
          onClick={(e) => e.stopPropagation()}
        >
          <p>
            Перетащите свой файл <i>.mca</i> в окно браузера, чтобы открыть регион.
          </p>
          <hr className="my-6 w-10 border-0 border-t border-[#aaa]" />
          <p>
            Учебный проект: просмотр чанков Minecraft. Minecraft
            и связанные материалы принадлежат Mojang/Microsoft.
          </p>
          <p>
            Возможны ошибки разбора старых миров и неполный набор блоков.
          </p>
          <button
            type="button"
            className="mt-4 cursor-pointer border border-[#ccc] bg-[#eee] px-3 py-1"
            onClick={() => setOpen(false)}
          >
            Закрыть
          </button>
        </div>
      </div>
    </>
  )
}

import type { PipelineBlock } from '@/payload-types'

import { RichText } from '@/components/rich-text'
import { editable } from 'payloadcms-visual-editor'

const activity = [
  { desktop: 56, mobile: 224, month: 'January' },
  { desktop: 56, mobile: 224, month: 'February' },
  { desktop: 126, mobile: 252, month: 'March' },
  { desktop: 205, mobile: 410, month: 'April' },
  { desktop: 200, mobile: 126, month: 'May' },
  { desktop: 400, mobile: 800, month: 'June' },
]

// Share the same samples between the stacked areas and the focusable readouts.
const peak = Math.max(...activity.map(({ desktop, mobile }) => desktop + mobile))
function stepPath(values: number[]) {
  return values
    .map((value, index) => {
      const y = 100 - (value / peak) * 94
      return `${index === 0 ? 'M0 ' : 'V'}${y}H${index + 1}`
    })
    .join(' ')
}
const series = [
  { color: '#2563eb', path: stepPath(activity.map(({ desktop, mobile }) => desktop + mobile)) },
  { color: '#60a5fa', path: stepPath(activity.map(({ mobile }) => mobile)) },
]

function MonitoringChart({ id }: Pick<PipelineBlock, 'id'>) {
  return (
    <figure aria-label="Monthly account activity by device" className="relative h-60 md:h-96">
      <svg
        aria-hidden
        className="size-full"
        preserveAspectRatio="none"
        viewBox={`0 0 ${activity.length} 100`}
      >
        {[20, 40, 60, 80].map((y) => (
          <path
            d={`M0 ${y}H${activity.length}`}
            key={y}
            opacity=".08"
            stroke="currentColor"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {series.map(({ color, path }) => (
          <g key={color}>
            <path d={`${path}V100H0Z`} fill={color} fillOpacity=".06" />
            <path
              d={path}
              fill="none"
              stroke={color}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
      </svg>
      <ul className="absolute inset-0 flex">
        {activity.map(({ desktop, mobile, month }) => (
          <li
            className="group relative flex-1 hover:bg-white/5 focus-within:bg-white/5"
            key={month}
          >
            <input
              aria-label={`${month}, desktop ${desktop}, mobile ${mobile}`}
              className="absolute inset-0 size-full appearance-none focus-visible:outline-2 focus-visible:-outline-offset-2"
              name={`monitor-${id}`}
              type="radio"
              value={month}
            />
            <div
              aria-hidden
              className="bg-card pointer-events-none absolute bottom-4 left-1/2 z-20 w-32 -translate-x-1/2 space-y-1 rounded-lg border px-3 py-2 text-xs tabular-nums opacity-0 shadow-xl group-first:left-2 group-first:translate-x-0 group-last:right-2 group-last:left-auto group-last:translate-x-0 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100"
            >
              <strong>{month}</strong>
              <div className="flex justify-between">
                <span className="text-blue-400">Desktop</span> {desktop}
              </div>
              <div className="flex justify-between">
                <span className="text-blue-300">Mobile</span> {mobile}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </figure>
  )
}

export function Pipeline(block: PipelineBlock) {
  return (
    <section className="overflow-hidden px-4 py-16 md:py-20">
      <div className="mx-auto max-w-7xl px-2 lg:px-6">
        <RichText {...editable(block, 'header')} data={block.header} />
        <div className="mt-8 grid overflow-hidden rounded-xl border md:mt-16 md:grid-cols-2">
          <div className="row-span-2 grid grid-rows-subgrid gap-6 md:gap-0">
            <div className="p-6 sm:p-12">
              <RichText
                {...editable(block, 'activity')}
                className="copy text-lg font-medium text-balance"
                data={block.activity}
              />
            </div>

            <div aria-hidden className="relative">
              <div className="absolute inset-0 z-10 m-auto size-fit -translate-y-full">
                <div className="rounded-(--radius) text-muted-foreground z-1 ring-foreground/6.5 shadow-black/6.5 relative flex size-fit w-fit items-center gap-2 bg-zinc-900/75 px-3 py-1 text-xs font-medium shadow-lg ring backdrop-blur">
                  <span aria-label="Flag of DR Congo" className="text-lg" role="img">
                    🇨🇩
                  </span>{' '}
                  Last connection from <span className="text-foreground">DR Congo</span>
                </div>
                <div className="rounded-(--radius) bg-background ring-foreground/6.5 absolute inset-2 -bottom-2 mx-auto px-3 py-4 text-xs font-medium shadow-md shadow-black/5 ring"></div>
              </div>

              <div className="mask-radial-at-center mask-radial-from-25% mask-radial-[50%_50%] relative overflow-hidden opacity-25">
                <img
                  alt=""
                  className="w-full"
                  height={55}
                  loading="lazy"
                  src="/dusk/map.svg"
                  width={109}
                />
              </div>
            </div>
          </div>
          <div className="row-span-2 grid grid-rows-subgrid gap-6 overflow-hidden border-t p-6 sm:p-12 md:gap-0 md:border-0 md:border-l dark:bg-transparent">
            <div className="relative z-10">
              <RichText
                {...editable(block, 'conversation')}
                className="copy text-lg font-medium text-balance"
                data={block.conversation}
              />
            </div>
            <div
              aria-hidden
              className="mask-radial-at-top-left mask-radial-[90%_80%] mask-radial-from-75%"
            >
              <div className="bg-card relative mx-auto flex aspect-video flex-col justify-between rounded-xl border pb-6">
                <div className="mb-6 flex gap-1.5 border-b p-3">
                  <div className="bg-foreground/10 size-1.5 rounded-full"></div>
                  <div className="bg-foreground/10 size-1.5 rounded-full"></div>
                  <div className="bg-foreground/10 size-1.5 rounded-full"></div>
                </div>

                <div className="bg-foreground/2 ring-foreground/6.5 mx-6 mt-auto h-32 rounded-xl shadow-xl ring" />
              </div>
            </div>
          </div>
          <div className="col-span-full border-y px-4 py-12 sm:px-12 lg:py-20">
            <p className="text-center text-4xl font-semibold lg:text-7xl">
              <span {...editable(block, 'value')}>{block.value}</span>{' '}
              <span {...editable(block, 'label')} className="text-muted-foreground">
                {block.label}
              </span>
            </p>
          </div>
          <div className="relative col-span-full">
            <div className="relative z-10 max-w-lg px-6 pt-6 md:absolute md:px-12 md:pt-12">
              <RichText
                {...editable(block, 'health')}
                className="copy text-lg font-medium text-balance"
                data={block.health}
              />
            </div>
            <MonitoringChart id={block.id} />
          </div>
        </div>
      </div>
    </section>
  )
}

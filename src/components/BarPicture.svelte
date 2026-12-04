<script lang="ts">
  // A small still picture of Dividing fractions' bar model, for the teacher's pages: some
  // bars cut into strips, the first `shaded` strips shaded, and a bracket over each
  // divisor group. Used for Home's thumbnail and the editor's setting previews.
  type Props = {
    bars: number
    /** Strips in each bar. */
    strips: number
    shaded: number
    /** Strips in a divisor group; 0 for no brackets. */
    group?: number
    colour: string
  }

  let { bars, strips, shaded, group = 0, colour }: Props = $props()

  const W = 60
  const H = 22
  const GAP = 6
  const TOP = $derived(group ? 12 : 1)
  const width = $derived(bars * W + (bars - 1) * GAP + 2)
  const stripW = $derived(W / strips)
  const range = (n: number) => Array.from({ length: n }, (_, i) => i)
  /** Strip `f` from the left, as an x across the gaps between bars. */
  const x = (f: number) => 1 + Math.floor(f / strips) * (W + GAP) + (f % strips) * stripW
  const groups = $derived(group ? Math.floor(shaded / group) : 0)
</script>

<svg viewBox={`0 0 ${width} ${TOP + H + 2}`} aria-hidden="true">
  {#each range(bars) as b (b)}
    {@const left = 1 + b * (W + GAP)}
    {#each range(strips) as s (s)}
      <rect
        x={left + s * stripW}
        y={TOP}
        width={stripW}
        height={H}
        fill={b * strips + s < shaded ? colour : '#fff'}
        stroke="#2b2b3a"
        stroke-width="1.2"
      />
    {/each}
    <rect x={left} y={TOP} width={W} height={H} rx="2" fill="none" stroke="#2b2b3a" stroke-width="2" />
  {/each}
  {#each range(groups) as g (g)}
    {@const a = x(g * group) + 1.5}
    {@const z = x(g * group + group - 1) + stripW - 1.5}
    <path d={`M${a} ${TOP - 2}V${TOP - 7}H${z}V${TOP - 2}`} fill="none" stroke="#ff4f98" stroke-width="2" stroke-linejoin="round" />
  {/each}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>

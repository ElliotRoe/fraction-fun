<!--
  One square of the area model: a card (cut into horizontal strips, some shaded), an
  overlay (see-through, cut into vertical strips), or an overlay laid on a card. The
  overlay is drawn with a multiply blend, as a see-through sheet mixes its colour with
  what's under it, so the overlap shows in the two shades mixed.
-->
<script lang="ts">
  type Shades = { card: string; overlay: string; overlap: string }

  type Props = {
    shades: Shades
    /** The card's strips; 0 draws no card, just the overlay on its own. */
    rows?: number
    /** False while the strips are only a preview: dotted lines. */
    rowsCut?: boolean
    shadedRows?: Iterable<number>
    /** The overlay's strips; 0 draws no overlay. */
    columns?: number
    columnsCut?: boolean
    shadedColumns?: Iterable<number>
    /** The overlay lies on the card (or is sliding onto it). */
    overlaid?: boolean
    /** While overlaid: false holds the overlay off to the right, ready to slide on. */
    slid?: boolean
    /** How long to wait before sliding on, in ms. */
    slideDelay?: number
    /** Counted rows, with the running count shown at the row's end. */
    counted?: ReadonlyMap<number, number>
    /** Rows that can be tapped to count them. */
    countable?: ReadonlySet<number>
    onRowTap?: (row: number) => void
    /** Tapping a strip to shade it: a card's rows, or an overlay's columns when there's no card. */
    onStripTap?: (strip: number) => void
    /** Strips the third hint points at. */
    pulse?: ReadonlySet<number>
    /** Faded back, as a card that isn't being counted. */
    faded?: boolean
    label?: string
  }

  let {
    shades,
    rows = 0,
    rowsCut = true,
    shadedRows = [],
    columns = 0,
    columnsCut = true,
    shadedColumns = [],
    overlaid = false,
    slid = true,
    slideDelay = 0,
    counted = new Map(),
    countable = new Set(),
    onRowTap,
    onStripTap,
    pulse = new Set(),
    faded = false,
    label = '',
  }: Props = $props()

  const uid = $props.id()
  const clip = `url(#clip-${uid})`
  const X = 4
  const SIZE = 92
  const rowH = $derived(rows ? SIZE / rows : 0)
  const colW = $derived(columns ? SIZE / columns : 0)
  const shadedRowSet = $derived(new Set(shadedRows))
  const shadedColumnSet = $derived(new Set(shadedColumns))
  const overlayAlone = $derived(!rows && columns > 0)
  const showOverlay = $derived(columns > 0 && (overlayAlone || overlaid))
  const range = (n: number) => Array.from({ length: n }, (_, i) => i)
  const badgeSize = $derived(Math.min(rowH * 0.62, 9))
</script>

<svg class="square" class:faded viewBox="0 0 100 100" role="img" aria-label={label}>
  <defs>
    <clipPath id={`clip-${uid}`}><rect x={X} y={X} width={SIZE} height={SIZE} rx="4" /></clipPath>
  </defs>
  {#if rows}
    <!-- The card: white, its shaded strips, then its strip lines. -->
    <rect class="card" x={X} y={X} width={SIZE} height={SIZE} rx="4" />
    <g clip-path={clip}>
    {#each range(rows) as r (r)}
      <rect
        class="fill"
        x={X}
        y={X + r * rowH}
        width={SIZE}
        height={rowH}
        fill={shades.card}
        opacity={shadedRowSet.has(r) ? 1 : 0}
      />
    {/each}
    </g>
    {#each range(rows - 1) as r (r)}
      <line class="cut" class:preview={!rowsCut} x1={X} x2={X + SIZE} y1={X + (r + 1) * rowH} y2={X + (r + 1) * rowH} />
    {/each}
  {/if}

  {#if showOverlay}
    <g
      class="overlay"
      class:alone={overlayAlone}
      class:waiting={overlaid && !slid}
      style={`transition-delay: ${slideDelay}ms`}
    >
      <rect class="sheet" x={X} y={X} width={SIZE} height={SIZE} rx="4" />
      <g clip-path={clip}>
      {#each range(columns) as c (c)}
        <rect
          class="fill"
          x={X + c * colW}
          y={X}
          width={colW}
          height={SIZE}
          fill={shades.overlay}
          opacity={shadedColumnSet.has(c) ? 1 : 0}
        />
      {/each}
      </g>
      {#each range(columns - 1) as c (c)}
        <line class="cut" class:preview={!columnsCut} y1={X} y2={X + SIZE} x1={X + (c + 1) * colW} x2={X + (c + 1) * colW} />
      {/each}
      <rect class="edge" x={X} y={X} width={SIZE} height={SIZE} rx="4" />
    </g>
  {/if}

  {#if rows}
    <rect class="edge" x={X} y={X} width={SIZE} height={SIZE} rx="4" />
  {/if}

  <!-- Counted rows: an outline and the running count at the row's end. -->
  {#each [...counted] as [r, n] (r)}
    <rect class="counted" x={X + 0.8} y={X + r * rowH + 0.8} width={SIZE - 1.6} height={rowH - 1.6} rx="1.5" />
    <text class="badge" x={X + SIZE - 2.5} y={X + (r + 0.5) * rowH} font-size={badgeSize}>{n}</text>
  {/each}

  <!-- Tap targets laid over everything: strips to shade, or rows to count. -->
  {#if onStripTap}
    {#if rows}
      {#each range(rows) as r (r)}
        <rect
          class="tap"
          class:pulse={pulse.has(r)}
          x={X}
          y={X + r * rowH}
          width={SIZE}
          height={rowH}
          role="button"
          tabindex="-1"
          aria-label={`Strip ${r + 1}${shadedRowSet.has(r) ? ', shaded' : ''}`}
          onpointerdown={(e) => {
            e.preventDefault()
            onStripTap(r)
          }}
        />
      {/each}
    {:else}
      {#each range(columns) as c (c)}
        <rect
          class="tap"
          class:pulse={pulse.has(c)}
          x={X + c * colW}
          y={X}
          width={colW}
          height={SIZE}
          role="button"
          tabindex="-1"
          aria-label={`Strip ${c + 1}${shadedColumnSet.has(c) ? ', shaded' : ''}`}
          onpointerdown={(e) => {
            e.preventDefault()
            onStripTap(c)
          }}
        />
      {/each}
    {/if}
  {:else if onRowTap}
    {#each range(rows) as r (r)}
      {#if countable.has(r)}
        <rect
          class="tap count"
          class:done={counted.has(r)}
          x={X}
          y={X + r * rowH}
          width={SIZE}
          height={rowH}
          role="button"
          tabindex="-1"
          aria-label={`Row ${r + 1}`}
          onpointerdown={(e) => {
            e.preventDefault()
            onRowTap(r)
          }}
        />
      {/if}
    {/each}
  {/if}
</svg>

<style>
  .square {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
    transition: opacity 0.4s;
  }

  .faded {
    opacity: 0.5;
  }

  .card {
    fill: #fff;
    filter: drop-shadow(0 1.2px 1.5px #2b2b3a33);
  }

  .edge {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.1;
  }

  .fill {
    transition: opacity 0.3s;
  }

  .cut {
    stroke: var(--ink);
    stroke-width: 0.7;
  }

  .preview {
    stroke-dasharray: 2 1.6;
    opacity: 0.7;
  }

  /* A see-through sheet: what's under it shows through, mixed with its colour. */
  .overlay {
    mix-blend-mode: multiply;
    transform-box: view-box;
    transition:
      transform 0.6s cubic-bezier(0.34, 1.2, 0.64, 1),
      opacity 0.25s;
  }

  .sheet {
    fill: transparent;
  }

  /* On its own there's nothing under it to mix with: drawn plainly, with a faint
     tint so it reads as a sheet, not a hole. */
  .alone {
    mix-blend-mode: normal;
  }

  .alone .sheet {
    fill: #f6f9fe;
  }

  .overlay .edge {
    stroke-width: 0.9;
  }

  /* Held off to the right, out of sight, until it slides on. */
  .waiting {
    transform: translateX(140%);
    opacity: 0;
    transition-duration: 0s;
  }

  .counted {
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.2;
  }

  .badge {
    fill: var(--ink);
    font-family: var(--font);
    font-weight: 700;
    text-anchor: end;
    dominant-baseline: central;
    paint-order: stroke;
    stroke: #fff;
    stroke-width: 1.8px;
  }

  .tap {
    fill: transparent;
    cursor: pointer;
    outline: none;
  }

  @media (hover: hover) {
    .tap:hover {
      fill: #ffffff40;
    }

    .tap.count.done:hover {
      fill: transparent;
      cursor: default;
    }
  }

  .pulse {
    animation: pulse 0.9s ease-in-out infinite;
  }

  @keyframes pulse {
    50% {
      fill: #ffd23f88;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .overlay {
      transition: none;
    }
  }
</style>

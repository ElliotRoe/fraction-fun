<script lang="ts" module>
  /** A divisor group as the screen shows it: a run of the divisor row's strips, counted from the left. */
  export type Bracket = { start: number; length: number; number: number }
</script>

<script lang="ts">
  // Dividing fractions' bar model. The dividend's bars sit in a row, end to end, wrapping
  // onto more lines when they don't fit, a whole number of bars to a line. Once the
  // divisor steps begin, the same bars are built again in a second row, each one straight
  // under its partner, so the shading lines up; the first row then shrinks to make room.
  // Bars on a line sit flush, so the bold outline between two bars is the only line
  // there; the lines between strips inside a bar are thin and muted.
  // Strips are shaded by tapping or dragging. On the divisor row the student taps strips
  // into the group being made, under a ghost bracket that counts them; once it holds a
  // whole group the bracket is a button that makes it. Divisor groups show as numbered
  // brackets, split in two where one runs over a line break.
  // For the leftover, the camera zooms in on its strips and everything else greys out;
  // a group bar, one divisor group long, sits under them to measure them against. Like
  // a bracket, it splits where it runs over a line break.
  import { stripsName } from '../lib/division'
  import type { Bar } from '../lib/division'

  type Props = {
    top: Bar[]
    /** The divisor row, from Divisor bars on. */
    bottom?: Bar[] | null
    colour: string
    /** Every bar is cut into at most this many strips here: the problem's biggest denominator, so the layout keeps still while cutting. */
    most: number
    /** At least this many bars' room on a line, so the leftover's ghost strips have a place past the last bar. */
    room?: number
    /** Which row shows a ‹ fourths › stepper under each bar. */
    steppers?: 'top' | 'bottom' | null
    onCut?: (bar: number, delta: number) => void
    /** Bars whose stepper should pulse on the third hint, and which way. */
    cutPulse?: Map<number, 'down' | 'up'>
    /** The row the student shades by tapping and dragging. */
    shadeRow?: 'top' | 'bottom' | null
    onShade?: (bar: number, strip: number, on: boolean) => void
    /** Strips that pulse on the third hint, as "bar:strip" on `pulseRow`. */
    pulse?: Set<string>
    /** The row whose strips `pulse` names: the row being shaded, unless said. */
    pulseRow?: 'top' | 'bottom' | null
    /** Divisor groups, and the leftover's faint bracket with its ghost strips. */
    brackets?: Bracket[]
    leftover?: { start: number; length: number; ghost: number; label: string } | null
    /**
     * Group: a press on the divisor row ('start'), each strip a drag then reaches ('drag'),
     * and letting go ('end'), as a strip counted from the left.
     */
    onStripTap?: (strip: number, how: 'start' | 'drag' | 'end') => void
    /** Group: the group being made, under a ghost bracket counting its strips; `ready` when it holds a whole group. */
    pending?: { start: number; length: number; size: number; ready: boolean; pulse: boolean } | null
    /** Group: the ready bracket pressed. */
    onMake?: () => void
    /** Group: a made group's bracket pressed, by the strip it starts at. */
    onUnmake?: (start: number) => void
    /** Room above the divisor row for brackets: from the Group step on, so nothing moves when the first is made. */
    bracketRoom?: boolean
    /** Strips of the divisor row in a bracket just made, to flash. */
    lit?: Set<number>
    /** Leftover: the divisor-row strips to zoom in on; everything else greys out. */
    focus?: { start: number; length: number } | null
    /** Leftover: the group bar, under the divisor row from strip `start`, `length` strips long. */
    groupBar?: { start: number; length: number; bar: Bar } | null
    /** Leftover shade: a tap or drag on the group bar's strip. */
    onShadeGroup?: (strip: number, on: boolean) => void
    /** Group bar strips that pulse on the third hint. */
    groupPulse?: Set<number>
  }

  let {
    top,
    bottom = null,
    colour,
    most,
    room = 0,
    steppers = null,
    onCut,
    cutPulse = new Map(),
    shadeRow = null,
    onShade,
    pulse = new Set(),
    pulseRow,
    brackets = [],
    leftover = null,
    onStripTap,
    pending = null,
    onMake,
    onUnmake,
    bracketRoom = false,
    lit = new Set(),
    focus = null,
    groupBar = null,
    onShadeGroup,
    groupPulse = new Set(),
  }: Props = $props()

  let width = $state(0)
  let height = $state(0)
  /** Scrolled to the bottom, when the bars are too many to fit: no fade at the bottom edge then. */
  let atEnd = $state(false)
  /** How far the stage is scrolled, so the camera zooms into what's in view. */
  let scrollY = $state(0)

  /** The bars' outline: where two bars meet, their outlines lie on top of each other, so the line is no bolder. */
  const EDGE = 3
  const LANE_STEPPER = 48
  const LANE_BRACKET = 38
  /** The group bar: this far under the divisor row, and this tall beside a divisor bar. */
  const GROUP_GAP = 12
  const GROUP_SHARE = 0.75
  const ROW_GAP = 10
  const LINE_GAP = 18
  const MIN_H = 34
  const MAX_H = 112
  const MAX_BAR = 760
  const range = (n: number) => Array.from({ length: n }, (_, i) => i)
  const pulseOn = $derived(pulseRow ?? shadeRow)

  /**
   * How many bars to a line, how big, and where everything goes. The bars are made as
   * big as they can be while their strips stay wide enough to tap; when even the
   * smallest can't fit (10 wholes in twelfths on a phone), the stage scrolls.
   */
  const layout = $derived.by(() => {
    const slots = Math.max(top.length, bottom?.length ?? 0, room, 1)
    const small = !!bottom
    const topShare = small ? 0.5 : 1
    const a = small ? topShare + 1 + (groupBar ? GROUP_SHARE : 0) : 1
    const fixed =
      (steppers === 'top' ? LANE_STEPPER : 0) +
      (small ? ROW_GAP + (steppers === 'bottom' ? LANE_STEPPER : 0) + (bracketRoom ? LANE_BRACKET : 0) : 0) +
      (small && groupBar ? GROUP_GAP : 0)
    const minBar = steppers ? 150 : 48
    let best: { k: number; bar: number; h: number; score: number } | null = null
    for (let k = 1; k <= slots; k++) {
      const bar = Math.min(MAX_BAR, width / k)
      if (bar < minBar && k > 1) break
      const lines = Math.ceil(slots / k)
      const fit = ((height - (lines - 1) * LINE_GAP) / lines - fixed) / a
      const h = Math.max(MIN_H, Math.min(MAX_H, bar * 0.3, fit))
      const strip = bar / Math.max(1, most)
      const over = fit < MIN_H ? fit - MIN_H : 0
      // Wide enough strips and tall enough bars both count; anything that won't fit loses.
      const score = Math.min(strip, 36) * Math.min(h, 72) + over * 1000
      if (!best || score >= best.score) best = { k, bar, h, score }
    }
    const { k, bar, h } = best!
    const lines = Math.ceil(slots / k)
    const topH = h * topShare
    const pair = topH * 1 + h * (a - topShare) + fixed
    const total = lines * pair + (lines - 1) * LINE_GAP
    const lineW = k * bar
    const x0 = Math.max(0, (width - lineW) / 2)
    const y0 = Math.max(0, (height - total) / 2)
    const topLane = steppers === 'top' ? LANE_STEPPER : 0
    const bracketLane = bracketRoom ? LANE_BRACKET : 0
    return { k, bar, h, topH, pair, total, x0, y0, topLane, bracketLane }
  })

  /**
   * Where bar `i` of a row sits; bars past the row's end are the leftover's ghost room.
   * `x` and `w` are its share of the line; `left` and `width` are where it's drawn, half
   * an outline wider on a side where it meets another bar, so the two outlines overlap.
   */
  function box(row: 'top' | 'bottom', i: number) {
    const { k, bar, h, topH, pair, x0, y0, topLane, bracketLane } = layout
    const count = row === 'top' ? top.length : (bottom?.length ?? 0)
    const line = Math.floor(i / k)
    const x = x0 + (i % k) * bar
    const joinL = i % k > 0 && i < count
    const joinR = i % k < k - 1 && i + 1 < count
    const left = x - (joinL ? EDGE / 2 : 0)
    const width = bar + (joinL ? EDGE / 2 : 0) + (joinR ? EDGE / 2 : 0)
    const base = y0 + line * (pair + LINE_GAP)
    const y = row === 'top' ? base : base + topH + topLane + ROW_GAP + bracketLane
    return { x, y, w: bar, h: row === 'top' ? topH : h, line, left, width, joinL, joinR }
  }

  /** Divisor-row strips are all one size once cut, so strip `f` from the left is in bar f ÷ d. */
  const per = $derived(bottom?.[0]?.denominator ?? 1)

  function stripBox(f: number) {
    const b = box('bottom', Math.floor(f / per))
    const w = b.w / per
    return { x: b.x + (f % per) * w, y: b.y, w, h: b.h, line: b.line }
  }

  /** A run of divisor-row strips, as one piece per line it's on. */
  function pieces(start: number, length: number) {
    const out: { x: number; y: number; w: number; line: number; first: boolean; last: boolean }[] = []
    for (let f = start; f < start + length; f++) {
      const s = stripBox(f)
      const piece = out[out.length - 1]
      if (piece && piece.line === s.line) piece.w = s.x + s.w - piece.x
      else out.push({ x: s.x, y: s.y, w: s.w, line: s.line, first: f === start, last: false })
    }
    if (out.length) out[out.length - 1].last = true
    return out
  }

  /** The group bar as one piece per line it's on; `from` is how many strips' width come before the piece. */
  const groupPieces = $derived.by(() => {
    if (!groupBar || !bottom || !width) return []
    let from = 0
    return pieces(groupBar.start, groupBar.length).map((piece) => {
      const strips = Math.round(piece.w / (layout.bar / per))
      const out = { ...piece, y: piece.y + layout.h + GROUP_GAP, h: layout.h * GROUP_SHARE, from }
      from += strips
      return out
    })
  })

  /**
   * The camera: zoomed in on the leftover and its group bar, or not at all. It moves the
   * whole drawing, so everything keeps its place and only the view changes.
   */
  const camera = $derived.by(() => {
    if (!focus || !bottom || !width || !height) return { scale: 1, x: 0, y: 0 }
    const run = pieces(focus.start, Math.max(focus.length, groupBar?.length ?? 0))
    if (!run.length) return { scale: 1, x: 0, y: 0 }
    const left = Math.min(...run.map((p) => p.x)) - 12
    const right = Math.max(...run.map((p) => p.x + p.w)) + 12
    const top = Math.min(...run.map((p) => p.y)) - layout.bracketLane - 8
    const bottomEdge = Math.max(...run.map((p) => p.y + layout.h)) + (groupBar ? GROUP_GAP + layout.h * GROUP_SHARE : 0) + 12
    const scale = Math.max(1, Math.min(2.4, width / (right - left), height / (bottomEdge - top)))
    const full = Math.max(layout.total + layout.y0 * 2, height)
    // The focus in the middle of the view, but no empty space past the drawing's edges.
    const x = Math.min(0, Math.max(width - width * scale, width / 2 - scale * (left + right) / 2))
    const y = Math.min(scrollY, Math.max(scrollY + height - full * scale, scrollY + height / 2 - scale * (top + bottomEdge) / 2))
    return { scale, x, y }
  })

  /** Leftover: what greys out. */
  const dimBar = (row: 'top' | 'bottom', i: number) =>
    !!focus && (row === 'top' || i * per >= focus.start + focus.length || (i + 1) * per <= focus.start)
  const dimStrip = (flat: number) => !!focus && (flat < focus.start || flat >= focus.start + focus.length)

  const labelSize = (w: number, h: number) => Math.min(15, w * 0.42, h * 0.32)

  // ——— tapping and dragging ———
  let content: HTMLDivElement | undefined = $state()
  let paint: { pointer: number; on: boolean } | null = null
  /** Leftover shade's drag on the group bar: whether it shades or clears. */
  let paintGroup: { pointer: number; on: boolean } | null = null

  function downGroup(event: PointerEvent, strip: number) {
    if (!onShadeGroup || !groupBar) return
    event.preventDefault()
    const on = !groupBar.bar.shaded.has(strip)
    paintGroup = { pointer: event.pointerId, on }
    content?.setPointerCapture(event.pointerId)
    onShadeGroup(strip, on)
  }

  /** Group's drag: the strip it was last over. */
  let grouping: { pointer: number; last: number } | null = null

  /** The strip of the row being shaded under a point on screen, or null. */
  function stripAt(clientX: number, clientY: number, row = shadeRow): [number, number] | null {
    if (!content || !row) return null
    const rect = content.getBoundingClientRect()
    const [x, y] = [(clientX - rect.left) / camera.scale, (clientY - rect.top) / camera.scale]
    const bars = row === 'top' ? top : bottom ?? []
    for (let i = 0; i < bars.length; i++) {
      const b = box(row, i)
      if (x >= b.x && x < b.x + b.w && y >= b.y - 6 && y < b.y + b.h + 6) {
        return [i, Math.min(bars[i].denominator - 1, Math.floor(((x - b.x) / b.w) * bars[i].denominator))]
      }
    }
    return null
  }

  const shadedAt = (bar: number, strip: number) => (shadeRow === 'top' ? top : bottom ?? [])[bar]?.shaded.has(strip)

  /** Rounded only at the ends of a run of bars, square where two meet. */
  function corners(b: { joinL: boolean; joinR: boolean }) {
    const [l, r] = [b.joinL ? 0 : 6, b.joinR ? 0 : 6]
    return `${l}px ${r}px ${r}px ${l}px`
  }

  function down(event: PointerEvent, row: 'top' | 'bottom', bar: number, strip: number) {
    if (row === 'bottom' && onStripTap) {
      event.preventDefault()
      grouping = { pointer: event.pointerId, last: bar * per + strip }
      content?.setPointerCapture(event.pointerId)
      return onStripTap(bar * per + strip, 'start')
    }
    if (row !== shadeRow || !onShade) return
    event.preventDefault()
    // The first strip touched says whether this drag shades or clears.
    const on = !shadedAt(bar, strip)
    paint = { pointer: event.pointerId, on }
    content?.setPointerCapture(event.pointerId)
    onShade(bar, strip, on)
  }

  function move(event: PointerEvent) {
    if (paintGroup && event.pointerId === paintGroup.pointer && onShadeGroup && groupBar) {
      // The camera may be zoomed, so the strip under the pointer is found on screen.
      const el = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-group-strip]')
      const k = el ? Number(el.getAttribute('data-group-strip')) : -1
      if (k >= 0 && groupBar.bar.shaded.has(k) !== paintGroup.on) onShadeGroup(k, paintGroup.on)
      return
    }
    if (grouping && event.pointerId === grouping.pointer && onStripTap) {
      const at = stripAt(event.clientX, event.clientY, 'bottom')
      const flat = at ? at[0] * per + at[1] : -1
      if (flat >= 0 && flat !== grouping.last) {
        grouping.last = flat
        onStripTap(flat, 'drag')
      }
      return
    }
    if (!paint || event.pointerId !== paint.pointer || !onShade) return
    const at = stripAt(event.clientX, event.clientY)
    if (at && !!shadedAt(at[0], at[1]) !== paint.on) onShade(at[0], at[1], paint.on)
  }

  function up(event: PointerEvent) {
    if (paint?.pointer === event.pointerId) paint = null
    if (paintGroup?.pointer === event.pointerId) paintGroup = null
    if (grouping?.pointer === event.pointerId) {
      onStripTap?.(grouping.last, 'end')
      grouping = null
    }
  }
</script>

{#snippet barRow(row: 'top' | 'bottom', bars: Bar[])}
  {#each bars as b, i (i)}
    {@const at = box(row, i)}
    {@const w = at.w / b.denominator}
    {@const size = labelSize(w, at.h)}
    <div
      class="bar"
      class:picking={(row === shadeRow && !!onShade) || (row === 'bottom' && !!onStripTap)}
      class:dim={dimBar(row, i)}
      style={`left: ${at.left}px; top: ${at.y}px; width: ${at.width}px; height: ${at.h}px; border-radius: ${corners(at)}; --colour: ${colour}`}
      role="group"
      aria-label={`Bar ${i + 1}: ${b.denominator === 1 ? 'one whole' : `${b.denominator} ${stripsName(b.denominator)}`}, ${b.shaded.size} shaded`}
    >
      {#each range(b.denominator) as s (s)}
        {@const flat = i * b.denominator + s}
        <!-- Tapped and dragged with a pointer; the keyboard shades with + and − instead. -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="strip"
          class:shaded={b.shaded.has(s)}
          class:pulse={row === pulseOn && pulse.has(`${i}:${s}`)}
          class:held={row === 'bottom' && !!pending && flat >= pending.start && flat < pending.start + pending.length}
          class:dim={row === 'bottom' && !dimBar(row, i) && dimStrip(flat)}
          class:lit={row === 'bottom' && lit.has(flat)}
          style={`left: ${(s / b.denominator) * 100}%; width: ${100 / b.denominator}%`}
          onpointerdown={(e) => down(e, row, i, s)}
        >
          {#if size >= 9}
            <span class="label" style={`font-size: ${size}px`}>{b.denominator === 1 ? '1' : `1/${b.denominator}`}</span>
          {/if}
        </div>
      {/each}
    </div>
    {#if steppers === row}
      <div class="stepper" style={`left: ${at.x}px; top: ${at.y + at.h + 6}px; width: ${at.w}px`}>
        <button
          type="button"
          class:pulse={cutPulse.get(i) === 'down'}
          aria-label={`Bar ${i + 1}: fewer strips`}
          disabled={!onCut}
          onclick={() => onCut?.(i, -1)}>‹</button
        >
        <span class="name" style={`font-size: ${Math.max(12, Math.min(18, at.w / 8))}px`}>
          {b.denominator === 1 ? 'whole' : stripsName(b.denominator)}
        </span>
        <button
          type="button"
          class:pulse={cutPulse.get(i) === 'up'}
          aria-label={`Bar ${i + 1}: more strips`}
          disabled={!onCut}
          onclick={() => onCut?.(i, 1)}>›</button
        >
      </div>
    {/if}
  {/each}
{/snippet}

<div
  class="model"
  class:scrolls={layout.total + layout.y0 * 2 > height + 1 && !atEnd && !focus}
  class:zoomed={!!focus}
  bind:clientWidth={width}
  bind:clientHeight={height}
  onscroll={(e) => {
    if (focus) return
    scrollY = e.currentTarget.scrollTop
    atEnd = e.currentTarget.scrollTop + height >= e.currentTarget.scrollHeight - 4
  }}
>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="content"
    bind:this={content}
    style={`height: ${Math.max(layout.total + layout.y0 * 2, height)}px; transform: translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
  >
    {#if width && height}
      {@render barRow('top', top)}
      {#if bottom}
        {@render barRow('bottom', bottom)}

        {#if leftover}
          <!-- The strips a whole group would still need: dashed, past the shading or past the last bar. -->
          {#each range(leftover.ghost) as g (g)}
            {@const s = stripBox(leftover.start + leftover.length + g)}
            <div class="ghost" style={`left: ${s.x}px; top: ${s.y}px; width: ${s.w}px; height: ${s.h}px`}></div>
          {/each}
          {#each pieces(leftover.start, leftover.length + leftover.ghost) as piece, n (n)}
            <div
              class="bracket faint"
              class:open-start={!piece.first}
              class:open-end={!piece.last}
              style={`left: ${piece.x}px; top: ${piece.y - layout.bracketLane}px; width: ${piece.w}px; height: ${layout.bracketLane}px`}
            >
              {#if n === 0}<span class="number">{leftover.label}</span>{/if}
            </div>
          {/each}
        {/if}

        {#if groupBar}
          <!-- The group bar: one divisor group long, a window per line onto one bar. -->
          {@const stripW = layout.bar / per}
          {@const gw = stripW * groupBar.length}
          {@const den = groupBar.bar.denominator}
          {#each groupPieces as piece, n (n)}
            <div
              class="group-bar"
              class:picking={!!onShadeGroup}
              class:open-start={!piece.first}
              class:open-end={!piece.last}
              style={`left: ${piece.x}px; top: ${piece.y}px; width: ${piece.w}px; height: ${piece.h}px; --colour: ${colour}`}
              role="group"
              aria-label={n === 0 ? `Group bar: ${den === 1 ? 'one group' : `${den} ${stripsName(den)}`}, ${groupBar.bar.shaded.size} shaded` : undefined}
            >
              <div class="group-inner" style={`left: ${-piece.from * stripW}px; width: ${gw}px`}>
                {#each range(den) as k (k)}
                  {@const size = labelSize(gw / den, piece.h)}
                  <div
                    class="strip"
                    class:shaded={groupBar.bar.shaded.has(k)}
                    class:pulse={groupPulse.has(k)}
                    data-group-strip={k}
                    style={`left: ${(k / den) * 100}%; width: ${100 / den}%`}
                    onpointerdown={(e) => downGroup(e, k)}
                  >
                    <!-- Big enough to read once the camera has zoomed in. -->
                    {#if size * camera.scale >= 9}
                      <span class="label" style={`font-size: ${Math.max(size, 9 / camera.scale)}px`}>{den === 1 ? '1 group' : `1/${den}`}</span>
                    {/if}
                  </div>
                {/each}
              </div>
            </div>
            <!-- The outline on top, so the strips inside line up with the divisor row's exactly. -->
            <div
              class="group-outline"
              class:open-start={!piece.first}
              class:open-end={!piece.last}
              style={`left: ${piece.x}px; top: ${piece.y}px; width: ${piece.w}px; height: ${piece.h}px`}
            ></div>
          {/each}
        {/if}

        {#each brackets as bracket (bracket.number)}
          {#each pieces(bracket.start, bracket.length) as piece, n (n)}
            <svelte:element
              this={onUnmake ? 'button' : 'div'}
              type={onUnmake ? 'button' : undefined}
              class="bracket"
              class:dim={!!focus}
              class:open-start={!piece.first}
              class:open-end={!piece.last}
              aria-label={onUnmake ? `Group ${bracket.number}: take it apart` : undefined}
              onclick={onUnmake ? () => onUnmake(bracket.start) : undefined}
              style={`left: ${piece.x}px; top: ${piece.y - layout.bracketLane}px; width: ${piece.w}px; height: ${layout.bracketLane}px`}
            >
              {#if piece.w >= 28}<span class="number">{bracket.number}</span>{/if}
            </svelte:element>
          {/each}
        {/each}

        {#if pending && pending.length}
          <!-- The group being made: a ghost bracket counting its strips, a button once it holds a whole group. -->
          {@const parts = pieces(pending.start, pending.length)}
          {@const widest = parts.reduce((best, p, n) => (p.w > parts[best].w ? n : best), 0)}
          {#each parts as piece, n (n)}
            <button
              type="button"
              class="bracket pending"
              class:ready={pending.ready}
              class:pulse={pending.ready && pending.pulse}
              class:open-start={!piece.first}
              class:open-end={!piece.last}
              disabled={!pending.ready || !onMake}
              aria-label={pending.ready ? `Make this group of ${pending.length}` : `${pending.length} picked`}
              onclick={() => onMake?.()}
              style={`left: ${piece.x}px; top: ${piece.y - layout.bracketLane}px; width: ${piece.w}px; height: ${layout.bracketLane}px`}
            >
              {#if n === widest}
                <!-- The count sits over the middle of its piece, but never past the stage's edge. -->
                {@const half = pending.ready ? 84 : 26}
                {@const middle = Math.max(half, Math.min(width - half, piece.x + piece.w / 2))}
                {#key pending.length}
                  <span class="number" style={`left: ${middle - piece.x}px`}
                    >{pending.ready ? `${pending.length}/${pending.size} · Make group` : `${pending.length}/${pending.size}`}</span
                  >
                {/key}
              {/if}
            </button>
          {/each}
        {/if}
      {/if}
    {/if}
  </div>
</div>

<style>
  .model {
    position: absolute;
    inset: 0;
    overflow-x: hidden;
    overflow-y: auto;
  }

  .content {
    position: relative;
    transform-origin: 0 0;
    transition: transform 0.8s cubic-bezier(0.65, 0, 0.35, 1);
  }

  /* Zoomed in: the view stays put, so the camera alone decides what shows. */
  .model.zoomed {
    overflow: hidden;
  }

  /* Leftover: everything but the leftover and its group bar greys out, still there. */
  .dim {
    filter: grayscale(1);
    opacity: 0.3;
  }

  .strip.dim {
    opacity: 0.35;
  }

  .group-bar {
    position: absolute;
    overflow: hidden;
    background: #fff;
    border-radius: 6px;
    animation: group-in 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) 0.5s backwards;
    transition:
      left 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      top 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      width 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      height 0.5s cubic-bezier(0.65, 0, 0.35, 1);
  }

  .group-outline {
    position: absolute;
    border: 3px solid var(--ink);
    border-radius: 6px;
    pointer-events: none;
    animation: group-in 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) 0.5s backwards;
    transition:
      left 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      top 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      width 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      height 0.5s cubic-bezier(0.65, 0, 0.35, 1);
  }

  /* Where the group bar runs over a line break, each piece's broken end is dashed and square. */
  .group-bar.open-start,
  .group-outline.open-start {
    border-top-left-radius: 0;
    border-bottom-left-radius: 0;
  }

  .group-outline.open-start {
    border-left-style: dashed;
  }

  .group-bar.open-end,
  .group-outline.open-end {
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
  }

  .group-outline.open-end {
    border-right-style: dashed;
  }

  .group-inner {
    position: absolute;
    top: 0;
    bottom: 0;
  }

  @keyframes group-in {
    from {
      transform: translateY(-16px);
      opacity: 0;
    }
  }

  /* More bars below: the bottom edge fades, so it's plain the stage scrolls. */
  .model.scrolls {
    mask-image: linear-gradient(to bottom, #000 calc(100% - 48px), transparent);
  }

  .bar,
  .stepper,
  .bracket,
  .ghost {
    position: absolute;
    transition:
      left 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      top 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      width 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      height 0.5s cubic-bezier(0.65, 0, 0.35, 1),
      filter 0.6s,
      opacity 0.6s;
  }

  .bar {
    border: 3px solid var(--ink);
    border-radius: 6px;
    background: #fff;
    overflow: hidden;
    animation: bar-in 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  @keyframes bar-in {
    from {
      transform: scale(0.7);
      opacity: 0;
    }
  }

  .picking {
    touch-action: none;
    cursor: pointer;
  }

  .strip {
    position: absolute;
    top: 0;
    bottom: 0;
    display: grid;
    place-items: center;
    /* Inside a bar the lines are thin and muted; the bold outline is the bar's edge. */
    border-left: 1.5px solid color-mix(in srgb, var(--ink) 38%, transparent);
    transition:
      background-color 0.2s,
      filter 0.6s,
      opacity 0.6s;
  }

  .strip:first-child {
    border-left: none;
  }

  .strip.shaded {
    background: var(--colour);
  }

  /* A strip in the group being made. */
  .strip.held {
    box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--accent) 70%, transparent);
    filter: brightness(1.08);
  }

  .strip.lit {
    animation: flash 0.5s ease-out;
  }

  @keyframes flash {
    30% {
      filter: brightness(1.25);
    }
  }

  .strip.pulse {
    animation: strip-pulse 1s ease-in-out infinite;
  }

  @keyframes strip-pulse {
    50% {
      box-shadow: inset 0 0 0 4px #ffd23f;
    }
  }

  /* The strip label: faint, so it reads as a reminder, not part of the shading. */
  .label {
    color: var(--ink);
    opacity: 0.32;
    font-family: var(--font);
    font-weight: 700;
    line-height: 1;
    pointer-events: none;
    user-select: none;
  }

  .stepper {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
  }

  .stepper button {
    width: 34px;
    height: 34px;
    flex: none;
    border: none;
    border-radius: 50%;
    background: var(--ink);
    color: #fff;
    font: 700 26px/1 var(--font);
    padding: 0 0 3px;
    box-shadow: 0 3px 0 #00000033;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  .stepper button:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #00000033;
  }

  .stepper button:disabled {
    visibility: hidden;
  }

  .stepper button.pulse {
    animation: button-pulse 1s ease-in-out infinite;
  }

  @keyframes button-pulse {
    50% {
      transform: scale(1.18);
      box-shadow: 0 0 0 6px #ffd23f;
    }
  }

  /* A fixed slot as wide as the longest name ("elevenths"), so ‹ and › never move as
     the word changes; on a narrow bar it shrinks with the bar, not with the word. */
  .name {
    flex: 0 1 5.4em;
    text-align: center;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font);
    font-weight: 700;
    color: var(--ink);
  }

  /* A divisor group: a bracket over its strips, numbered. Where one runs on past a line
     break, each piece leaves its broken end open. */
  .bracket {
    pointer-events: none;
    margin: 0;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    animation: bracket-in 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  button.bracket {
    pointer-events: auto;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  button.bracket:disabled {
    cursor: default;
  }

  .bracket::before {
    content: '';
    position: absolute;
    left: 2px;
    right: 2px;
    bottom: 4px;
    height: 12px;
    border: 3.5px solid var(--accent);
    border-bottom: none;
    border-radius: 8px 8px 0 0;
  }

  .bracket.open-start::before {
    left: -8px;
    border-left: none;
    border-top-left-radius: 0;
    border-top-style: solid;
  }

  .bracket.open-end::before {
    right: -8px;
    border-right: none;
    border-top-right-radius: 0;
  }

  .bracket .number {
    position: absolute;
    left: 50%;
    bottom: 10px;
    transform: translateX(-50%);
    min-width: 24px;
    height: 24px;
    padding: 0 6px;
    border-radius: 999px;
    background: var(--accent);
    color: #fff;
    display: grid;
    place-items: center;
    font: 700 15px/1 var(--font);
  }

  @keyframes bracket-in {
    from {
      transform: translateY(-10px);
      opacity: 0;
    }
  }

  /* The leftover's bracket: full size, so it shows what a whole group would need, but faint. */
  .bracket.faint::before {
    border-color: var(--ink-soft);
    border-style: dashed;
    border-bottom: none;
    opacity: 0.6;
  }

  .bracket.faint .number {
    background: #fff;
    color: var(--ink-soft);
    border: 2px dashed var(--ink-soft);
  }

  /* The group being made: a ghost of a bracket until it holds a whole group. */
  .bracket.pending {
    animation: none;
  }

  .bracket.pending::before {
    border-style: dashed;
    border-bottom: none;
    opacity: 0.55;
  }

  .bracket.pending .number {
    background: #fff;
    color: var(--accent);
    border: 2px dashed var(--accent);
    animation: count-in 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  @keyframes count-in {
    from {
      transform: translateX(-50%) scale(0.6);
    }
  }

  /* Ready: solid, raised, and asking to be pressed. */
  .bracket.pending.ready::before {
    border-style: solid;
    border-bottom: none;
    opacity: 1;
  }

  .bracket.pending.ready .number {
    background: var(--accent);
    color: #fff;
    border: 2px solid #fff;
    height: 30px;
    padding: 0 12px;
    white-space: nowrap;
    font-size: 16px;
    box-shadow: 0 3px 0 #00000033;
    animation: ready-bob 1.6s ease-in-out infinite;
  }

  .bracket.pending.ready:active .number {
    transform: translate(-50%, 2px);
    box-shadow: 0 1px 0 #00000033;
  }

  @keyframes ready-bob {
    50% {
      transform: translate(-50%, -3px);
    }
  }

  .bracket.pending.pulse .number {
    animation: ready-pulse 1s ease-in-out infinite;
  }

  @keyframes ready-pulse {
    50% {
      transform: translateX(-50%) scale(1.18);
      box-shadow: 0 0 0 6px #ffd23f;
    }
  }

  .ghost {
    border: 2.5px dashed var(--ink-soft);
    border-radius: 4px;
    pointer-events: none;
    opacity: 0.7;
    animation: bar-in 0.4s ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .bar,
    .stepper,
    .bracket,
    .ghost,
    .content,
    .group-bar,
    .group-outline {
      transition: none;
      animation: none;
    }

    .bracket.pending .number,
    .bracket.pending.ready .number {
      animation: none;
    }

    .bracket.pending.pulse .number {
      animation: none;
      box-shadow: 0 0 0 6px #ffd23f;
    }

    .strip.pulse,
    .stepper button.pulse {
      animation: none;
      box-shadow: inset 0 0 0 4px #ffd23f;
    }
  }
</style>

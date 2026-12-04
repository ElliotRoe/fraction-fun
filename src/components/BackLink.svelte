<!-- "← Your activities": back to Home from a teacher page. -->
<script lang="ts">
  let { href = '/', label = 'Your activities' }: { href?: string; label?: string } = $props()
</script>

<a class="back" {href}>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
  {label}
</a>

<style>
  .back {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-left: -6px;
    padding: 4px 10px 4px 4px;
    border-radius: 999px;
    color: var(--go);
    font: 600 15px/1.2 var(--font);
    text-decoration: none;
  }

  .back svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .back:hover {
    background: #1f7ae014;
  }
</style>

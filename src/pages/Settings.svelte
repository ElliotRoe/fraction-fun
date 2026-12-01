<script lang="ts">
  // Settings: things about the teacher's own copy of the site rather than any one
  // activity. For now, backing up and restoring their work (lib/backup.ts). Reading a
  // file changes nothing; restoring asks first.
  import BackLink from '../components/BackLink.svelte'
  import Modal from '../components/Modal.svelte'
  import Page from '../components/Page.svelte'
  import { backupFileName, makeBackup, readBackup, restoreBackup, type Backup } from '../lib/backup'

  let problem = $state('')
  let fileInput: HTMLInputElement | undefined = $state()
  let pending = $state<{ name: string; backup: Backup } | null>(null)

  function download() {
    problem = ''
    try {
      const blob = new Blob([JSON.stringify(makeBackup(localStorage), null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = backupFileName()
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      problem = 'This browser would not make the backup file.'
    }
  }

  async function choose(event: Event & { currentTarget: HTMLInputElement }) {
    problem = ''
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    const read = readBackup(await file.text())
    if ('problem' in read) {
      problem = read.problem
      return
    }
    pending = { name: file.name, backup: read.backup }
  }

  function replace() {
    if (!pending) return
    try {
      restoreBackup(localStorage, pending.backup)
      location.href = '/'
    } catch {
      pending = null
      problem = 'This backup could not be restored. Nothing in this browser was changed.'
    }
  }

  const made = $derived(
    pending
      ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
          new Date(pending.backup.createdAt),
        )
      : '',
  )
</script>

<Page title="Settings · Fraction Fun">
  <BackLink />
  <h1>Settings</h1>

  <section class="card" aria-labelledby="backup-title">
    <div>
      <h2 id="backup-title">Back up your work</h2>
      <p>
        Your activities are saved in this browser. Download a backup now and then, and restore it here or
        in another browser.
      </p>
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
    </div>
    <div class="actions">
      <button type="button" class="btn-ghost" onclick={download}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14" /></svg>
        Download backup
      </button>
      <button type="button" class="btn-ghost" onclick={() => fileInput?.click()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7 9l5-5 5 5M5 20h14" /></svg>
        Restore…
      </button>
      <input bind:this={fileInput} type="file" accept="application/json,.json" hidden onchange={choose} />
    </div>
  </section>
</Page>

{#if pending}
  <Modal title="Restore this backup?" closeLabel="Keep what's here" onclose={() => (pending = null)}>
    <p><strong>{pending.name}</strong>, made {made}.</p>
    <p>Restoring <strong>replaces</strong> every activity saved in this browser.</p>
    <div class="dialog-actions">
      <button type="button" class="btn-ghost" onclick={download}>Download current work first</button>
      <button type="button" class="btn-primary" onclick={replace}>Replace</button>
    </div>
  </Modal>
{/if}

<style>
  h1 {
    margin: 0;
    font: 700 clamp(30px, 6vw, 40px) / 1.1 var(--font);
  }

  .card {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px 24px;
    padding: 22px 26px;
    border-radius: 24px;
    background: #fff;
    box-shadow: 0 6px 24px #2b2b3a1a;
  }

  .card > div:first-child {
    flex: 1 1 320px;
  }

  h2 {
    margin: 0 0 6px;
    font: 700 22px/1.2 var(--font);
  }

  p {
    margin: 0;
    color: var(--ink-soft);
    font: 400 16px/1.5 var(--font-text);
  }

  .problem {
    margin-top: 10px;
    padding: 8px 12px;
    border-radius: 12px;
    background: #fff1d6;
    color: var(--ink);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .dialog-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 16px;
  }
</style>

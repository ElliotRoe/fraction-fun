<script lang="ts">
  import BackLink from '../components/BackLink.svelte'
  import Page from '../components/Page.svelte'
</script>

<Page title="Privacy · Fraction Fun">
  <BackLink />
  <h1>Privacy</h1>
  <article class="card">
    <p>
      Fraction Fun has no accounts, ads or cookies, and collects no personal information from teachers
      or students. A teacher’s activities are saved only in their own browser, along with the sound
      setting, and a student link carries its activity inside the link itself, so there is no server
      copy. Nothing a student does is saved or sent anywhere.
    </p>
    <p>
      We count visits with
      <a href="https://www.cloudflare.com/web-analytics/" target="_blank" rel="noopener noreferrer"
        >Cloudflare Web Analytics</a
      >, which is cookieless, doesn’t fingerprint visitors and doesn’t track anyone across other sites.
      We do not share, sell or otherwise pass on any visitor data.
    </p>
    <p>
      Questions? Email
      <a href="mailto:support@teacher.dev?subject=Fraction%20Fun%20privacy">support@teacher.dev</a>.
    </p>
  </article>
</Page>

<style>
  h1 {
    margin: 0;
    font: 700 clamp(30px, 6vw, 40px) / 1.1 var(--font);
  }

  .card {
    padding: 24px 28px;
    border-radius: 24px;
    background: #fff;
    box-shadow: 0 6px 24px #2b2b3a1a;
    font: 400 17px/1.55 var(--font-text);
  }

  .card p {
    margin: 0 0 12px;
  }

  .card p:last-child {
    margin: 0;
  }

  a {
    color: var(--go);
  }

  @media (max-width: 520px) {
    .card {
      padding: 18px;
    }
  }
</style>

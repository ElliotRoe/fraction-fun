<script lang="ts">
  import BackLink from '../components/BackLink.svelte'
  import Page from '../components/Page.svelte'
</script>

<Page title="About · Fraction Fun">
  <BackLink />
  <h1>About</h1>
  <article class="card">
    <p class="lede">
      Fraction Fun is fraction practice that teachers make as activities and share with students as
      links. In <strong>Fraction of a whole</strong>, students find a fraction of a number by cutting a
      donut, a pizza or another food into equal groups and sharing out its toppings. In
      <strong>Multiplying fractions</strong>, they shade cards, slide a see-through overlay onto them and
      count the cells, as with a set of fraction cards and transparencies.
    </p>
    <p>
      Make an activity on the home page: choose its kind and problems, how they look, and whether
      students work each step or watch it played. Then copy the student link and paste it wherever your
      class finds its work. Activities are saved in your browser, and the link carries the whole
      activity, so there’s nothing to sign up for.
    </p>

    <h2 class="with-logo"><img src="/teacher-dev-logo.svg" alt="" width="28" height="28" />From teacher.dev</h2>
    <p>
      Fraction Fun is a project from
      <a href="https://teacher.dev" target="_blank" rel="noopener noreferrer">teacher.dev</a>, a community
      of builders making free tools for classrooms.
    </p>
    <figure class="photo">
      <img src="/teacher-dev-2026.jpg" alt="The teacher.dev community in 2026" width="900" height="405" />
      <figcaption>EdTech-a-thon 2026</figcaption>
    </figure>

    <h2>Our promise</h2>
    <ul class="promise">
      <li>Zero paywalls.</li>
      <li>Zero ads.</li>
      <li>Zero tracking of personal data.</li>
    </ul>

    <h2>Feedback &amp; ideas</h2>
    <p>
      Tell us what’s working, what’s not, or what you wish you had for your class:
      <a href="mailto:support@teacher.dev?subject=Fraction%20Fun%20feedback">support@teacher.dev</a>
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

  .lede {
    font-size: 19px;
  }

  h2 {
    margin: 22px 0 6px;
    font: 700 21px/1.2 var(--font);
  }

  .with-logo {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  a {
    color: var(--go);
  }

  /* A polaroid, as on Timer Toolbox. */
  .photo {
    margin: 14px auto 4px;
    max-width: 300px;
    padding: 8px 8px 10px;
    background: #fff;
    border-radius: 3px;
    box-shadow: 0 6px 20px #2b2b3a26;
    rotate: -1deg;
  }

  .photo img {
    display: block;
    width: 100%;
    height: auto;
  }

  .photo figcaption {
    padding-top: 8px;
    text-align: center;
    font: 16px 'Segoe Script', 'Bradley Hand', 'Snell Roundhand', 'Comic Sans MS', cursive;
    color: var(--ink-soft);
  }

  .promise {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 18px;
    font-weight: 700;
  }

  .promise li {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .promise li::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 2px;
    background: var(--accent);
  }

  @media (max-width: 520px) {
    .card {
      padding: 18px;
    }
  }
</style>

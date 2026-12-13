const ANILIST = "https://anilist.co/user/yorforager/";
const GITHUB = "https://github.com/jaeak";

export function HowItWorks({ count, cuts }) {
  return (
    <article className="doc">
      <h1>How it works</h1>
      <p>
        You give it a song, it compares how that song <em>sounds</em> with every anime opening on{" "}
        <a href="https://animethemes.moe">AnimeThemes</a>
        {count ? ` (${count.toLocaleString()} so far)` : ""}, and shows the five closest.
      </p>

      <h2>What it's based on</h2>
      <p>
        The listening is done by <a href="https://huggingface.co/laion/clap-htsat-unfused">CLAP</a>, an AI model
        from LAION trained on lots of audio paired with text descriptions. It turns each song into a "fingerprint"
        of its overall sound: the instruments, the vocals, how energetic or calm it is, the general vibe. Two songs
        match when their fingerprints are close.
      </p>

      <h2>How it tells openings apart</h2>
      <p>
        Most anime openings are upbeat J-pop or J-rock, so matching on genre alone would be useless. Before
        comparing anything, Anisong works out what the "average opening" sounds like and subtracts it from every
        song. What's left is what makes each one stand out: piano-led or guitar-driven, a soft vocal or a belted one,
        synths or a live band, bittersweet or hype. It also
        listens to the whole song in 10-second pieces, not just the chorus.
      </p>

      <h2>The score</h2>
      <ul className="key">
        <li>
          <span style={{ color: "var(--good)" }}>■</span> <strong>{Math.round(cuts.good * 100)}+</strong> close
          match
        </li>
        <li>
          <span style={{ color: "var(--mid)" }}>■</span>{" "}
          <strong>
            {Math.round(cuts.mid * 100)}–{Math.round(cuts.good * 100) - 1}
          </strong>{" "}
          somewhat similar
        </li>
        <li>
          <span style={{ color: "var(--bad)" }}>■</span> <strong>under {Math.round(cuts.mid * 100)}</strong> not
          close, just the best of what's there
        </li>
      </ul>

      <h2 id="licensing">Credits and licensing</h2>
      <ul className="key credits">
        <li>
          Songs belong to their artists and labels. Previews stream from{" "}
          <a href="https://animethemes.moe">AnimeThemes</a>. No audio is stored here, and uploads are deleted right
          after they're analysed. Searches are counted anonymously, with no personal details.
        </li>
        <li>
          Sound analysis by LAION's CLAP model and{" "}
          <a href="https://librosa.org">librosa</a>.
        </li>
        <li>
          The mascot is fan art of Hitori Gotoh from <em>Bocchi the Rock!</em>, made by me. The character belongs to
          Aki Hamaji / Houbunsha.
        </li>
        <li>Personal, non-commercial project. If you own something here and want it removed, get in touch.</li>
      </ul>
    </article>
  );
}

export function About() {
  return (
    <article className="doc about">
      <h1>About me</h1>
      <img className="portrait" src="/portrait.webp" alt="Drawing of Jack" />
      <p>Hi, I'm Jack. I'm an engineering student, mostly interested in embedded systems and edge AI.</p>
      <p>
        Anisong started as a side project to get better at Python. I wrote the backend myself, built the frontend
        with AI, and drew all the artwork, including Bocchi and my portrait.
      </p>

      <h2>Why I built it</h2>
      <p>
        I've always enjoyed anime and its music, and I wanted to get hands-on with machine learning. The two
        don't have much in common, so Anisong is my way of putting them together: a machine-learning model
        listens to each opening and works out which ones feel alike.
      </p>

      <h2>Favourite anime</h2>
      <p>
        My top three are <strong>Bleach</strong>, <strong>Nisekoi</strong> and <strong>Rascal Does Not Dream</strong>.
        I've watched the first season and the movie of Rascal three times.
      </p>
      <p>
        Everything else I've watched, along with my questionable ratings, is on my <a href={ANILIST}>AniList</a>.
      </p>

      <h2>Contact</h2>
      <p>
        Find me on <a href={GITHUB}>GitHub</a>.
      </p>
    </article>
  );
}

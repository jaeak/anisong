import { useEffect, useRef, useState } from "react";
import { HowItWorks, About } from "./Pages.jsx";

// Cut-offs are the 33rd / 66th percentiles of the 5,573-song library.
// shortcut: hard-coded from data/songs.csv, recompute if the library changes a lot
const LEVELS = {
  tempo: { cuts: [108, 136], words: ["Slow", "Mid", "Fast"] },
  energy: { cuts: [0.131, 0.141], words: ["Calm", "Steady", "Intense"] },
  brightness: { cuts: [2546, 2847], words: ["Mellow", "Warm", "Bright"] },
};

function level(kind, value) {
  const [a, b] = LEVELS[kind].cuts;
  const v = Number(value);
  const i = v < a ? 0 : v < b ? 1 : 2;
  return { i, word: LEVELS[kind].words[i] };
}

// mood is worked out in Python (CLAP sad/happy prompts) and exported with the library
function moodOf(song) {
  return song.mood === "sad" ? "cry" : "happy";
}

export const SCORE_CUTS = { good: 0.85, mid: 0.72 };

function scoreColor(score) {
  // from the library itself: about a quarter of top-5 matches are green, a quarter red
  if (score >= SCORE_CUTS.good) return "var(--good)";
  if (score >= SCORE_CUTS.mid) return "var(--mid)";
  return "var(--bad)";
}

// Which drawn frames to show, in order, and how long each stays up.
// The in-between motion is a CSS animation on top, see .mascot-* in styles.css
const ANIM = {
  // idle: mostly still, then a quick look around every few seconds
  bob: { seq: [...Array(18).fill(0), 1, 2, 3, 2, 1], ms: 160 },
  happy: { seq: [1, 2, 3, 2], ms: 170 },
  cry: { seq: [0, 1, 2, 3, 2, 1], ms: 190 },
  think: { seq: [0, 1, 2, 3], ms: 450 },
};

// bump when the frames are re-cut, so browsers don't keep showing old cached ones
const FRAMES_VERSION = 5;

// load every frame up front so switching animations doesn't flicker
for (const s of Object.keys(ANIM)) for (let f = 0; f < 4; f++) new Image().src = `/chibi/${s}-${f}.png?v=${FRAMES_VERSION}`;

function Mascot({ state }) {
  const [step, setStep] = useState(0);
  const { seq, ms } = ANIM[state];
  useEffect(() => {
    setStep(0);
    const id = setInterval(() => setStep((s) => (s + 1) % seq.length), ms);
    return () => clearInterval(id);
  }, [state, seq.length, ms]);
  return (
    <div className={`mascot mascot-${state}`} aria-hidden="true">
      <img src={`/chibi/${state}-${seq[step % seq.length]}.png?v=${FRAMES_VERSION}`} alt="" />
    </div>
  );
}

function Meter({ kind, value, label, unit }) {
  const { i, word } = level(kind, value);
  return (
    <div className="meter">
      <span className="meter-label">{label}</span>
      <span className="meter-value">
        <span className="meter-bars">
          {[0, 1, 2].map((n) => (
            <span key={n} className={n <= i ? "bar on" : "bar"} />
          ))}
        </span>
        <span className="meter-word">
          {word}
          {unit && <span className="meter-unit"> {Math.round(value)} {unit}</span>}
        </span>
      </span>
    </div>
  );
}

function Stats({ song }) {
  return (
    <div className="stats">
      <Meter kind="tempo" value={song.tempo} label="Tempo" unit="BPM" />
      <Meter kind="energy" value={song.energy} label="Energy" />
      <Meter kind="brightness" value={song.brightness} label="Tone" />
    </div>
  );
}

function PlayButton({ song, playing, buffering, toggle }) {
  const on = playing === song.audio;
  const wait = buffering === song.audio;
  return (
    <button
      className={wait ? "play wait" : "play"}
      onClick={() => toggle(song.audio)}
      aria-label={on ? "Pause" : wait ? "Loading preview" : "Play preview"}
    >
      {on ? "❚❚" : wait ? <span className="spinner" /> : "▶"}
    </button>
  );
}

// Same maths as similar() in search.py, run in the browser so the site needs no server.
// vectors.bin holds each song's centred CLAP vector, squeezed to 1 byte per number by export.py
function similar(library, index, k = 50) {
  const { songs, vectors, norms } = library;
  const me = vectors.subarray(index * 512, index * 512 + 512);
  const scores = new Float32Array(songs.length);
  for (let i = 0; i < songs.length; i++) {
    let dot = 0;
    for (let d = 0, o = i * 512; d < 512; d++) dot += me[d] * vectors[o + d];
    scores[i] = dot / (norms[i] * norms[index]);
  }
  const song = songs[index];
  const results = [];
  for (const i of [...scores.keys()].sort((a, b) => scores[b] - scores[a])) {
    if (songs[i].title === song.title) continue; // other versions of the same song
    results.push({ ...songs[i], score: scores[i] });
    if (results.length === k) break;
  }
  return { song, labels: song, results };
}

async function loadLibrary() {
  const [songs, buffer] = await Promise.all([
    fetch("/library.json").then((r) => r.json()),
    fetch("/vectors.bin").then((r) => r.arrayBuffer()),
  ]);
  const vectors = new Int8Array(buffer);
  const norms = new Float32Array(songs.length);
  for (let i = 0; i < songs.length; i++) {
    let sum = 0;
    for (let d = i * 512; d < i * 512 + 512; d++) sum += vectors[d] * vectors[d];
    norms[i] = Math.sqrt(sum);
  }
  return { songs: songs.map((s, id) => ({ ...s, id })), vectors, norms };
}

// type-ahead over the library, keyboard friendly (arrows, Enter, Escape)
function LibrarySearch({ songs, failed, onPick, onTyping }) {
  const phone = matchMedia("(max-width: 640px)").matches; // the full hint gets cut off on phones
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = text.trim().toLowerCase();
  const matches = q
    ? songs.filter((s) => `${s.title} ${s.anime} ${s.artist}`.toLowerCase().includes(q)).slice(0, 8)
    : [];

  function pick(s) {
    setText(`${s.title} · ${s.anime}`);
    setOpen(false);
    onPick(s);
  }

  return (
    <div className="lookup">
      <input
        type="search"
        className="lookup-input"
        placeholder={
          songs.length
            ? `Search ${songs.length.toLocaleString()} openings${phone ? "" : " by song, anime or artist"}`
            : failed
              ? "Couldn't load the library. Try refreshing."
              : "Loading library…"
        }
        value={text}
        disabled={!songs.length}
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls="lookup-list"
        aria-label="Search the library"
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
          onTyping();
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!matches.length) return;
          if (e.key === "ArrowDown") setActive((a) => (a + 1) % matches.length);
          else if (e.key === "ArrowUp") setActive((a) => (a - 1 + matches.length) % matches.length);
          else if (e.key === "Enter") pick(matches[active]);
          else if (e.key === "Escape") setOpen(false);
          else return;
          e.preventDefault();
        }}
      />
      {open && matches.length > 0 && (
        <ul id="lookup-list" className="lookup-list" role="listbox">
          {matches.map((s, n) => (
            <li
              key={s.id}
              role="option"
              aria-selected={n === active}
              className={n === active ? "on" : ""}
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus so blur doesn't close the list first
                pick(s);
              }}
            >
              <span className="lookup-title">{s.title}</span>
              <span className="lookup-sub">
                {s.anime} {s.slug} · {s.artist}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SearchPage({ library, failed, setMascot }) {
  const [data, setData] = useState(null);
  const [shown, setShown] = useState(5); // how many results are listed, "Show more" adds 5
  const [playing, setPlaying] = useState(null); // audio link of the song playing
  const [progress, setProgress] = useState(0);
  const [buffering, setBuffering] = useState(null); // link pressed but not playing yet
  const players = useRef(new Map()); // audio link -> its own <audio>, so it can buffer ahead

  // AnimeThemes takes ~1s per request and Ogg needs a few requests before it can play,
  // so every result starts buffering as soon as it appears and play is (nearly) instant
  function playerFor(link) {
    let a = players.current.get(link);
    if (!a) {
      a = new Audio();
      a.preload = "auto";
      a.src = link;
      a.onplaying = () => {
        setBuffering((b) => (b === link ? null : b));
        setPlaying(link);
      };
      a.onpause = a.onended = () => setPlaying((p) => (p === link ? null : p));
      a.ontimeupdate = () => setProgress(a.duration ? a.currentTime / a.duration : 0);
      players.current.set(link, a);
    }
    return a;
  }

  function stopAll() {
    for (const a of players.current.values()) {
      a.pause();
      a.removeAttribute("src"); // also stops any download still running
      a.load();
    }
    players.current.clear();
    setPlaying(null);
    setBuffering(null);
  }
  const [typing, setTyping] = useState(false);
  const typingTimer = useRef(null);

  // she "thinks" while you type, and stops a moment after you pause
  function noteTyping() {
    setTyping(true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 900);
  }

  function pickFromLibrary(s) {
    stopAll();
    setData(similar(library, s.id));
    setShown(5);
  }

  function toggle(link) {
    const a = playerFor(link);
    if (playing === link || buffering === link) {
      a.pause();
      setBuffering(null);
      return;
    }
    for (const other of players.current.values()) if (other !== a) other.pause();
    setProgress(0);
    if (a.readyState < 3) setBuffering(link);
    a.play().catch(() => setBuffering(null));
  }

  const all = data ? [data.song, ...data.results].filter(Boolean) : [];
  const playingSong = all.find((r) => r.audio === playing);
  const mascot = typing ? "think" : playingSong ? moodOf(playingSong) : "bob";
  useEffect(() => setMascot(mascot), [mascot, setMascot]);

  // start buffering every listed preview as soon as it appears
  useEffect(() => {
    if (data) for (const s of [data.song, ...data.results.slice(0, shown)]) playerFor(s.audio);
  }, [data, shown]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <header className="hero">
        <h1>Find openings that sound alike</h1>
        <p>Search for an anime opening, and Anisong finds the five that sound closest to it.</p>
      </header>

      <LibrarySearch songs={library?.songs ?? []} failed={failed} onPick={pickFromLibrary} onTyping={noteTyping} />

      {data && (
        <>
          <section className="you">
            <h2>Your pick</h2>
            {data.song && (
              <div className={playing === data.song.audio ? "picked active" : "picked"}>
                <span className="info">
                  <span className="title">{data.song.title}</span>
                  <span className="sub">
                    {data.song.artist} · {data.song.anime} {data.song.slug}
                  </span>
                </span>
                <PlayButton song={data.song} playing={playing} buffering={buffering} toggle={toggle} />
              </div>
            )}
            <Stats song={data.labels} />
          </section>

          <section>
            <h2>Closest openings</h2>
            <ol className="results">
              {data.results.slice(0, shown).map((r, n) => (
                <li key={r.audio} className={playing === r.audio ? "row active" : "row"}>
                  <span className="rank">{n + 1}</span>
                  <span className="score" style={{ color: scoreColor(r.score) }}>
                    {Math.max(0, Math.round(r.score * 100))}
                    <small>match</small>
                  </span>
                  <span className="info">
                    <span className="title">{r.title}</span>
                    <span className="sub">
                      {r.artist} · {r.anime} {r.slug}
                    </span>
                    <Stats song={r} />
                  </span>
                  <PlayButton song={r} playing={playing} buffering={buffering} toggle={toggle} />
                  {playing === r.audio && <span className="progress" style={{ width: `${progress * 100}%` }} />}
                </li>
              ))}
            </ol>
            {shown < data.results.length && (
              <button className="more" onClick={() => setShown((n) => n + 5)}>
                Show more
              </button>
            )}
          </section>
        </>
      )}

    </>
  );
}

const PAGES = [
  { hash: "#/", label: "Search" },
  { hash: "#/how", label: "How it works" },
  { hash: "#/about", label: "About me" },
];

export default function App() {
  const [hash, setHash] = useState(location.hash || "#/");
  const [library, setLibrary] = useState(null);
  const [failed, setFailed] = useState(false);
  const [mascot, setMascot] = useState("bob");

  useEffect(() => {
    const onHash = () => {
      setHash(location.hash || "#/");
      window.scrollTo(0, 0);
    };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    loadLibrary()
      .then(setLibrary)
      .catch(() => setFailed(true));
  }, []);

  const page = PAGES.some((p) => p.hash === hash) ? hash : "#/";

  return (
    <>
      <nav className="nav">
        <div className="nav-inner">
          <a href="#/" className="logo">
            ani<span>song</span>
          </a>
          <div className="nav-links">
            {PAGES.map((p) => (
              <a key={p.hash} href={p.hash} aria-current={page === p.hash ? "page" : undefined}>
                {p.label}
              </a>
            ))}
          </div>
        </div>
      </nav>
      <main className="page">
        {/* stays mounted on other pages so results and the playing preview survive */}
        <div className="search-page" hidden={page !== "#/"}>
          <SearchPage library={library} failed={failed} setMascot={setMascot} />
        </div>
        {page === "#/how" && <HowItWorks count={library?.songs.length ?? 0} cuts={SCORE_CUTS} />}
        {page === "#/about" && <About />}
      </main>
      <Mascot state={mascot} />
    </>
  );
}

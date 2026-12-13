import { useEffect, useRef, useState } from "react";
import { HowItWorks, About } from "./Pages.jsx";

// Cut-offs are the 33rd / 66th percentiles of the 399-song library.
// shortcut: hard-coded from data/songs.csv, recompute if the library changes a lot
const LEVELS = {
  tempo: { cuts: [100, 136], words: ["Slow", "Mid", "Fast"] },
  energy: { cuts: [0.095, 0.101], words: ["Calm", "Steady", "Intense"] },
  brightness: { cuts: [2577, 2805], words: ["Mellow", "Warm", "Bright"] },
};

function level(kind, value) {
  const [a, b] = LEVELS[kind].cuts;
  const v = Number(value);
  const i = v < a ? 0 : v < b ? 1 : 2;
  return { i, word: LEVELS[kind].words[i] };
}

// mood comes from the backend (CLAP sad/happy prompts)
function moodOf(song) {
  return song.mood === "sad" ? "cry" : "happy";
}

export const SCORE_CUTS = { good: 0.85, mid: 0.72 };

function scoreColor(score) {
  // from the library itself: a song's 5 closest OPs score 0.55-0.84, median 0.71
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

// type-ahead over the library, keyboard friendly (arrows, Enter, Escape)
function LibrarySearch({ songs, onPick, onTyping }) {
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
        placeholder={songs.length ? `Search ${songs.length} openings by song, anime or artist` : "Loading library…"}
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

function SearchPage({ songs, setMascot }) {
  const [file, setFile] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [playing, setPlaying] = useState(null); // audio link of the song playing
  const [progress, setProgress] = useState(0);
  const [buffering, setBuffering] = useState(null); // link pressed but not playing yet
  const players = useRef(new Map()); // audio link -> its own <audio>, so it can buffer ahead
  const input = useRef(null);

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

  async function run(request) {
    stopAll();
    setData(null);
    setError("");
    setLoading(true);
    try {
      const res = await request();
      if (!res.ok) throw new Error(`backend said ${res.status}`);
      setData(await res.json());
    } catch (e) {
      setError(`Couldn't search that song (${e.message}). Is the backend running on port 8000?`);
    } finally {
      setLoading(false);
    }
  }

  function upload(f) {
    if (!f) return;
    setFile(f);
    const body = new FormData();
    body.append("file", f);
    run(() => fetch("/search", { method: "POST", body }));
  }

  function pickFromLibrary(s) {
    setFile(null);
    run(() => fetch(`/similar/${s.id}`));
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
  const mascot = loading || typing ? "think" : playingSong ? moodOf(playingSong) : "bob";
  useEffect(() => setMascot(mascot), [mascot, setMascot]);

  // start buffering every preview as soon as results arrive
  useEffect(() => {
    if (data) for (const s of [data.song, ...data.results]) if (s) playerFor(s.audio);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <header className="hero">
        <h1>Find openings that sound like your song</h1>
        <p>Pick a song from the library, or drop in any audio file.</p>
      </header>

      <LibrarySearch songs={songs} onPick={pickFromLibrary} onTyping={noteTyping} />

      <div className="or">or</div>

      <button
        className={`drop ${dragging ? "dragging" : ""}`}
        onClick={() => input.current.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          upload(e.dataTransfer.files[0]);
        }}
      >
        <span className="drop-title">{file ? file.name : "Drop a song here"}</span>
        <span className="drop-sub">
          {loading && file ? "Listening…" : file ? "Drop another or click to choose" : "or click to choose · mp3, ogg, wav"}
        </span>
      </button>
      <input ref={input} type="file" accept="audio/*,video/mp4" hidden onChange={(e) => upload(e.target.files[0])} />

      {loading && !file && <p className="status">Finding matches…</p>}
      {error && <p className="error">{error}</p>}

      {data && (
        <>
          <section className="you">
            <h2>Your song</h2>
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
              {data.results.map((r, n) => (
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
            <p className="legend">
              <span style={{ color: "var(--good)" }}>■</span> close match
              <span style={{ color: "var(--mid)" }}>■</span> somewhat
              <span style={{ color: "var(--bad)" }}>■</span> not close
              <a href="#/how">What do these mean?</a>
            </p>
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
  const [songs, setSongs] = useState([]);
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
    fetch("/songs")
      .then((r) => (r.ok ? r.json() : []))
      .then(setSongs)
      .catch(() => {}); // backend down: the drop zone still shows its own error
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
          <SearchPage songs={songs} setMascot={setMascot} />
        </div>
        {page === "#/how" && <HowItWorks count={songs.length} cuts={SCORE_CUTS} />}
        {page === "#/about" && <About />}
      </main>
      <Mascot state={mascot} />
    </>
  );
}

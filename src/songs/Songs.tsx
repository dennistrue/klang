import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  Check,
  ChevronRight,
  Download,
  Headphones,
  Songbook,
  Trash2,
} from "../components/Icons";
import { Brand, brandAsset } from "../components/Brand";
import type { VoiceRange } from "../core/exercises";
import {
  catalogue,
  isSong,
  songIds,
  type SongFile,
  type SongId,
} from "./model";
import { getSong, installed, installSong, removeSong } from "./catalogue";
import { readScores } from "./progress";
import { SongPlayer } from "./SongPlayer";
import { SongProgress } from "./SongProgress";
import "./songs.css";

const artwork = (id: SongId) =>
  brandAsset("art/songs-" + catalogue[id].art + ".webp");
export function PaperHeader({
  back,
  caption,
}: {
  back: string;
  caption: string;
}) {
  return (
    <header className="book-head">
      <a href={back}>
        <ArrowLeft size={18} />
        {caption}
      </a>
      <Brand />
    </header>
  );
}
function SongInstall({ onAdded }: { onAdded: (file: SongFile) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="song-import">
      <p>
        Choose <strong>No-Surprises.pitchstory</strong> from Files. Your copy
        stays on this device.
      </p>
      <input
        type="file"
        ref={ref}
        hidden
        aria-label="Choose song file"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          e.target.value = "";
          setBusy(true);
          setError("");
          try {
            onAdded(await installSong(file));
          } catch (err) {
            setError(
              err instanceof Error ? err.message : "Could not add this file.",
            );
          } finally {
            setBusy(false);
          }
        }}
      />
      <button
        className="book-primary"
        disabled={busy}
        onClick={() => ref.current?.click()}
      >
        <Download size={18} />
        {busy ? "Adding song…" : "Add song file"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function Book() {
  const [local, setLocal] = useState<boolean | null>(null);
  const [problem, setProblem] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [{ rows, warning }] = useState(readScores);
  useEffect(() => {
    let mounted = true;
    installed()
      .then((value) => {
        if (mounted) setLocal(value);
      })
      .catch(() => {
        if (mounted) {
          setLocal(false);
          setProblem(
            "Device storage is unavailable. Try opening the app in Safari.",
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, []);
  return (
    <main className="song-paper song-book">
      <PaperHeader back="#sti" caption="Your path" />
      <div className="book-heading">
        <h1>Songs</h1>
        <p>Choose a line or sing a whole verse.</p>
      </div>
      {warning && <p role="alert">{warning}</p>}
      <div className="book-list">
        {songIds.map((id) => {
          const available = id !== "no-surprises" || local;
          const data = catalogue[id],
            history = rows.filter((r) => r.song === id),
            count = new Set(history.map((r) => r.line)).size;
          const card = (
            <div
              className={"cover-art cover-" + id}
              style={{ backgroundImage: "url(" + artwork(id) + ")" }}
            >
              <div>
                <h2>{data.name}</h2>
                <p>{data.artist}</p>
              </div>
              {available && (
                <span>
                  <ChevronRight size={22} />
                </span>
              )}
            </div>
          );
          return (
            <section className="track-card" key={id} aria-label={data.name}>
              {available ? (
                <a href={"#songs/" + id} aria-label={"Practise " + data.name}>
                  {card}
                </a>
              ) : (
                card
              )}
              {available ? (
                <div className="book-info">
                  <div>
                    <strong>
                      {count
                        ? count + " of " + data.lines + " lines practised"
                        : data.lines +
                          " lines · " +
                          data.sections +
                          (data.sections === 1 ? " verse" : " sections")}
                    </strong>
                    {count > 0 && (
                      <div className="book-meter" aria-hidden="true">
                        <i
                          style={{ width: (100 * count) / data.lines + "%" }}
                        />
                      </div>
                    )}
                  </div>
                  <a
                    href={"#songs/" + id + "/history"}
                    aria-label={data.name + " progress"}
                  >
                    <ChartNoAxesCombined size={17} />
                    Progress
                  </a>
                </div>
              ) : local === null ? (
                <p role="status">Opening library…</p>
              ) : (
                <SongInstall
                  onAdded={() => {
                    window.location.hash = "songs/" + id;
                  }}
                />
              )}
            </section>
          );
        })}
      </div>
      {problem && <p role="alert">{problem}</p>}
      <p className="headphone-line">
        <Headphones size={20} />
        Use headphones when singing so the backing stays out of your score.
      </p>
      <details className="book-details">
        <summary>About your songs</summary>
        <p>
          Scores stay on this device and are separate from your path. You can
          export them in <a href="#indstillinger">Settings</a>. Your voice is
          never saved by Songs.
        </p>
        <p>
          Auld Lang Syne · Traditional Scottish melody with words after Robert
          Burns. The verse and chorus begin one beat before the downbeat.
        </p>
        <p>
          Silent Night · Franz Xaver Gruber. English words by John Freeman
          Young, after Joseph Mohr. New arrangements for Pitch Story.{" "}
          <a href="https://github.com/Tonejs/audio/tree/master/salamander">
            Salamander Grand Piano
          </a>{" "}
          by Alexander Holm,{" "}
          <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>.
          Samples trimmed and tuned.
        </p>
        {local &&
          (confirm ? (
            <div>
              <p>
                Remove your copy of No Surprises from this device? Your scores
                will stay. You’ll need the song file again to practise.
              </p>
              <div className="book-duo">
                <button className="book-soft" onClick={() => setConfirm(false)}>
                  Keep song
                </button>
                <button
                  className="book-primary"
                  onClick={async () => {
                    try {
                      await removeSong();
                      setLocal(false);
                      setConfirm(false);
                    } catch {
                      setProblem("Could not remove the song.");
                    }
                  }}
                >
                  Remove file
                </button>
              </div>
            </div>
          ) : (
            <button className="book-link" onClick={() => setConfirm(true)}>
              <Trash2 size={16} />
              Remove No Surprises file
            </button>
          ))}
      </details>
    </main>
  );
}
function OpenSong({
  id,
  range,
  parts,
}: {
  id: SongId;
  range: VoiceRange;
  parts: string[];
}) {
  const [file, setFile] = useState<SongFile | null>();
  const [warning, setWarning] = useState("");
  useEffect(() => {
    let mounted = true;
    getSong(id)
      .then((f) => {
        if (mounted) setFile(f);
      })
      .catch(() => {
        if (mounted) {
          setWarning("Could not read the file. Try adding your copy again.");
          setFile(null);
        }
      });
    return () => {
      mounted = false;
    };
  }, [id]);
  if (!file)
    return (
      <main className="song-paper">
        <PaperHeader back="#songs" caption="Songs" />
        <div className="book-heading">
          <Songbook />
          <h1>{catalogue[id].name}</h1>
        </div>
        {file === undefined ? (
          <p role="status">Opening song…</p>
        ) : (
          <>
            {warning && <p role="alert">{warning}</p>}
            <SongInstall onAdded={setFile} />
          </>
        )}
      </main>
    );
  if (parts[2] === "history")
    return <SongProgress file={file} initial={parts[3]} />;
  return (
    <SongPlayer
      file={file}
      range={range}
      initial={parts[2] === "practise" ? parts[3] : undefined}
      setup={parts[4]}
    />
  );
}
export default function Songs({
  route,
  range,
}: {
  route: string;
  range: VoiceRange;
}) {
  const parts = route.split("/"),
    id = parts[1];
  return isSong(id) ? (
    <OpenSong key={id} id={id} range={range} parts={parts} />
  ) : (
    <Book />
  );
}

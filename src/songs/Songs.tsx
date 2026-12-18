import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  ChevronRight,
  LockKeyhole,
  Headphones,
  Trash2,
} from "../components/Icons";
import { Brand, brandAsset } from "../components/Brand";
import type { VoiceRange } from "../core/exercises";
import {
  catalogue,
  isSong,
  privateSongs,
  type PrivateSongId,
  songIds,
  type SongFile,
  type SongId,
} from "./model";
import {
  getSong,
  inventory,
  installSong,
  removeSong,
  unlockSongs,
} from "./catalogue";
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
const isPrivate = (id: SongId): id is PrivateSongId =>
  privateSongs.some((s) => s === id);
const message = (err: unknown) =>
  err instanceof Error ? err.message : "Could not open your songs.";

function LegacyFile({ onError }: { onError: (msg: string) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="song-import">
      <input
        type="file"
        ref={picker}
        hidden
        aria-label="Choose song file"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          e.target.value = "";
          setBusy(true);
          onError("");
          try {
            await installSong(file);
            window.location.hash = "songs/no-surprises";
          } catch (e) {
            onError(message(e));
          } finally {
            setBusy(false);
          }
        }}
      />
      <button
        className="book-link"
        disabled={busy}
        onClick={() => picker.current?.click()}
      >
        {busy ? "Opening…" : "Use an older No Surprises file"}
      </button>
    </div>
  );
}

function Unlock({
  invitation,
  initialError = "",
  onReady,
}: {
  invitation?: string;
  initialError?: string;
  onReady: () => void;
}) {
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState(initialError);
  const [legacy, setLegacy] = useState(false);
  const [busy, setBusy] = useState(true);
  const active = useRef(true);
  const ready = useRef(onReady);
  useLayoutEffect(() => {
    // Fragments never travel to Pages. Clear this tab’s history entry too.
    if (invitation) history.replaceState(null, "", "#songs/add");
  }, [invitation]);
  useEffect(() => {
    active.current = true;
    async function open() {
      try {
        const { upgrade, songs } = await inventory();
        if (!active.current) return;
        if (!initialError && songs.includes("no-surprises")) setLegacy(true);
        if (!invitation && (!upgrade || initialError)) return;
        await unlockSongs(invitation);
        if (active.current) ready.current();
      } catch (err) {
        if (active.current) setProblem(message(err));
      } finally {
        if (active.current) setBusy(false);
      }
    }
    void open();
    return () => {
      active.current = false;
    };
  }, [invitation, initialError]);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setProblem("");
    try {
      await unlockSongs(legacy ? undefined : code.trim() || invitation);
      if (active.current) ready.current();
    } catch (err) {
      if (active.current) setProblem(message(err));
    } finally {
      if (active.current) setBusy(false);
    }
  }
  return (
    <main className="song-paper song-unlock">
      <PaperHeader back="#songs" caption="Songs" />
      <section className="book-heading">
        <h1>{busy ? "Opening songs…" : "Unlock songs"}</h1>
        <p>Save both songs on this device to practise offline.</p>
      </section>
      <div className="unlock-pair">
        {privateSongs.map((id) => (
          <div key={id}>
            <img src={artwork(id)} alt="" />
            <div>
              <h2>{catalogue[id].name}</h2>
              <p>{catalogue[id].artist}</p>
            </div>
          </div>
        ))}
      </div>
      {busy ? (
        <div className="unlock-progress" role="status">
          <progress aria-label="Saving songs" />
          Preparing your library…
        </div>
      ) : (
        <form
          className="unlock-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {!legacy && (
            <label>
              Song code or private link
              <input
                type="text"
                name="song-code"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="go"
                placeholder="Paste here"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setProblem("");
                }}
              />
            </label>
          )}
          {problem && <p role="alert">{problem}</p>}
          <button
            className="book-primary"
            type="submit"
            disabled={!legacy && !code.trim() && !invitation}
          >
            {legacy
              ? "Restore both songs"
              : invitation && !code.trim()
                ? "Try again"
                : "Unlock songs"}
          </button>
          {legacy && (
            <button
              type="button"
              className="book-link"
              onClick={() => {
                setLegacy(false);
                setProblem("");
              }}
            >
              Use a song code instead
            </button>
          )}
          <p className="unlock-hint">
            Open the link once in each browser or home screen app. Keep your
            link and code private.
          </p>
        </form>
      )}
    </main>
  );
}

function Book() {
  const [local, setLocal] = useState<PrivateSongId[] | null>(null);
  const [problem, setProblem] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<PrivateSongId | null>(null);
  const [{ rows, warning }] = useState(readScores);
  useEffect(() => {
    let mounted = true,
      pending = false;
    const library = async () => {
      if (pending) return;
      pending = true;
      try {
        const { songs, upgrade } = await inventory();
        if (!mounted) return;
        setLocal(songs);
        setProblem("");
        if (upgrade) {
          setAdding(true);
          await unlockSongs();
          if (mounted) {
            setLocal([...privateSongs]);
            setProblem("");
          }
        }
      } catch (err) {
        if (mounted) {
          setLocal((s) => s ?? []);
          setProblem(message(err));
        }
      } finally {
        pending = false;
        if (mounted) setAdding(false);
      }
    };
    void library();
    window.addEventListener("online", library);
    return () => {
      mounted = false;
      window.removeEventListener("online", library);
    };
  }, []);
  return (
    <main className="song-paper song-book">
      <PaperHeader back="#sti" caption="Your path" />
      <div className="book-heading">
        <h1>Songs</h1>
        <p>Sing a line or a whole verse with piano.</p>
      </div>
      {warning && <p role="alert">{warning}</p>}
      {problem && <p role="alert">{problem}</p>}
      <div className="book-list">
        {songIds.map((id) => {
          const available = !isPrivate(id) || local?.includes(id);
          const pending = local === null || (adding && id === "forrest-gump");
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
              <span>
                {available ? (
                  <ChevronRight size={22} />
                ) : (
                  <LockKeyhole size={21} />
                )}
              </span>
            </div>
          );
          return (
            <section className="track-card" key={id} aria-label={data.name}>
              <a
                href={"#songs/" + id}
                aria-label={(available ? "Practise " : "Unlock ") + data.name}
              >
                {card}
              </a>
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
              ) : (
                <div className="book-info">
                  {pending ? (
                    <span role="status">
                      {adding ? "Adding song…" : "Opening library…"}
                    </span>
                  ) : (
                    <>
                      <strong>
                        {data.lines} lines · {data.sections} sections
                      </strong>
                      <a
                        href={"#songs/" + id}
                        aria-label={"Unlock songs for " + data.name}
                      >
                        Unlock songs
                      </a>
                    </>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <p className="headphone-line">
        <Headphones size={20} />
        Use headphones so the microphone picks up your voice without the piano.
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
          Samples trimmed, tuned and balanced for headphones and phone speakers.
        </p>
        {local && !local.includes("no-surprises") && (
          <LegacyFile onError={setProblem} />
        )}
        {local?.map((id) =>
          confirm === id ? (
            <div key={id}>
              <p>
                Remove {catalogue[id].name} from this device? Your scores will
                stay. You can restore the song with your private link.
              </p>
              <div className="book-duo">
                <button className="book-soft" onClick={() => setConfirm(null)}>
                  Keep song
                </button>
                <button
                  className="book-primary"
                  onClick={async () => {
                    try {
                      await removeSong(id);
                      setLocal(
                        (current) => current?.filter((k) => k !== id) ?? [],
                      );
                      setConfirm(null);
                    } catch {
                      setProblem("Could not remove the song.");
                    }
                  }}
                >
                  Remove song
                </button>
              </div>
            </div>
          ) : (
            <button
              key={id}
              className="book-link"
              onClick={() => setConfirm(id)}
              disabled={adding}
            >
              <Trash2 size={16} />
              Remove {catalogue[id].name}
            </button>
          ),
        )}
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
          setWarning("Could not read the song. Unlock your collection again.");
          setFile(null);
        }
      });
    return () => {
      mounted = false;
    };
  }, [id]);
  if (file === undefined)
    return (
      <main className="song-paper">
        <PaperHeader back="#songs" caption="Songs" />
        <p role="status">Opening song…</p>
      </main>
    );
  if (!file)
    return (
      <Unlock
        initialError={warning}
        onReady={() => {
          void getSong(id)
            .then(setFile)
            .catch(() => setWarning("Could not read the song. Try again."));
        }}
      />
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
  if (id === "add")
    return (
      <Unlock
        key={parts[2]}
        invitation={parts[2]}
        onReady={() => {
          history.replaceState(null, "", "#songs/forrest-gump");
          window.dispatchEvent(new HashChangeEvent("hashchange"));
        }}
      />
    );
  return isSong(id) ? (
    <OpenSong key={id} id={id} range={range} parts={parts} />
  ) : (
    <Book />
  );
}

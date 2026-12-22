import {gameApi,pending,markPending} from "./db";
"use client";

import { useEffect, useMemo, useState } from "react";
import "./styles.css";

type Player = {
  id: string;
  name: string;
  avatar: string;
  present: boolean;
  good: boolean;
  seed: number;
  captain: boolean;
  inactive: boolean;
  teamId: string | null;
};

type Team = {
  id: string;
  name: string;
  score: number;
};

type ScoreEntry = {
  id: string;
  teamId: string;
  teamName: string;
  delta: number;
  createdAt: string;
};

type ArchivedGame = {
  id: string;
  name: string;
  createdAt: string;
  finishedAt: string;
  teams: Team[];
  players: Player[];
  history: ScoreEntry[];
  gameFormat?: "teams" | "individual";
  deleted?: boolean;
  deletedAt?: string | null;
};

const PLAYER_NAMES = [
  "Scoota","Bulit","Dafyt","Herokac","Kon","L3SIU","MaYxS","Pan Kula",
  "Madzia","Zajec","Randomizer","Robinxon","SPI","Szywek","Widim","Nep",
  "Maciek","Czarlej","Daria","Miki","Kuba","Mashi","Nakamura","Wojtuś",
  "Wulgi","xsasin","Zubek"
];

const avatarPath = () => "";

export const freshPlayers = (): Player[] =>
  PLAYER_NAMES.map((name) => ({
    id: name.toLowerCase().replaceAll(" ", "-").replaceAll("ó", "o").replaceAll("ś", "s"),
    name,
    avatar: avatarPath(),
    present: true,
    good: false,
    seed: 0,
    captain: false,
    inactive: false,
    teamId: null,
  }));

const teamNames = ["Drużyna 1","Drużyna 2","Drużyna 3","Drużyna 4","Drużyna 5","Drużyna 6","Drużyna 7","Drużyna 8"];

function createLiveCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint32Array(10);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join("");
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function distributeBalanced(players: Player[], teams: Team[]): Player[] {
  const teamCounts = new Map(teams.map((t) => [t.id, 0]));
  return players.map((player) => {
    const min = Math.min(...teamCounts.values());
    const eligible = teams.filter((t) => teamCounts.get(t.id) === min);
    const chosen = eligible[Math.floor(Math.random() * eligible.length)];
    teamCounts.set(chosen.id, (teamCounts.get(chosen.id) ?? 0) + 1);
    return { ...player, teamId: chosen.id };
  });
}

function assignGood(players: Player[], teams: Team[]): Player[] {
  const good = shuffle(players.filter((p) => p.good));
  const rest = shuffle(players.filter((p) => !p.good));
  const assignedGood = good.map((p, i) => ({ ...p, teamId: teams[i % teams.length].id }));
  const counts = new Map(teams.map((t) => [t.id, assignedGood.filter((p) => p.teamId === t.id).length]));
  const assignedRest = rest.map((p) => {
    const min = Math.min(...counts.values());
    const eligible = teams.filter((t) => counts.get(t.id) === min);
    const chosen = eligible[Math.floor(Math.random() * eligible.length)];
    counts.set(chosen.id, (counts.get(chosen.id) ?? 0) + 1);
    return { ...p, teamId: chosen.id };
  });
  return [...assignedGood, ...assignedRest];
}

function assignSeeded(players: Player[], teams: Team[]): Player[] {
  const groups = new Map<number, Player[]>();
  for (const p of players) {
    if (!groups.has(p.seed)) groups.set(p.seed, []);
    groups.get(p.seed)!.push(p);
  }

  const counts = new Map(teams.map((t) => [t.id, 0]));
  const result: Player[] = [];
  const orderedSeeds = [...groups.keys()].sort((a, b) => (a === 0 ? 1 : b === 0 ? -1 : a - b));

  for (const seed of orderedSeeds) {
    const group = shuffle(groups.get(seed)!);
    group.forEach((p) => {
      const min = Math.min(...counts.values());
      const eligible = teams.filter((t) => counts.get(t.id) === min);
      const chosen = eligible[Math.floor(Math.random() * eligible.length)];
      counts.set(chosen.id, (counts.get(chosen.id) ?? 0) + 1);
      result.push({ ...p, teamId: chosen.id });
    });
  }
  return result;
}

function nameSizeClass(name: string) {
  if (name.length >= 11) return "nameLong";
  if (name.length >= 8) return "nameMedium";
  return "";
}

function Avatar({ player, large = false }: { player: Player; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(()=>setFailed(false),[player.avatar]);
  return (
    <div className={`avatar ${large ? "avatarLarge" : ""}`}>
      {!failed && player.avatar && !player.avatar.includes("/avatars/") && !player.avatar.includes("/brand/") ? (
        <img src={player.avatar} alt="" onError={() => setFailed(true)} />
      ) : (
        <span>{player.name.slice(0, 1).toUpperCase()}</span>
      )}
    </div>
  );
}

export default function Home({roster}) {
  const scope = "aq-r2-"+window.aqHost+"-";
  const freshPlayers = () => roster.map(p=>({...p}));
  const [stage, setStage] = useState<"home" | "setup" | "game" | "display" | "finished" | "archive" | "archiveResult">("home");
  const [gameName, setGameName] = useState("Nowa wiedzówka");
  const [players, setPlayers] = useState<Player[]>(freshPlayers());
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamCount, setTeamCount] = useState(4);
  const [gameFormat, setGameFormat] = useState<"teams" | "individual">("teams");
  const [mode, setMode] = useState<"random" | "good" | "seed">("random");
  const [tab, setTab] = useState<"game" | "edit">("game");
  const [history, setHistory] = useState<ScoreEntry[]>([]);
  const [archive, setArchive] = useState<ArchivedGame[]>([]);
  const [archiveFilter, setArchiveFilter] = useState<"active" | "deleted" | "all">("active");
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const [selectedArchive, setSelectedArchive] = useState<ArchivedGame | null>(null);
  const [isProjectorWindow, setIsProjectorWindow] = useState(false);
  const [scorePulseTeamId, setScorePulseTeamId] = useState<string | null>(null);
  const [liveCode, setLiveCode] = useState("");
  const [liveSyncState, setLiveSyncState] = useState<"idle" | "syncing" | "ok" | "error">("idle");
  const [liveCopied, setLiveCopied] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const projector = params.get("display") === "1";
    setIsProjectorWindow(projector);

    const saved = localStorage.getItem(scope+"state");
    if (saved) {
      try {
        const data = JSON.parse(saved);

        // Widok rzutnika jest dozwolony wyłącznie pod ?display=1.
        // Stary błędnie zapisany stage="display" nie może przejąć panelu prowadzącego.
        const restoredStage =
          projector
            ? "display"
            : data.stage === "display"
              ? (data.teams?.length ? "game" : "home")
              : data.stage ?? "home";

        setStage(restoredStage);
        setGameName(data.gameName ?? "Nowa wiedzówka");
        setPlayers(data.players?.map(p=>({...p,avatar:roster.find(r=>r.id===p.id)?.avatar||""})) ?? freshPlayers());
        setTeams(data.teams ?? []);
        setTeamCount(data.teamCount ?? 4);
        setGameFormat(data.gameFormat ?? "teams");
        setMode(data.mode ?? "random");
        setHistory(data.history ?? []);
        setLiveCode(data.liveCode ?? "");
      } catch {}
    } else if (projector) {
      setStage("display");
    }

    const savedArchive = localStorage.getItem(scope+"archive");
    if (savedArchive) {
      try {
        setArchive(JSON.parse(savedArchive));
      } catch {}
    }

    if (projector) {
      const savedDisplay = localStorage.getItem(scope+"display");
      if (savedDisplay) {
        try {
          const data = JSON.parse(savedDisplay);
          setGameName(data.gameName ?? "Nowa wiedzówka");
          setPlayers(data.players?.map(p=>({...p,avatar:roster.find(r=>r.id===p.id)?.avatar||""})) ?? freshPlayers());
          setTeams(data.teams ?? []);
          setStage(data.stage === "finished" ? "finished" : "display");
        } catch {}
      }
    }

    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;

    // Okno rzutnika jest tylko odbiornikiem i nie może nadpisywać panelu prowadzącego.
    if (!isProjectorWindow) {
      localStorage.setItem(scope+"state", JSON.stringify({
        stage, gameName, players, teams, teamCount, gameFormat, mode, history, liveCode
      }));
      localStorage.setItem(scope+"display", JSON.stringify({
        gameName, players, teams, stage
      }));
    }
  }, [stage, gameName, players, teams, teamCount, gameFormat, mode, history, liveCode, loaded, isProjectorWindow]);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(scope+"archive", JSON.stringify(archive));
  }, [archive, loaded]);

  useEffect(() => {
    if (stage === "archive" && loaded && !isProjectorWindow) {
      void fetchRemoteArchive();
    }
  }, [stage, loaded, isProjectorWindow]);

  useEffect(() => {
    if (!loaded || isProjectorWindow || !liveCode || teams.length === 0 || stage !== "game") return;

    setLiveSyncState("syncing");
    const timer = window.setTimeout(async () => {
      try {
        const response = await gameApi("/api/live", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: liveCode,
            gameName,
            status: "active",
            teams,
            players,
          }),
        });

        if (!response.ok) throw new Error("Nie udało się wysłać wyniku live.");
        setLiveSyncState("ok");
      } catch {
        setLiveSyncState("error");
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [loaded, isProjectorWindow, liveCode, gameName, teams, players, stage]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === scope+"display" && isProjectorWindow && e.newValue) {
        const d = JSON.parse(e.newValue);
        setGameName(d.gameName);
        setPlayers(d.players);
        setTeams(d.teams);
        setStage(d.stage === "finished" ? "finished" : "display");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [isProjectorWindow]);



  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => a.name.localeCompare(b.name, "pl", { sensitivity: "base" })),
    [players]
  );
  const presentPlayers = useMemo(() => players.filter((p) => p.present), [players]);
  const rankedTeams = useMemo(() => [...teams].sort((a, b) => b.score - a.score), [teams]);
  const visibleArchive = useMemo(() => archive.filter((game) => {
    if (archiveFilter === "all") return true;
    if (archiveFilter === "deleted") return Boolean(game.deleted);
    return !game.deleted;
  }), [archive, archiveFilter]);
  const reservePlayers = useMemo(
    () => [...players.filter((p) => p.teamId === null)].sort((a, b) => a.name.localeCompare(b.name, "pl", { sensitivity: "base" })),
    [players]
  );
  const largestTeamSize = useMemo(
    () => Math.max(0, ...teams.map((t) => players.filter((p) => p.teamId === t.id).length)),
    [teams, players]
  );
  const displayDensity =
    largestTeamSize <= 4 ? "density-xl" :
    largestTeamSize <= 6 ? "density-lg" :
    largestTeamSize <= 8 ? "density-md" : "density-sm";

  const fetchRemoteArchive = async () => {
    setArchiveLoading(true);
    setArchiveError("");

    try {
      const response = await gameApi("/api/results", { cache: "no-store" });
      if (!response.ok) throw new Error("Nie udało się pobrać wyników.");

      const payload = await response.json();
      const games = Array.isArray(payload.results) ? payload.results as ArchivedGame[] : [];
      const combined = [...archive.filter(a=>pending(a.id) && !games.some(g=>g.id===a.id)),...games]; setArchive(combined);
      localStorage.setItem(scope+"archive", JSON.stringify(combined));
    } catch (error) {
      setArchiveError(error instanceof Error ? error.message : "Nie udało się pobrać wyników.");
    } finally {
      setArchiveLoading(false);
    }
  };

  const createTeams = () => {
    const active = presentPlayers.map((p) => ({ ...p, teamId: null, captain: false, inactive: false }));

    if (gameFormat === "individual") {
      const individualTeams: Team[] = active.map((player) => ({
        id: `player-${player.id}`,
        name: player.name,
        score: 0,
      }));
      const assigned = active.map((player) => ({ ...player, teamId: `player-${player.id}` }));
      const merged = players.map((p) => assigned.find((x) => x.id === p.id) ?? { ...p, teamId: null });
      setTeams(individualTeams);
      setPlayers(merged);
    } else {
      const newTeams: Team[] = Array.from({ length: teamCount }, (_, i) => ({
        id: `team-${i + 1}`,
        name: teamNames[i] ?? `Drużyna ${i + 1}`,
        score: 0,
      }));

      let assigned: Player[] = [];
      if (mode === "good") assigned = assignGood(active, newTeams);
      else if (mode === "seed") assigned = assignSeeded(active, newTeams);
      else assigned = distributeBalanced(shuffle(active), newTeams);

      const merged = players.map((p) => assigned.find((x) => x.id === p.id) ?? { ...p, teamId: null });
      setTeams(newTeams);
      setPlayers(merged);
    }

    setHistory([]);
    setLiveCode(createLiveCode());
    setLiveSyncState("syncing");
    setStage("game");
  };

  const score = (teamId: string, delta: number) => {
    const team = teams.find((t) => t.id === teamId);
    if (!team) return;
    setTeams((prev) => prev.map((t) => t.id === teamId ? { ...t, score: t.score + delta } : t));
    setHistory((prev) => [{
      id: crypto.randomUUID(),
      teamId: team.id,
      teamName: team.name,
      delta,
      createdAt: new Date().toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }),
    }, ...prev].slice(0, 18));

    setScorePulseTeamId(team.id);
    window.setTimeout(() => {
      setScorePulseTeamId((current) => current === team.id ? null : current);
    }, 320);
  };


  const undoLastScore = () => {
    const last = history[0];
    if (!last) return;

    setTeams((prev) => prev.map((team) =>
      team.id === last.teamId || (!last.teamId && team.name === last.teamName)
        ? { ...team, score: team.score - last.delta }
        : team
    ));
    setHistory((prev) => prev.slice(1));
  };

  const downloadResultsTxt = (game: ArchivedGame) => {
    const sorted = [...game.teams].sort((a, b) => b.score - a.score);
    const lines: string[] = [
      game.name,
      `Zakończono: ${new Date(game.finishedAt).toLocaleString("pl-PL")}`,
      "",
      "WYNIKI",
      "======",
      ...sorted.flatMap((team, index) => {
        const members = game.players
          .filter((player) => player.teamId === team.id)
          .map((player) => `${player.name}${player.captain ? " (kapitan)" : ""}`)
          .join(", ");

        return [
          `${index + 1}. ${team.name} — ${team.score} pkt`,
          `   Skład: ${members || "brak"}`,
          "",
        ];
      }),
    ];

    const safeName = game.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .toLowerCase() || "wyniki";

    const blob = new Blob([lines.join("\r\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeName}_wyniki.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const getLiveUrl = () => {
    if (typeof window === "undefined" || !liveCode) return "";
    return `${window.location.origin}${window.location.pathname}?live=${liveCode}`;
  };

  const copyLiveLink = async () => {
    const url = getLiveUrl();
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      setLiveCopied(true);
      window.setTimeout(() => setLiveCopied(false), 1800);
    } catch {
      window.prompt("Skopiuj link do podglądu:", url);
    }
  };

  const closeLiveGame = async (code: string) => {
    if (!code) return;
    try {
      await gameApi(`/api/live/${code}`, { method: "DELETE" });
    } catch {}
  };

  const finishGame = async () => {
    if (!confirm("Zakończyć, zapisać wyniki i pokazać ekran końcowy?")) return;

    const finishedAt = new Date().toISOString();
    const snapshot: ArchivedGame = {
      id: crypto.randomUUID(),
      name: gameName,
      createdAt: new Date().toISOString(),
      finishedAt,
      teams: teams.map((team) => ({ ...team })),
      players: players.map((player) => ({ ...player })),
      history: history.map((entry) => ({ ...entry })),
      deleted: false,
      deletedAt: null,
    };

    if (liveCode) {
      try {
        await gameApi("/api/live", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: liveCode,
            gameName,
            status: "finished",
            teams: snapshot.teams,
            players: snapshot.players,
            finishedAt,
          }),
        });
      } catch {}
    }

    setArchive((prev) => [snapshot, ...prev]);
    setSelectedArchive(snapshot);
    setStage("finished");
    localStorage.setItem(scope+"display", JSON.stringify({
      gameName,
      players,
      teams,
      stage: "finished"
    }));

    try {
      markPending(snapshot.id,true);
      const response = await gameApi("/api/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(snapshot),
      });

      if(response.ok)markPending(snapshot.id,false);
      if (!response.ok) {
        throw new Error("Wynik pozostał zapisany lokalnie, ale nie dotarł do wspólnej bazy.");
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Nie udało się wysłać wyniku do wspólnej bazy.");
    }
  };

  const openArchivedGame = (game: ArchivedGame) => {
    setSelectedArchive(game);
    setStage("archiveResult");
  };

  const deleteArchivedGame = async (gameId: string) => {
    if (!confirm("Oznaczyć te wyniki jako usunięte? Dane pozostaną w centrali.")) return;

    try {
      const response = await gameApi(`/api/results/${gameId}`, { method: "PATCH" });
      if (!response.ok) throw new Error("Nie udało się oznaczyć wyniku jako usuniętego.");

      const deletedAt = new Date().toISOString();
      setArchive((prev) => prev.map((game) =>
        game.id === gameId ? { ...game, deleted: true, deletedAt } : game
      ));
    } catch (error) {
      alert(error instanceof Error ? error.message : "Nie udało się usunąć wyniku.");
    }
  };

  const purgeDeletedResults = async () => {
    const deletedCount = archive.filter((game) => game.deleted).length;

    if (deletedCount === 0) {
      alert("Nie ma wyników oznaczonych jako usunięte.");
      return;
    }

    if (!confirm(`Trwale usunąć ${deletedCount} wyników oznaczonych jako usunięte? Tej operacji nie można cofnąć.`)) {
      return;
    }

    try {
      const response = await gameApi("/api/results?scope=deleted", { method: "DELETE" });
      if (!response.ok) throw new Error("Nie udało się wyczyścić usuniętych wyników.");

      setArchive((prev) => prev.filter((game) => !game.deleted));
      setArchiveFilter("active");
      localStorage.setItem(
        scope+"archive",
        JSON.stringify(archive.filter((game) => !game.deleted))
      );
    } catch (error) {
      alert(error instanceof Error ? error.message : "Nie udało się wyczyścić usuniętych wyników.");
    }
  };

  const resetEntireDatabase = async () => {
    if (!confirm("UWAGA: usunąć WSZYSTKIE wyniki ze wspólnej bazy?")) return;
    if (!confirm("Drugie potwierdzenie: znikną także aktywne wyniki i podglądy telefoniczne. Kontynuować?")) return;

    const phrase = window.prompt('Trzecie potwierdzenie: wpisz dokładnie "USUWAM WSZYSTKO"');
    if (phrase !== "USUWAM WSZYSTKO") {
      alert("Reset anulowany — wpisano nieprawidłowe potwierdzenie.");
      return;
    }

    try {
      const response = await gameApi("/api/results?scope=all", { method: "DELETE" });
      if (!response.ok) throw new Error("Nie udało się zresetować bazy.");

      setArchive([]);
      setSelectedArchive(null);
      setArchiveFilter("active");
      localStorage.removeItem(scope+"archive");
      alert("Baza wyników została wyczyszczona.");
    } catch (error) {
      alert(error instanceof Error ? error.message : "Nie udało się zresetować bazy.");
    }
  };

  const openDisplay = () => {
    localStorage.setItem(scope+"display", JSON.stringify({ gameName, players, teams, stage: "display" }));
    window.open(`${window.location.origin}${window.location.pathname}?display=1`, "_blank", "noopener,noreferrer");
  };

  const addEmptyTeam = () => {
    setTeams((prev) => [
      ...prev,
      {
        id: `team-${crypto.randomUUID()}`,
        name: `Drużyna ${prev.length + 1}`,
        score: 0,
      },
    ]);
  };

  const movePlayer = (playerId: string, teamId: string | null) => {
    setPlayers((prev) => prev.map((player) =>
      player.id === playerId
        ? {
            ...player,
            teamId,
            present: teamId ? true : player.present,
            captain: teamId ? player.captain : false,
            inactive: teamId ? player.inactive : false,
          }
        : player
    ));
  };

  const goHome = () => {
    setSelectedArchive(null);
    setStage("home");
  };

  const startNewGame = () => {
    setGameName("Nowa wiedzówka");
    setPlayers(freshPlayers());
    setTeams([]);
    setTeamCount(4);
    setGameFormat("teams");
    setMode("random");
    setHistory([]);
    setSelectedArchive(null);
    setLiveCode("");
    setLiveSyncState("idle");
    setTab("game");
    setStage("setup");
  };

  const removeTeam = (teamId: string) => {
    const team = teams.find((item) => item.id === teamId);
    if (!team) return;

    const memberCount = players.filter((player) => player.teamId === teamId).length;
    const message = memberCount > 0
      ? `Usunąć ${team.name}? ${memberCount} graczy trafi na Ławkę Rezerwowych.`
      : `Usunąć pustą drużynę ${team.name}?`;

    if (!confirm(message)) return;
    setPlayers((prev) => prev.map((player) => player.teamId === teamId ? { ...player, teamId: null, captain: false } : player));
    setTeams((prev) => prev.filter((item) => item.id !== teamId));
  };

  const resetAll = () => {
    if (!confirm("Usunąć bieżącą grę i zacząć od nowa?")) return;
    if (liveCode && stage === "game") void closeLiveGame(liveCode);
    localStorage.removeItem(scope+"state");
    setStage("home");
    setGameName("Nowa wiedzówka");
    setPlayers(freshPlayers());
    setTeams([]);
    setHistory([]);
    setSelectedArchive(null);
    setLiveCode("");
    setLiveSyncState("idle");
  };

  if (!loaded) return null;

  if (stage === "finished" || stage === "archiveResult") {
    const resultGame: ArchivedGame = selectedArchive ?? {
      id: "current",
      name: gameName,
      createdAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      teams,
      players,
      history,
    };
    const resultTeams = [...resultGame.teams].sort((a, b) => b.score - a.score);
    const first = resultTeams[0];
    const second = resultTeams[1];
    const third = resultTeams[2];
    const remaining = resultTeams.slice(3);

    const resultPlayers = (teamId: string) =>
      resultGame.players.filter((player) => player.teamId === teamId);

    return (
      <main className="resultsPage">
        <header className="resultsHeader">
          <div>
            <div className="eyebrow">WYNIKI KOŃCOWE</div>
            <h1>{resultGame.name}</h1>
          </div>
          {!isProjectorWindow && (
            <div className="resultsActions">
              <button className="ghost" onClick={goHome}>Menu główne</button>
              <button className="secondary" onClick={() => setStage("archive")}>Wyniki wiedzówek</button>
              <button className="secondary" onClick={() => downloadResultsTxt(resultGame)}>Pobierz TXT</button>
              <button className="primary" onClick={startNewGame}>Nowa wiedzówka</button>
            </div>
          )}
        </header>

        {first ? (
          <section className="podium">
            <article className="winnerCard">
              <div className="podiumPlace gold">1</div>
              <div className="winnerCopy">
                <span className="podiumLabel">ZWYCIĘZCY</span>
                <h2>{first.name}</h2>
                <strong>{first.score} pkt</strong>
              </div>
              <div className="winnerPlayers">
                {resultPlayers(first.id).map((player) => (
                  <div className="podiumPlayer podiumPlayerLarge" key={player.id}>
                    <Avatar player={player} large />
                    <span className={`playerName ${nameSizeClass(player.name)}`}>{player.name}</span>
                    {player.captain && <b className="captain">★</b>}
                  </div>
                ))}
              </div>
            </article>

            <div className="podiumSideRow">
              {second && (
                <article className="podiumSideCard">
                  <div className="podiumPlace silver">2</div>
                  <div className="podiumSideHeader">
                    <h2>{second.name}</h2>
                    <strong>{second.score} pkt</strong>
                  </div>
                  <div className="podiumSidePlayers">
                    {resultPlayers(second.id).map((player) => (
                      <div className="podiumPlayer" key={player.id}>
                        <Avatar player={player} />
                        <span className={`playerName ${nameSizeClass(player.name)}`}>{player.name}</span>
                      </div>
                    ))}
                  </div>
                </article>
              )}

              {third && (
                <article className="podiumSideCard">
                  <div className="podiumPlace bronze">3</div>
                  <div className="podiumSideHeader">
                    <h2>{third.name}</h2>
                    <strong>{third.score} pkt</strong>
                  </div>
                  <div className="podiumSidePlayers">
                    {resultPlayers(third.id).map((player) => (
                      <div className="podiumPlayer" key={player.id}>
                        <Avatar player={player} />
                        <span className={`playerName ${nameSizeClass(player.name)}`}>{player.name}</span>
                      </div>
                    ))}
                  </div>
                </article>
              )}
            </div>

            {remaining.length > 0 && (
              <div className="remainingResults">
                {remaining.map((team, index) => (
                  <article className="remainingResult" key={team.id}>
                    <span className="remainingPlace">{index + 4}</span>
                    <div className="remainingMain">
                      <h3>{team.name}</h3>
                      <div className="remainingPlayers">
                        {resultPlayers(team.id).map((player) => (
                          <span key={player.id}>{player.name}</span>
                        ))}
                      </div>
                    </div>
                    <strong>{team.score} pkt</strong>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          <p className="muted">Brak zapisanych wyników.</p>
        )}
      </main>
    );
  }

  if (stage === "display") {
    return (
      <main className={`displayPage teams-${teams.length} ${displayDensity} ${gameFormat === "individual" ? "displayIndividual" : ""}`}>
        <header className="displayHeader">
          <div>
            <div className="eyebrow">WYNIKI NA ŻYWO</div>
            <h1>{gameName}</h1>
          </div>
          <div className="displayLiveTools">
            {liveCode && <div className="displayPhoneCode">Telefon: <strong>{liveCode}</strong></div>}
            <div className="livePill">LIVE</div>
          </div>
        </header>
        <section className={gameFormat === "individual" ? "individualDisplayGrid" : "displayGrid"}>
          {rankedTeams.map((team, index) => {
            const individualPlayer = gameFormat === "individual"
              ? players.find((player) => player.teamId === team.id)
              : null;

            if (gameFormat === "individual") {
              return (
                <article
                  className={`individualDisplayCard ${index === 0 ? "leader" : ""} ${individualPlayer?.inactive ? "inactive" : ""} ${scorePulseTeamId === team.id ? "scorePulse" : ""}`}
                  key={team.id}
                >
                  <span className="individualDisplayRank">#{index + 1}</span>
                  {individualPlayer && <Avatar player={individualPlayer} large />}
                  <h2 title={team.name}>{team.name}</h2>
                  <div className="displayScore">{team.score}</div>
                </article>
              );
            }

            return (
              <article className={`displayTeam ${index === 0 ? "leader" : ""} ${scorePulseTeamId === team.id ? "scorePulse" : ""}`} key={team.id}>
                <div className="displayTeamTop">
                  <div className="teamTitleWrap">
                    <span className="place">#{index + 1}</span>
                    <h2 title={team.name}>{team.name}</h2>
                  </div>
                  <div className="displayScore">{team.score}</div>
                </div>
                <div className="displayPlayers">
                  {players.filter((p) => p.teamId === team.id).map((p) => (
                    <div className={`displayPlayer ${p.inactive ? "inactive" : ""}`} key={p.id} title={p.name}>
                      <Avatar player={p} large />
                      <span className={`playerName ${nameSizeClass(p.name)}`}>{p.name}</span>
                      {p.captain && <b className="captain">★</b>}
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </section>
      </main>
    );
  }

  if (stage === "home") {
    return (
      <main className="counter-home"><div className="over">AniQuiz / Konkursy</div><h1>Licznik punktów</h1>
   <div className="counter-menu"><section><div className="over">01 · Prowadzenie</div><h2>Nowa gra</h2><p>Wybierz uczestników i tryb gry. Możesz wylosować drużyny lub przyznawać punkty indywidualnie.</p>
   <button className="primary" onClick={startNewGame}>Utwórz nową grę</button></section>
   <section><div className="over">02 · Archiwum</div><h2>Wyniki konkursów</h2><p>Wyszukaj zakończoną grę i sprawdź jej klasyfikację oraz skład drużyn.</p>
   <button className="secondary" onClick={()=>setStage("archive")}>Wyniki wiedzówek</button></section></div>
   <form className="spectator"><h2>Obserwuj rozgrywkę</h2><input placeholder="Kod gry" aria-label="Kod gry" name="live" required pattern="[a-zA-Z0-9]{6,12}"/><button className="secondary">Oglądaj na żywo</button></form>
   </main>
    );
  }


  if (stage === "archive") {
    return (
      <main className="archivePage">
        <header className="archiveHeader">
          <div>
            <div className="eyebrow">LICZNIK PUNKTÓW</div>
            <h1>Wyniki wiedzówek</h1>
            <p>Wspólne archiwum zakończonych atrakcji ze wszystkich komputerów prowadzących.</p>
          </div>
          <button className="secondary" onClick={() => setStage("home")}>Wróć</button>
        </header>

        <div className="archiveFilterBar">
          <button className={archiveFilter === "active" ? "active" : ""} onClick={() => setArchiveFilter("active")}>Aktywne</button>
          <button className={archiveFilter === "deleted" ? "active" : ""} onClick={() => setArchiveFilter("deleted")}>Usunięte</button>
          <button className={archiveFilter === "all" ? "active" : ""} onClick={() => setArchiveFilter("all")}>Wszystkie</button>
          <button className="ghost" onClick={() => void fetchRemoteArchive()}>Odśwież</button>
        </div>

        {archiveError && <div className="archiveNotice error">{archiveError}</div>}
        {archiveLoading ? (
          <section className="emptyArchive"><h2>Pobieranie wyników…</h2></section>
        ) : visibleArchive.length === 0 ? (
          <section className="emptyArchive">
            <h2>Brak zapisanych wyników</h2>
            <p>Zakończ pierwszą wiedzówkę, a jej wyniki pojawią się tutaj.</p>
            <button className="primary" onClick={startNewGame}>Utwórz nową grę</button>
          </section>
        ) : (
          <section className="archiveGrid">
            {visibleArchive.map((game) => {
              const winner = [...game.teams].sort((a, b) => b.score - a.score)[0];
              return (
                <article className={`archiveCard ${game.deleted ? "archiveCardDeleted" : ""}`} key={game.id}>
                  <div className="archiveCardTop">
                    <div>
                      <span className="archiveDate">
                        {new Date(game.finishedAt).toLocaleString("pl-PL", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <h2>{game.name}</h2>
                    </div>
                    <div className="archiveBadges">
                      {game.deleted && <span className="archiveDeletedBadge">USUNIĘTA</span>}
                      <span className="archiveTeamsCount">{game.teams.length} druż.</span>
                    </div>
                  </div>

                  {winner && (
                    <div className="archiveWinner">
                      <span>Zwycięzcy</span>
                      <strong>{winner.name}</strong>
                      <b>{winner.score} pkt</b>
                    </div>
                  )}

                  <div className="archiveActions">
                    <button className="primary" onClick={() => openArchivedGame(game)}>Zobacz wyniki</button>
                    <button className="secondary" onClick={() => downloadResultsTxt(game)}>Pobierz TXT</button>
                    {!game.deleted && <button className="ghost" onClick={() => void deleteArchivedGame(game.id)}>Usuń</button>}
                  </div>
                </article>
              );
            })}
          </section>
        )}

        <details className="archiveMaintenance">
          <summary>⚙ Narzędzia porządkowe</summary>
          <div className="archiveMaintenanceBody">
            <p>Te opcje są celowo oddzielone od zwykłej nawigacji.</p>
            <button className="maintenanceButton" title="Trwale usuń wyniki oznaczone jako usunięte" onClick={() => void purgeDeletedResults()}>
              <span>🗑</span><b>Wyczyść usunięte</b>
            </button>
            <button className="maintenanceButton maintenanceDanger" title="Trwale wyczyść całą bazę" onClick={() => void resetEntireDatabase()}>
              <span>☢</span><b>Reset całej bazy</b>
            </button>
          </div>
        </details>
      </main>
    );
  }

  if (stage === "setup") {
    return (
      <main className="appShell setupShell">
        <header className="topbar">
          <div>
            <div className="eyebrow">KREATOR GRY</div>
            <h1>Przygotuj drużyny</h1>
          </div>
          <button className="ghost" onClick={() => setStage("home")}>Wróć</button>
        </header>

        <section className="setupGrid">
          <article className="panel">
            <h2>1. Nazwa gry</h2>
            <input className="textInput" value={gameName} onChange={(e) => setGameName(e.target.value)} />
          </article>

          <article className="panel playerPanel">
            <h2>2. Uczestnicy</h2>
            <div className="toolbar">
              <button className="secondary" onClick={() => setPlayers((p) => p.map((x) => ({ ...x, present: true })))}>Zaznacz wszystkich</button>
              <button className="secondary" onClick={() => setPlayers((p) => p.map((x) => ({ ...x, present: false })))}>Odznacz wszystkich</button>
              <span className="counter">{presentPlayers.length}/{players.length} obecnych</span>
            </div>
            <div className="playerGrid">
              {sortedPlayers.map((p) => (
                <div className={`playerCard ${p.present ? "selected" : ""}`} key={p.id}>
                  <button className="playerMain" onClick={() => setPlayers((prev) => prev.map((x) => x.id === p.id ? { ...x, present: !x.present } : x))}>
                    <Avatar player={p} />
                    <span className={`playerName ${nameSizeClass(p.name)}`}>{p.name}</span>
                  </button>
                  <div className="playerOptions">
                    <label className="check">
                      <input type="checkbox" checked={p.good} onChange={() => setPlayers((prev) => prev.map((x) => x.id === p.id ? { ...x, good: !x.good } : x))} />
                      Dobry jest
                    </label>
                    <select value={p.seed} onChange={(e) => setPlayers((prev) => prev.map((x) => x.id === p.id ? { ...x, seed: Number(e.target.value) } : x))}>
                      <option value={0}>Bez seedu</option>
                      <option value={1}>Seed 1</option>
                      <option value={2}>Seed 2</option>
                      <option value={3}>Seed 3</option>
                      <option value={4}>Seed 4</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="panel compactSetup formatSetup">
            <h2>3. Rodzaj rozgrywki</h2>
            <div className="formatGrid">
              <button className={gameFormat === "teams" ? "mode active" : "mode"} onClick={() => setGameFormat("teams")}>
                <b>Drużynowa</b><span>Losowanie uczestników do zespołów.</span>
              </button>
              <button className={gameFormat === "individual" ? "mode active" : "mode"} onClick={() => setGameFormat("individual")}>
                <b>Indywidualna</b><span>Każdy gracz zdobywa punkty osobno.</span>
              </button>
            </div>
          </article>

          {gameFormat === "teams" && <article className="panel compactSetup">
            <h2>4. Liczba drużyn</h2>
            <div className="numberRow">
              <button onClick={() => setTeamCount((n) => Math.max(2, n - 1))}>−</button>
              <strong>{teamCount}</strong>
              <button onClick={() => setTeamCount((n) => Math.min(8, n + 1))}>+</button>
            </div>
            <p className="muted">Podział: {Array.from({ length: teamCount }, (_, i) => Math.floor(presentPlayers.length / teamCount) + (i < presentPlayers.length % teamCount ? 1 : 0)).join(" / ")}</p>
          </article>}

          {gameFormat === "teams" && <article className="panel compactSetup">
            <h2>5. Tryb losowania</h2>
            <div className="modeGrid">
              <button className={mode === "random" ? "mode active" : "mode"} onClick={() => setMode("random")}>
                <b>Losowo</b><span>Równy podział.</span>
              </button>
              <button className={mode === "good" ? "mode active" : "mode"} onClick={() => setMode("good")}>
                <b>Dobry jest</b><span>Rozdziela wyróżnionych.</span>
              </button>
              <button className={mode === "seed" ? "mode active" : "mode"} onClick={() => setMode("seed")}>
                <b>Seeding</b><span>Podział koszykami.</span>
              </button>
            </div>
          </article>}
        </section>

        <footer className="stickyFooter">
          <div><b>{presentPlayers.length}</b> graczy · {gameFormat === "individual" ? <b>tryb indywidualny</b> : <><b>{teamCount}</b> drużyn</>}</div>
          <button className="primary" disabled={gameFormat === "teams" ? presentPlayers.length < teamCount : presentPlayers.length < 1} onClick={createTeams}>
            {gameFormat === "individual" ? "Rozpocznij grę indywidualną" : "Losuj drużyny"}
          </button>
        </footer>
      </main>
    );
  }

  return (
    <main className="appShell hostShell">
      <header className="topbar hostTopbar">
        <div>
          <div className="eyebrow">PANEL PROWADZĄCEGO</div>
          <h1>{gameName}</h1>
        </div>
        <div className="topActions">
          {liveCode && (
            <div className="phoneLiveBox">
              <div className="phoneLiveMeta">
                <span>Podgląd na telefonie</span>
                <strong>{liveCode}</strong>
              </div>
              <button className="secondary" onClick={() => void copyLiveLink()}>
                {liveCopied ? "Skopiowano" : "Kopiuj link"}
              </button>
              <a
                className="secondary projectorLink"
                href={`?live=${liveCode}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Otwórz telefon
              </a>
              <span className={`syncDot sync-${liveSyncState}`} title={`Synchronizacja: ${liveSyncState}`} />
            </div>
          )}
          <a
            className="secondary projectorLink"
            href="?display=1"
            target="_blank"
            rel="noopener noreferrer"
          >
            Otwórz rzutnik
          </a>
          <button className="danger" onClick={finishGame}>Zakończ grę</button>
        </div>
      </header>

      <nav className="tabs">
        <button className={tab === "game" ? "active" : ""} onClick={() => setTab("game")}>Gra</button>
        <button className={tab === "edit" ? "active" : ""} onClick={() => setTab("edit")}>Edycja</button>
      </nav>

      {tab === "game" ? (
        gameFormat === "individual" ? (
          <section className="individualHostLayout">
            <div className="individualScoreGrid">
              {teams.map((team) => {
                const player = players.find((item) => item.teamId === team.id);
                const rank = rankedTeams.findIndex((rankedTeam) => rankedTeam.id === team.id) + 1;
                return (
                  <article className={`individualScoreCard ${rank === 1 ? "individualLeader" : ""} ${player?.inactive ? "inactive" : ""} ${scorePulseTeamId === team.id ? "scorePulse" : ""}`} key={team.id}>
                    <span className="individualRank">#{rank}</span>
                    {player && <Avatar player={player} />}
                    <b title={team.name}>{team.name}</b>
                    <strong>{team.score}</strong>
                    <div className="individualButtons">
                      <button className="minus" onClick={() => score(team.id, -1)}>−1</button>
                      <button className="plus" onClick={() => score(team.id, 1)}>+1</button>
                    </div>
                  </article>
                );
              })}
            </div>
            <aside className="hostHistory individualHistory">
              <div className="historyTitle">
                <h2>Historia</h2>
                <div className="historyActions">
                  <button className="secondary small" disabled={history.length === 0} onClick={undoLastScore}>Cofnij</button>
                  <button className="ghost small" onClick={() => setHistory([])}>Wyczyść</button>
                </div>
              </div>
              {history.length === 0 ? <p className="muted">Brak zmian.</p> : history.map((h) => (
                <div className="historyItem" key={h.id}>
                  <span>{h.createdAt}</span><b title={h.teamName}>{h.teamName}</b><strong className={h.delta < 0 ? "negative" : "positive"}>{h.delta > 0 ? `+${h.delta}` : h.delta}</strong>
                </div>
              ))}
            </aside>
          </section>
        ) : (
        <section className="hostGameLayout">
          <div className={`hostTeamGrid hostTeams-${teams.length}`}>
            {teams.map((team) => (
              <article className={`hostTeamCard ${scorePulseTeamId === team.id ? "scorePulse" : ""}`} key={team.id}>
                <div className="hostTeamHeader">
                  <h2 title={team.name}>{team.name}</h2>
                  <div className="hostScore">{team.score}</div>
                </div>

                <div className="hostPlayers">
                  {players.filter((p) => p.teamId === team.id).map((p) => (
                    <div className={`hostPlayer ${p.inactive ? "inactive" : ""}`} key={p.id} title={p.name}>
                      <Avatar player={p} />
                      <span className={`playerName ${nameSizeClass(p.name)}`}>{p.name}</span>
                      {p.captain && <b className="captain">★</b>}
                    </div>
                  ))}
                </div>

                <div className="hostScoreButtons">
                  <button className="minus" onClick={() => score(team.id, -1)}>−1</button>
                  <button className="plus" onClick={() => score(team.id, 1)}>+1</button>
                </div>
              </article>
            ))}
          </div>

          <aside className="hostHistory">
            <div className="historyTitle">
              <h2>Historia</h2>
              <div className="historyActions">
                <button className="secondary small" disabled={history.length === 0} onClick={undoLastScore}>Cofnij</button>
                <button className="ghost small" onClick={() => setHistory([])}>Wyczyść</button>
              </div>
            </div>
            {history.length === 0 ? <p className="muted">Brak zmian.</p> : history.map((h) => (
              <div className="historyItem" key={h.id}>
                <span>{h.createdAt}</span>
                <b title={h.teamName}>{h.teamName}</b>
                <strong className={h.delta < 0 ? "negative" : "positive"}>{h.delta > 0 ? `+${h.delta}` : h.delta}</strong>
              </div>
            ))}
          </aside>
        </section>
        )
      ) : (
        gameFormat === "individual" ? (
          <section className="individualEditLayout">
            <div className="individualEditHeader">
              <div><span className="eyebrow">TRYB INDYWIDUALNY</span><h2>Uczestnicy gry</h2></div>
              <span className="reserveCount">{teams.length}</span>
            </div>
            <div className="individualEditPlayers">
              {teams.map((team) => {
                const player = players.find((item) => item.teamId === team.id);
                if (!player) return null;
                return (
                  <div className="individualEditPlayer" key={player.id}>
                    <Avatar player={player} />
                    <b>{player.name}</b>
                    <button className={player.inactive ? "icon active" : "icon"} title="Wyszarz" onClick={() => setPlayers((prev) => prev.map((x) => x.id === player.id ? { ...x, inactive: !x.inactive } : x))}>◐</button>
                    <button className="icon deleteIcon" title="Przenieś na ławkę" onClick={() => { setPlayers((prev) => prev.map((x) => x.id === player.id ? { ...x, teamId: null } : x)); setTeams((prev) => prev.filter((x) => x.id !== team.id)); }}>🗑</button>
                  </div>
                );
              })}
            </div>
            <article className="reserveBench individualReserve">
              <div className="reserveHeader"><div><span className="eyebrow">NIEWYBRANI</span><h2>Ławka Rezerwowych</h2></div><span className="reserveCount">{reservePlayers.length}</span></div>
              <div className="reservePlayers">
                {reservePlayers.map((player) => (
                  <div className="reservePlayer" key={player.id}>
                    <Avatar player={player} /><b>{player.name}</b>
                    <button className="secondary" onClick={() => { const id=`player-${player.id}`; setTeams((prev) => [...prev, { id, name: player.name, score: 0 }]); setPlayers((prev) => prev.map((x) => x.id === player.id ? { ...x, teamId: id, inactive: false } : x)); }}>Dodaj</button>
                  </div>
                ))}
              </div>
            </article>
            <div className="editActions individualEditActions"><button className="danger" onClick={resetAll}>Usuń grę</button></div>
          </section>
        ) : (
        <section className={`editGrid editTeams-${teams.length}`}>
          {teams.map((team) => (
            <article className="editTeam" key={team.id}>
              <div className="editTeamTitle">
                <input value={team.name} onChange={(e) => setTeams((prev) => prev.map((t) => t.id === team.id ? { ...t, name: e.target.value } : t))} />
                <button className="teamDeleteButton" title="Usuń drużynę i przenieś graczy na ławkę" onClick={() => removeTeam(team.id)}>🗑</button>
              </div>
              <div className="editPlayers">
                {players.filter((p) => p.teamId === team.id).map((p) => (
                  <div className={`editPlayer ${p.inactive ? "inactive" : ""}`} key={p.id}>
                    <Avatar player={p} />
                    <div className="editPlayerInfo">
                      <b className={`playerName ${nameSizeClass(p.name)}`} title={p.name}>{p.name}</b>
                      <select value={p.teamId ?? ""} onChange={(e) => movePlayer(p.id, e.target.value || null)}>
                        <option value="">Ławka Rezerwowych</option>
                        {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </div>
                    <button className={p.captain ? "icon active" : "icon"} title="Kapitan" onClick={() => setPlayers((prev) => prev.map((x) => x.id === p.id ? { ...x, captain: !x.captain } : x))}>★</button>
                    <button className={p.inactive ? "icon active" : "icon"} title="Wyszarz" onClick={() => setPlayers((prev) => prev.map((x) => x.id === p.id ? { ...x, inactive: !x.inactive } : x))}>◐</button>
                  </div>
                ))}
              </div>
            </article>
          ))}
          <article className="reserveBench">
            <div className="reserveHeader">
              <div>
                <span className="eyebrow">NIEWYBRANI I OCZEKUJĄCY</span>
                <h2>Ławka Rezerwowych</h2>
              </div>
              <span className="reserveCount">{reservePlayers.length}</span>
            </div>

            {reservePlayers.length === 0 ? (
              <p className="muted">Wszyscy uczestnicy są już przypisani do drużyn.</p>
            ) : (
              <div className="reservePlayers">
                {reservePlayers.map((p) => (
                  <div className="reservePlayer" key={p.id}>
                    <Avatar player={p} />
                    <b className={`playerName ${nameSizeClass(p.name)}`} title={p.name}>{p.name}</b>
                    <select defaultValue="" onChange={(e) => {
                      if (!e.target.value) return;
                      movePlayer(p.id, e.target.value);
                    }}>
                      <option value="">Dodaj do drużyny…</option>
                      {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </article>

          <div className="editActions">
            <div className="editActionGroup">
              <button className="primary" onClick={addEmptyTeam}>+ Dodaj pustą drużynę</button>
              <button className="secondary" onClick={() => setStage("setup")}>Wróć do losowania</button>
            </div>
            <button className="danger" onClick={resetAll}>Usuń grę</button>
          </div>
        </section>
        )
      )}
    </main>
  );
}

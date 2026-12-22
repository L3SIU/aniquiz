"use client";

import { useEffect, useMemo, useState } from "react";
import {gameApi} from "./db";
import "./live.css";

type Player = {
  id: string;
  name: string;
  avatar: string;
  captain: boolean;
  inactive: boolean;
  teamId: string | null;
};

type Team = {
  id: string;
  name: string;
  score: number;
};

type LiveGame = {
  code: string;
  gameName: string;
  status: "active" | "finished";
  teams: Team[];
  players: Player[];
  updatedAt: string;
};

function MobileAvatar({ player }: { player: Player }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="mobileAvatar">
      {!failed && player.avatar && !player.avatar.includes("/avatars/") && !player.avatar.includes("/brand/") ? (
        <img src={player.avatar} alt="" onError={() => setFailed(true)} />
      ) : (
        <span>{player.name.slice(0, 1).toUpperCase()}</span>
      )}
    </div>
  );
}

export default function LiveGamePage() {
  const params = {code:new URLSearchParams(location.search).get("live")};
  const code = String(params.code ?? "").toUpperCase();
  const [game, setGame] = useState<LiveGame | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await gameApi(`/api/live/${encodeURIComponent(code)}`, {
          cache: "no-store",
        });

        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          throw new Error(payload.error ?? "Nie znaleziono gry.");
        }

        const payload = await response.json() as LiveGame;
        if (!cancelled) {
          setGame(payload);
          setError("");
          setLastUpdated(new Date());
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Nie udało się pobrać wyników.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    const timer = window.setInterval(() => void load(), 2000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [code]);

  const rankedTeams = useMemo(
    () => [...(game?.teams ?? [])].sort((a, b) => b.score - a.score),
    [game]
  );

  if (loading) {
    return <main className="mobileLiveState"><div className="mobileSpinner" /><p>Ładowanie wyników…</p></main>;
  }

  if (!game || error) {
    return (
      <main className="mobileLiveState">
        <div className="mobileErrorIcon">!</div>
        <h1>Brak podglądu</h1>
        <p>{error || "Ta gra nie jest już dostępna."}</p>
        <small>Kod: {code}</small>
      </main>
    );
  }

  return (
    <main className={`mobileLivePage ${game.status === "finished" ? "isFinished" : ""}`}>
      <header className="mobileLiveHeader">
        <div>
          <span className="mobileEyebrow">{game.status === "finished" ? "WYNIKI KOŃCOWE" : "WYNIKI NA ŻYWO"}</span>
          <h1>{game.gameName}</h1>
        </div>
        <div className="mobileLiveBadge">{game.status === "finished" ? "KONIEC" : "LIVE"}</div>
      </header>

      <div className="mobileCodeRow">
        <span>Kod gry</span>
        <strong>{game.code}</strong>
        {lastUpdated && <small>Aktualizacja {lastUpdated.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</small>}
      </div>

      <section className="mobileTeams">
        {rankedTeams.map((team, index) => (
          <article className={`mobileTeam ${index === 0 ? "mobileLeader" : ""}`} key={team.id}>
            <div className="mobileTeamTop">
              <span className="mobilePlace">{index + 1}</span>
              <h2>{team.name}</h2>
              <strong>{team.score}</strong>
            </div>

            <div className="mobilePlayers">
              {(game.players ?? []).filter((player) => player.teamId === team.id).map((player) => (
                <div className={`mobilePlayer ${player.inactive ? "inactive" : ""}`} key={player.id}>
                  <MobileAvatar player={player} />
                  <span>{player.name}</span>
                  {player.captain && <b>★</b>}
                </div>
              ))}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}

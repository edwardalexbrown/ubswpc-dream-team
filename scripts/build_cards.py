#!/usr/bin/env python3
"""Build normalised card pools, chemistry pairs, review exports, and data audit."""

from __future__ import annotations

import csv
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
RAW_PATH = DATA_DIR / "raw" / "bucs_play_raw.json"
CORR_PATH = DATA_DIR / "raw" / "corrections.json"

GK_PATH = DATA_DIR / "goalkeepers.json"
TOP3_PATH = DATA_DIR / "league_top3.json"
IMMORTALS_PATH = DATA_DIR / "immortals.json"
SPECIAL_CARDS_PATH = DATA_DIR / "special_cards.json"

CARDS_OUT = DATA_DIR / "cards.json"
CHEM_OUT = DATA_DIR / "chemistry.json"
REVIEW_GK_OUT = DATA_DIR / "review_goalkeepers.csv"
REVIEW_IMMORTALS_OUT = DATA_DIR / "review_immortals.md"
AUDIT_OUT = DATA_DIR / "audit_report.txt"

WELSH_CLUBS = {"Aberystwyth", "Cardiff", "Cardiff Met", "Swansea"}
DEVON_CLUBS = {"Plymouth", "Exeter", "Marjon"}
BATH_UWE_CLUBS = {"Bath", "UWE"}
CUP_KEYWORDS = ("championship", "trophy", "eusa")
PRE_ERAS = {"21-22", "22-23"}
POST_ERAS = {"23-24", "24-25", "25-26", "26-27"}
IN_PROGRESS_SEASONS = {"26-27"}
MIN_CAREER_APPS = 3
JOINT_CAPTAIN_SPECS = {
    ("23-24", "2nd"): {
        "players": ["Jacob Halperin", "Llewellyn Rogers"],
        "name": "Jacob & Llewellyn",
    },
}
GOALS_TOKEN_RE = re.compile(r"^(\d+)\s*x\s*Goals$", re.IGNORECASE)
OPP_SUFFIX_RE = re.compile(r"\s+(?:Men's|Women's|Open|Female)\s+\d+$")

STAT_META = {
    "gpg": {"bucket": "attack", "direction": "higher", "label": "Goals / Game"},
    "pctGamesScored": {"bucket": "attack", "direction": "higher", "label": "% of Games Scored In"},
    "bestGameGoals": {"bucket": "attack", "direction": "higher", "label": "Best Single Game (Goals)"},
    "bestSeasonGpg": {"bucket": "attack", "direction": "higher", "label": "Best Season (GPG)"},
    "scoringStreak": {"bucket": "attack", "direction": "higher", "label": "Longest Scoring Streak"},
    "gpgVsWelsh": {"bucket": "attack", "direction": "higher", "label": "GPG vs Welsh Unis"},
    "gpgVsDevon": {"bucket": "attack", "direction": "higher", "label": "GPG vs Devonian Unis"},
    "gpgVsBathUwe": {"bucket": "attack", "direction": "higher", "label": "GPG vs Bath & UWE"},
    "gpgInCup": {"bucket": "attack", "direction": "higher", "label": "GPG in Cup Games"},
    "gpgVsTop3": {"bucket": "attack", "direction": "higher", "label": "GPG vs Top-3 Teams"},
    "winRate": {"bucket": "defence", "direction": "higher", "label": "Win Rate (%)"},
    "awayWinRate": {"bucket": "defence", "direction": "higher", "label": "Away Win Rate (%)"},
    "concededPerGame": {"bucket": "defence", "direction": "lower", "label": "Team Goals Conceded / Game"},
    "cleanestGame": {"bucket": "defence", "direction": "lower", "label": "Cleanest Game (Goals Conceded)"},
    "goalDiffPerGame": {"bucket": "defence", "direction": "higher", "label": "Goal Difference / Game"},
    "biggestWinMargin": {"bucket": "defence", "direction": "higher", "label": "Biggest Win Margin"},
    "appearances": {"bucket": "defence", "direction": "higher", "label": "Appearances"},
    "appsPerSeason": {"bucket": "defence", "direction": "higher", "label": "Appearances / Season"},
    "cupApps": {"bucket": "defence", "direction": "higher", "label": "Cup / Knockout Appearances"},
    "teammatesCount": {"bucket": "defence", "direction": "higher", "label": "Teammates Played With"},
}


def load_json(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def write_json(path: Path, data: dict, compact: bool = False) -> None:
    kwargs = {"separators": (",", ":")} if compact else {"indent": 2}
    with path.open("w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, allow_nan=False, **kwargs)
        f.write("\n")


def ensure_template(path: Path, template: dict) -> dict:
    if path.exists():
        return load_json(path)
    write_json(path, template)
    return template


def make_normaliser(aliases_raw: dict[str, str]):
    aliases = {re.sub(r"\s+", " ", k.strip()).lower(): re.sub(r"\s+", " ", v.strip()).lower()
               for k, v in aliases_raw.items()}

    def norm_key(name: str) -> str:
        k = re.sub(r"\s+", " ", name.strip()).lower()
        return aliases.get(k, k)

    return norm_key


def to_player_id(key: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", key).strip("-")


def resolve_display_name(key: str, disp_map: dict[str, str], variants: Counter) -> str:
    if key in disp_map:
        return disp_map[key]
    titled = [(count, name) for name, count in variants.items() if name != name.lower()]
    if titled:
        return max(titled)[1]
    if variants:
        return max((count, name) for name, count in variants.items())[1].title()
    return key.title()


def parse_raw_goals(player_entry: dict) -> tuple[int, bool]:
    """Return (goals, was_deduped) handling BUCS 22-23 duplicated statsRaw rows."""
    tokens = [
        t.strip()
        for t in player_entry.get("statsRaw", [])
        if GOALS_TOKEN_RE.match(t.strip())
    ]
    if len(tokens) > 1 and len(set(tokens)) == 1:
        val = int(GOALS_TOKEN_RE.match(tokens[0]).group(1))
        return val, True
    return int(player_entry.get("stats", {}).get("Goals", 0) or 0), False


def parse_matches(raw: dict, corr: dict, norm_key, top3_divs: dict[str, list[str]]):
    corr_sheets = {s["fixtureId"]: s for s in corr.get("sheets", [])}
    name_variants: defaultdict[str, Counter] = defaultdict(Counter)
    matches: list[dict] = []
    league_keys: set[str] = set()
    audit_counts = Counter()

    for season_key, season_data in raw.get("seasons", {}).items():
        if season_key == "19-20":
            audit_counts["skipped_19_20"] += sum(
                len(tv.get("fixtures", [])) for tv in season_data.get("teams", {}).values()
            )
            continue

        for team_key, tv in season_data.get("teams", {}).items():
            tid = tv.get("teamId", "")
            tname = tv.get("name", "")
            gender = "Female" if team_key.startswith("w") else "Open"

            for fx in tv.get("fixtures", []):
                fid = fx["fixtureId"]
                lt = fx.get("listText", "")
                rb = fx.get("resultBreakdown") or ""
                if "walkover" in f"{lt} {rb}".lower():
                    audit_counts["walkovers"] += 1
                    continue

                home = fx.get("home", "")
                away = fx.get("away", "")
                m_rb = re.match(
                    rf"^Result breakdown {re.escape(home)} (\d+) {re.escape(away)} (\d+)$",
                    rb,
                )
                if not m_rb:
                    audit_counts["unplayed_or_void"] += 1
                    continue

                hs, as_ = int(m_rb.group(1)), int(m_rb.group(2))
                is_home = (home == tname) or ("bristol" in home.lower())
                bs, os_ = (hs, as_) if is_home else (as_, hs)
                opponent = away if is_home else home
                opp_club = OPP_SUFFIX_RE.sub("", opponent).strip()
                comp = fx.get("competition", "")
                is_cup = any(kw in comp.lower() for kw in CUP_KEYWORDS)
                if not is_cup and comp:
                    league_keys.add(f"{season_key}|{comp}")

                top3_list = {c.strip().lower() for c in top3_divs.get(f"{season_key}|{comp}", [])}
                is_top3 = opp_club.lower() in top3_list

                players: dict[str, int] = {}
                src = "none"
                fx_deduped = False

                if fid in corr_sheets:
                    src = "corr"
                    audit_counts["corr_sheets_used"] += 1
                    for p in corr_sheets[fid].get("players", []):
                        k = norm_key(p["name"])
                        name_variants[k][p["name"].strip()] += 1
                        players[k] = players.get(k, 0) + int(p.get("goals", 0) or 0)
                else:
                    target_side = "home" if is_home else "away"
                    for sh in fx.get("sheets", []):
                        if sh.get("participantId") == tid or sh.get("side") == target_side:
                            src = "raw"
                            for p in sh.get("players", []):
                                k = norm_key(p["name"])
                                name_variants[k][p["name"].strip()] += 1
                                g, deduped = parse_raw_goals(p)
                                if deduped:
                                    fx_deduped = True
                                players[k] = players.get(k, 0) + g
                            break

                if fx_deduped:
                    audit_counts["doubled_statsraw_fixed"] += 1

                gsum = sum(players.values())
                has_scorers = bool(players) and (gsum > 0 or bs == 0)
                if players and gsum > 0 and gsum != bs:
                    audit_counts["goal_mismatches"] += 1
                if not players:
                    audit_counts["missing_bristol_sheet"] += 1

                matches.append({
                    "season": season_key,
                    "team": team_key,
                    "gender": gender,
                    "fid": fid,
                    "date": fx.get("date", ""),
                    "is_home": is_home,
                    "opponent": opponent,
                    "opp_club": opp_club,
                    "comp": comp,
                    "is_cup": is_cup,
                    "is_welsh": opp_club in WELSH_CLUBS,
                    "is_devon": opp_club in DEVON_CLUBS,
                    "is_bath_uwe": opp_club in BATH_UWE_CLUBS,
                    "is_top3": is_top3,
                    "bs": bs,
                    "os": os_,
                    "players": players,
                    "has_scorers": has_scorers,
                    "eusa": False,
                    "src": src,
                })

    for es in corr.get("extraSeasons", []):
        sk = es["seasonKey"]
        for m in es.get("matches", []):
            players = {}
            for p in m.get("players", []):
                k = norm_key(p["name"])
                name_variants[k][p["name"].strip()] += 1
                players[k] = players.get(k, 0) + int(p.get("goals", 0) or 0)
            matches.append({
                "season": sk,
                "team": m["team"],
                "gender": "Open",
                "fid": m["fixtureId"],
                "date": m.get("date", ""),
                "is_home": bool(m.get("home", False)),
                "opponent": m["opponent"],
                "opp_club": m["opponent"],
                "comp": m.get("competition", ""),
                "is_cup": True,
                "is_welsh": False,
                "is_devon": False,
                "is_bath_uwe": False,
                "is_top3": False,
                "bs": int(m["bs"]),
                "os": int(m["os"]),
                "players": players,
                "has_scorers": bool(players),
                "eusa": True,
                "src": "eusa",
            })

    matches.sort(key=lambda m: (m["date"], m["fid"]))
    return matches, name_variants, league_keys, audit_counts


def resolve_captains(raw: dict, corr: dict, norm_key) -> dict[tuple[str, str], list[str]]:
    not_cap = {norm_key(n) for n in corr.get("notCaptains", [])}
    overrides = corr.get("captains", {})
    result: dict[tuple[str, str], list[str]] = {}

    for sk, sdata in raw.get("seasons", {}).items():
        if sk == "19-20":
            continue
        for tk, tv in sdata.get("teams", {}).items():
            ckey = f"{sk}|{tk}"
            if ckey in overrides:
                result[(sk, tk)] = [norm_key(n) for n in overrides[ckey]]
            else:
                result[(sk, tk)] = [
                    norm_key(c["name"])
                    for c in tv.get("captains", [])
                    if norm_key(c["name"]) not in not_cap
                ]

    for es in corr.get("extraSeasons", []):
        sk = es["seasonKey"]
        for tk in es.get("teams", {}):
            ckey = f"{sk}|{tk}"
            if ckey in overrides:
                result[(sk, tk)] = [norm_key(n) for n in overrides[ckey]]

    return result


def compute_rate_stats(player_key: str, scope_matches: list[dict]) -> tuple[dict, int]:
    """Compute card-scoped normalised rate stats over scope_matches."""
    apps = len(scope_matches)
    wins = sum(1 for m in scope_matches if m["bs"] > m["os"])
    # EUSA 2023 was played at a neutral venue (home/away flags represent cap colour only).
    away_ms = [m for m in scope_matches if not m["is_home"] and not m["eusa"]]
    away_wins = sum(1 for m in away_ms if m["bs"] > m["os"])
    total_conceded = sum(m["os"] for m in scope_matches)
    gd_total = sum(m["bs"] - m["os"] for m in scope_matches)

    scorer_ms = [m for m in scope_matches if m["has_scorers"]]
    s_apps = len(scorer_ms)
    gpg = round(sum(m["players"][player_key] for m in scorer_ms) / s_apps, 2) if s_apps > 0 else None
    pct_scored = (
        round(100.0 * sum(1 for m in scorer_ms if m["players"][player_key] >= 1) / s_apps, 1)
        if s_apps > 0
        else None
    )

    rate_stats = {
        "gpg": gpg,
        "pctGamesScored": pct_scored,
        "winRate": round(100.0 * wins / apps, 1),
        "awayWinRate": round(100.0 * away_wins / len(away_ms), 1) if away_ms else None,
        "concededPerGame": round(total_conceded / apps, 2),
        "goalDiffPerGame": round(gd_total / apps, 2),
    }
    return rate_stats, s_apps


def compute_shared_career_stats(
    player_key: str,
    bucs_matches: list[dict],
    best_season_gpg_override: float | None = None,
) -> dict:
    """Compute shared career-wide volume and record stats strictly from regular BUCS matches."""
    apps = len(bucs_matches)
    cleanest = min(m["os"] for m in bucs_matches)
    win_margins = [m["bs"] - m["os"] for m in bucs_matches if m["bs"] > m["os"]]
    active_seasons = len({(m["season"], m["team"]) for m in bucs_matches})
    cup_apps = sum(1 for m in bucs_matches if m["is_cup"])
    teammates = {
        pk
        for m in bucs_matches
        for pk in m["players"]
        if pk != player_key
    }

    scorer_ms = [m for m in bucs_matches if m["has_scorers"]]
    s_apps = len(scorer_ms)
    career_gpg = best_game = streak = gpg_welsh = gpg_devon = gpg_bath_uwe = gpg_cup = gpg_top3 = None

    if s_apps > 0:
        goals_list = [m["players"][player_key] for m in scorer_ms]
        career_gpg = round(sum(goals_list) / s_apps, 2)
        best_game = max(goals_list)

        cur = best_streak = 0
        for g in goals_list:
            cur = cur + 1 if g >= 1 else 0
            if cur > best_streak:
                best_streak = cur
        streak = best_streak

        welsh_ms = [m for m in scorer_ms if m["is_welsh"]]
        if welsh_ms:
            gpg_welsh = round(sum(m["players"][player_key] for m in welsh_ms) / len(welsh_ms), 2)

        devon_ms = [m for m in scorer_ms if m["is_devon"]]
        if devon_ms:
            gpg_devon = round(sum(m["players"][player_key] for m in devon_ms) / len(devon_ms), 2)

        bath_uwe_ms = [m for m in scorer_ms if m["is_bath_uwe"]]
        if bath_uwe_ms:
            gpg_bath_uwe = round(sum(m["players"][player_key] for m in bath_uwe_ms) / len(bath_uwe_ms), 2)

        cup_ms = [m for m in scorer_ms if m["is_cup"]]
        if cup_ms:
            gpg_cup = round(sum(m["players"][player_key] for m in cup_ms) / len(cup_ms), 2)

        top3_ms = [m for m in scorer_ms if m["is_top3"]]
        if top3_ms:
            gpg_top3 = round(sum(m["players"][player_key] for m in top3_ms) / len(top3_ms), 2)

    best_season_gpg = best_season_gpg_override if best_season_gpg_override is not None else career_gpg

    return {
        "bestGameGoals": best_game,
        "bestSeasonGpg": best_season_gpg,
        "scoringStreak": streak,
        "gpgVsWelsh": gpg_welsh,
        "gpgVsDevon": gpg_devon,
        "gpgVsBathUwe": gpg_bath_uwe,
        "gpgInCup": gpg_cup,
        "gpgVsTop3": gpg_top3,
        "cleanestGame": cleanest,
        "biggestWinMargin": max(win_margins) if win_margins else None,
        "appearances": apps,
        "appsPerSeason": round(apps / active_seasons, 2) if active_seasons > 1 else float(apps),
        "cupApps": cup_apps,
        "teammatesCount": len(teammates),
    }


def compute_stats(
    player_key: str,
    scope_matches: list[dict],
    best_season_gpg_override: float | None = None,
) -> tuple[dict, int]:
    """Combine rate stats and shared stats for ad-hoc scopes (used by review reports)."""
    rate_stats, s_apps = compute_rate_stats(player_key, scope_matches)
    shared_stats = compute_shared_career_stats(player_key, scope_matches, best_season_gpg_override)
    combined = {**shared_stats, **rate_stats}
    ordered = {k: combined[k] for k in STAT_META if k in combined}
    return ordered, s_apps


def build_card(
    card_id: str,
    player_key: str,
    name: str,
    gender: str,
    card_type: str,
    season: str,
    team: str,
    scope_matches: list[dict],
    shared_stats: dict,
    gk_keys: set[str],
    hybrid_gk_keys: set[str],
    positions: dict[str, str],
    is_captain: bool = False,
    seasons: list[str] | None = None,
    extra: dict | None = None,
    away_win_rate_fallback: float | None = None,
) -> dict:
    pid = to_player_id(player_key)
    rate_stats, s_apps = compute_rate_stats(player_key, scope_matches)
    if rate_stats["awayWinRate"] is None and away_win_rate_fallback is not None:
        rate_stats["awayWinRate"] = away_win_rate_fallback
    merged = {**shared_stats, **rate_stats}
    stats = {k: merged[k] for k in STAT_META}
    apps = len(scope_matches)
    is_hybrid = player_key in hybrid_gk_keys or pid in hybrid_gk_keys
    is_gk = (player_key in gk_keys or pid in gk_keys) or is_hybrid
    pos = (
        positions.get(pid)
        or positions.get(player_key)
        or ("GK/Outfield" if is_hybrid else ("GK" if is_gk else ""))
    )
    tier_map = {
        "career": "Career",
        "prime": "Prime",
        "eusa": "EUSA",
        "captain": "Talisman",
        "immortal": "Immortal",
        "debut": "Debut",
        "hattrick": "Hattrick Hero",
        "ironman": "Iron Man",
        "fresher": "Fresher",
        "anchor": "Anchor",
        "wall": "Wall",
    }
    if seasons is not None:
        card_seasons = list(seasons)
    elif card_type == "career" or season in ("Career", "All"):
        card_seasons = sorted({m["season"] for m in scope_matches})
    else:
        card_seasons = [season]

    card = {
        "id": card_id,
        "playerId": pid,
        "name": name,
        "gender": gender,
        "type": card_type,
        "tier": tier_map.get(card_type, card_type.title()),
        "season": season,
        "seasons": card_seasons,
        "team": team,
        "isGK": is_gk,
        "isHybridGK": is_hybrid,
        "position": pos,
        "isCaptainCard": is_captain,
        "apps": apps,
        "scorerApps": s_apps,
        "scorerCoverage": round(s_apps / apps, 3) if apps else 0.0,
        "stats": stats,
    }
    if extra:
        card.update(extra)
    return card


def write_review_gk_csv(
    eligible: list[str],
    display_names: dict[str, str],
    player_matches: dict[str, list[dict]],
    player_genders: dict[str, Counter],
    gk_keys: set[str],
    hybrid_gk_keys: set[str],
    positions: dict[str, str],
) -> None:
    rows = []
    for k in eligible:
        pid = to_player_id(k)
        ms = player_matches[k]
        apps = len(ms)
        s_ms = [m for m in ms if m["has_scorers"]]
        s_apps = len(s_ms)
        goals = sum(m["players"][k] for m in s_ms)
        gpg = round(goals / s_apps, 2) if s_apps else ""
        gender = "Female" if player_genders[k]["Female"] > player_genders[k]["Open"] else "Open"
        teams = "/".join(sorted({m["team"] for m in ms}))
        seasons = "/".join(sorted({m["season"] for m in ms}))
        likely = (s_apps >= 3 and goals == 0) or (s_apps >= 5 and isinstance(gpg, float) and gpg <= 0.15)
        if k in hybrid_gk_keys or pid in hybrid_gk_keys:
            is_gk = "HYBRID"
        elif k in gk_keys or pid in gk_keys:
            is_gk = "Y"
        else:
            is_gk = ""
        pos = positions.get(pid) or positions.get(k) or ("GK/Outfield" if is_gk == "HYBRID" else ("GK" if is_gk == "Y" else ""))
        rows.append({
            "player_id": pid,
            "name": display_names[k],
            "gender": gender,
            "teams": teams,
            "seasons": seasons,
            "apps": apps,
            "scorer_apps": s_apps,
            "goals": goals,
            "gpg": gpg,
            "likely_gk": "Y" if likely else "",
            "is_gk": is_gk,
            "position": pos,
        })

    rows.sort(key=lambda r: (r["likely_gk"] != "Y", r["gender"], -r["apps"], r["name"]))
    fields = [
        "player_id", "name", "gender", "teams", "seasons",
        "apps", "scorer_apps", "goals", "gpg", "likely_gk", "is_gk", "position",
    ]
    with REVIEW_GK_OUT.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def write_review_immortals_md(
    matches: list[dict],
    cards: list[dict],
    display_names: dict[str, str],
    eligible_set: set[str],
    gk_keys: set[str],
    hybrid_gk_keys: set[str],
    skipped_low_scorer_seasons: list[tuple[str, str]],
) -> None:
    st_matches: defaultdict[tuple[str, str], list[dict]] = defaultdict(list)
    for m in matches:
        st_matches[(m["season"], m["team"])].append(m)

    skipped_st_set = set(skipped_low_scorer_seasons)
    completed_sts = sorted(
        (sk, tk)
        for (sk, tk), ms in st_matches.items()
        if sk not in IN_PROGRESS_SEASONS
        and (sk, tk) not in skipped_st_set
        and any(m["players"] for m in ms)
    )
    all_gks = gk_keys | hybrid_gk_keys

    def player_best_hauls(ms: list[dict]) -> list[tuple]:
        best: dict[str, tuple] = {}
        for m in ms:
            if not m["has_scorers"]:
                continue
            for pk, g in m["players"].items():
                if pk not in eligible_set or g < 1:
                    continue
                entry = (g, m["bs"] - m["os"], m["date"], m["opponent"], f"{m['bs']}-{m['os']}", m["is_cup"], pk)
                if pk not in best or entry[:2] > best[pk][:2]:
                    best[pk] = entry
        return sorted(best.values(), reverse=True)

    # Build temporary per-team-season player stats (>=50% of available sheets) for the Immortal review sheet
    leader_seasons: defaultdict[str, list[str]] = defaultdict(list)
    season_cards_map: dict[tuple[str, str], list[dict]] = {}
    for st in completed_sts:
        sk, tk = st
        ms = st_matches[st]
        sheeted = [m for m in ms if m["players"]]
        avail = len(sheeted)
        st_p_apps: defaultdict[str, list[dict]] = defaultdict(list)
        for m in sheeted:
            for pk in m["players"]:
                if pk in eligible_set:
                    st_p_apps[pk].append(m)
        sc_list: list[dict] = []
        for pk, p_ms in sorted(st_p_apps.items()):
            if len(p_ms) * 2 < avail:
                continue
            pid = to_player_id(pk)
            st_stats, s_apps = compute_stats(pk, p_ms)
            sc_list.append({
                "name": display_names[pk],
                "isGK": pk in all_gks or pid in all_gks,
                "apps": len(p_ms),
                "scorerApps": s_apps,
                "stats": st_stats,
            })
        season_cards_map[st] = sc_list
        if sc_list:
            top_g = max(sc_list, key=lambda c: (c["stats"]["gpg"] or -1, c["apps"]))
            leader_seasons[top_g["name"]].append(f"{sk} {tk}")

    def cross_tag(name: str, cur_st: str) -> str:
        others = [s for s in leader_seasons.get(name, []) if s != cur_st]
        return f" *(also strong in: {', '.join(others)})*" if others else ""

    lines = [
        "# Immortal Cards — Creative Multi-Category Catalogue (Completed Seasons)",
        "",
        "**Rules:** Max **1 Immortal card per player** across the entire game. Target **2 Immortals per completed qualifying team-season + 1 Cup Immortal per 1s season** (`26-27` excluded). Special Captain cards are separate and do **not** count toward the 2.",
        "**Incremental workflow:** Add approved entries to `data/immortals.json` under `\"approved\": [...]` anytime while developing and re-run `scripts/build_cards.py` — zero game-code changes needed.",
        "",
        "## Section A — Completed Qualifying Team-Seasons (14 Seasons = 28 Immortal Slots)",
    ]

    for sk, tk in completed_sts:
        ms = st_matches[(sk, tk)]
        sc_list = season_cards_map[(sk, tk)]
        gender = ms[0]["gender"]
        st_label = f"{sk} {tk}"
        hauls = player_best_hauls(ms)
        lines.append(f"\n### {st_label} ({gender}, {len(ms)} matches)")

        shown: set[str] = set()
        # 1. Single-Game Haul
        if hauls:
            h = hauls[0]
            nm = display_names[h[6]]
            shown.add(nm)
            lines.append(f"- **Single-Game Haul:** **{nm}** — {h[0]}g ({h[2]} vs {h[3]}, {h[4]}){cross_tag(nm, st_label)}")

        # 2. Scoring Streak
        if sc_list:
            st_cand = sorted(sc_list, key=lambda c: (c["stats"]["scoringStreak"] or -1, c["stats"]["gpg"] or -1, c["apps"]), reverse=True)
            pick = next((c for c in st_cand if c["name"] not in shown and (c["stats"]["scoringStreak"] or 0) >= 3), st_cand[0])
            if (pick["stats"]["scoringStreak"] or 0) >= 2:
                shown.add(pick["name"])
                lines.append(f"- **Scoring Streak:** **{pick['name']}** — {pick['stats']['scoringStreak']}-game streak ({pick['stats']['gpg']} GPG){cross_tag(pick['name'], st_label)}")

        # 3. Season Scoring Leader (GPG with >=4 scorer apps)
        gpg_pool = [c for c in sc_list if c["scorerApps"] >= 4 and (c["stats"]["gpg"] or 0) > 0]
        if gpg_pool:
            gpg_pool.sort(key=lambda c: (c["stats"]["gpg"], c["apps"]), reverse=True)
            pick = next((c for c in gpg_pool if c["name"] not in shown), gpg_pool[0])
            shown.add(pick["name"])
            lines.append(f"- **Season GPG Leader:** **{pick['name']}** — {pick['stats']['gpg']} GPG across {pick['scorerApps']} scorer apps{cross_tag(pick['name'], st_label)}")

        # 4. Unbeaten / Win-Rate Leader
        if sc_list:
            win_pool = sorted(sc_list, key=lambda c: (c["stats"]["winRate"], c["apps"], c["stats"]["goalDiffPerGame"]), reverse=True)
            pick = next((c for c in win_pool if c["name"] not in shown), win_pool[0])
            shown.add(pick["name"])
            lines.append(f"- **Win-Rate / Unbeaten Run:** **{pick['name']}** — {pick['stats']['winRate']}% win rate ({pick['apps']} apps, GD {pick['stats']['goalDiffPerGame']:+}/g){cross_tag(pick['name'], st_label)}")

        # 5. Goal-Diff Dynamo
        if sc_list:
            gd_pool = sorted(sc_list, key=lambda c: (c["stats"]["goalDiffPerGame"], c["apps"]), reverse=True)
            pick = next((c for c in gd_pool if c["name"] not in shown), gd_pool[0])
            if pick["stats"]["goalDiffPerGame"] > 0:
                shown.add(pick["name"])
                lines.append(f"- **Goal-Diff Dynamo:** **{pick['name']}** — {pick['stats']['goalDiffPerGame']:+} GD/g ({pick['apps']} apps){cross_tag(pick['name'], st_label)}")

        # 6. Defensive Wall / GK Shutout
        gks = sorted([c for c in sc_list if c["isGK"]], key=lambda c: (c["stats"]["concededPerGame"], -c["apps"]))
        if gks:
            gk = gks[0]
            lines.append(f"- **GK / Defensive Wall:** **{gk['name']}** — {gk['stats']['concededPerGame']} conceded/g, cleanest {gk['stats']['cleanestGame']} ({gk['apps']} apps)")
        if sc_list:
            def_pool = sorted([c for c in sc_list if not c["isGK"]], key=lambda c: (c["stats"]["concededPerGame"], -c["apps"]))
            if def_pool:
                d = next((c for c in def_pool if c["name"] not in shown), def_pool[0])
                lines.append(f"- **Outfield Stopper:** **{d['name']}** — {d['stats']['concededPerGame']} team conceded/g, cleanest {d['stats']['cleanestGame']} ({d['apps']} apps)")

        # 7. Club Folklore (known manual highlights)
        if (sk, tk) == ("23-24", "2nd"):
            lines.append("- **Club Folklore:** **Matthew Oldcorn & Ciaran Collins** — half each in goal (`2023-12-06` vs Cardiff Met Men's 1, `3-50` Men's National Trophy)")
        elif (sk, tk) == ("25-26", "1st"):
            lines.append("- **Club Folklore:** **Conor Egan** — stepped into goal for `11-11` home draw (`2025-10-29` vs Exeter Open 1, Zac Downer absent)")

        caps = [c for c in cards if c["type"] == "captain" and (c["season"], c["team"]) == (sk, tk)]
        if caps:
            cap_str = ", ".join(f"{c['name']} ({c['stats']['winRate']}% W)" for c in caps)
            lines.append(f"- *Separate Captain Card (does NOT count toward the 2):* {cap_str}")

    lines += ["", "## Section B — 1s Cup Slots (8 Completed Seasons = 8 Slots)"]
    ones_sts = [(sk, tk) for sk, tk in completed_sts if tk in ("1st", "w1st") and sk != "EUSA 2023"]
    for sk, tk in ones_sts:
        cup_ms = [m for m in st_matches[(sk, tk)] if m["is_cup"]]
        lines.append(f"\n### {sk} {tk} Cup ({len(cup_ms)} match{'es' if len(cup_ms) > 1 else ''})")
        for cm in cup_ms:
            top_sc = sorted([(g, display_names[pk]) for pk, g in cm["players"].items() if cm["has_scorers"] and g > 0], reverse=True)
            gk_on = [display_names[pk] for pk in sorted(cm["players"]) if pk in all_gks or to_player_id(pk) in all_gks]
            sc_str = ", ".join(f"{nm} ({g}g)" for g, nm in top_sc[:4]) if top_sc else "No scorers recorded on BUCS Play — manual pick"
            gk_str = ", ".join(gk_on) if gk_on else "No tagged GK"
            lines.append(f"- {cm['date']} vs {cm['opponent']} (**{cm['bs']}-{cm['os']}**, {cm['comp']}) | Scorers: {sc_str} | GK: {gk_str}")

    REVIEW_IMMORTALS_OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")


def build_audit_report(
    matches: list[dict],
    cards: list[dict],
    chem_meta: dict,
    total_raw_players: int,
    eligible_players: list[str],
    player_genders: dict[str, Counter],
    audit_counts: Counter,
    skipped_low_scorer_seasons: list[tuple[str, str]],
    uncovered_gk_seasons: list[tuple[str, str, int, int, list[dict]]],
    no_ded_gk_seasons: list[tuple[str, str]],
    display_names: dict[str, str],
) -> str:
    lines: list[str] = []
    lines.append("=" * 72)
    lines.append("UBSWPC DREAM TEAM — STAGE 0b DATA COVERAGE & BALANCE REPORT")
    lines.append("=" * 72)

    lines.append("\n1. DATASET TOTALS & DATA QUALITY")
    lines.append(f"  Qualifying played matches : {len(matches)} (2021/22-2026/27 + EUSA 2023; 2026/27 in progress)")
    lines.append(f"  Skipped 19-20 fixtures    : {audit_counts['skipped_19_20']} (partial COVID season)")
    lines.append(f"  Walkovers / void-unplayed : {audit_counts['walkovers']} walkovers, {audit_counts['unplayed_or_void']} void/unplayed")
    lines.append(f"  Correction sheets applied : {audit_counts['corr_sheets_used']} / {len(matches)}")
    lines.append(f"  22-23 doubled-goals fixed : {audit_counts['doubled_statsraw_fixed']} fixtures auto-deduplicated")
    lines.append(f"  Missing Bristol sheets    : {audit_counts['missing_bristol_sheet']} played matches")
    lines.append(f"  Goal-sum mismatches       : {audit_counts['goal_mismatches']} sheeted matches (retained, raw BUCS discrepancy)")
    skipped_str = ", ".join(f"{sk} {tk}" for sk, tk in skipped_low_scorer_seasons) or "None"
    lines.append(f"  Low-scorer seasons skipped: {skipped_str} (<50% scoring data; no Prime/Talisman cards; non-scorer apps excluded from GPG)")
    elig_open = sum(1 for k in eligible_players if player_genders[k]["Open"] >= player_genders[k]["Female"])
    elig_fem = len(eligible_players) - elig_open
    lines.append(f"  Players                   : {total_raw_players} unique -> {len(eligible_players)} eligible (>={MIN_CAREER_APPS} apps: {elig_open} Open, {elig_fem} Female)")

    lines.append("\n2. OPEN VS FEMALE COVERAGE & CARD POOL SUMMARY")
    lines.append(
        f"  {'Group':<10} {'Matches':>7} {'Sheets':>7} {'Scorers':>8} {'Scorer%':>8} {'Players':>8} "
        f"{'Career':>7} {'Prime':>7} {'Talisman':>8} {'EUSA':>5} {'Immort':>6} {'Spec5':>6} {'Total':>6}"
    )
    special_types = {"debut", "hattrick", "ironman", "fresher", "anchor", "wall"}
    for g in ("Open", "Female"):
        gm = [m for m in matches if m["gender"] == g]
        sht = sum(1 for m in gm if m["players"])
        sc = sum(1 for m in gm if m["has_scorers"])
        gc = [c for c in cards if c["gender"] == g]
        p_cnt = elig_open if g == "Open" else elig_fem
        lines.append(
            f"  {g:<10} {len(gm):>7} {sht:>7} {sc:>8} {100*sc/len(gm):>7.1f}% {p_cnt:>8} "
            f"{sum(c['type']=='career' for c in gc):>7} {sum(c['type']=='prime' for c in gc):>7} "
            f"{sum(c['type']=='captain' for c in gc):>8} "
            f"{sum(c['type']=='eusa' for c in gc):>5} {sum(c['type']=='immortal' for c in gc):>6} "
            f"{sum(c['type'] in special_types for c in gc):>6} {len(gc):>6}"
        )
    all_sht = sum(1 for m in matches if m["players"])
    all_sc = sum(1 for m in matches if m["has_scorers"])
    lines.append(
        f"  {'TOTAL':<10} {len(matches):>7} {all_sht:>7} {all_sc:>8} {100*all_sc/len(matches):>7.1f}% {len(eligible_players):>8} "
        f"{sum(c['type']=='career' for c in cards):>7} {sum(c['type']=='prime' for c in cards):>7} "
        f"{sum(c['type']=='captain' for c in cards):>8} "
        f"{sum(c['type']=='eusa' for c in cards):>5} {sum(c['type']=='immortal' for c in cards):>6} "
        f"{sum(c['type'] in special_types for c in cards):>6} {len(cards):>6}"
    )

    lines.append("\n3. PRE-2023/24 (21-22..22-23) VS POST-2023/24 (23-24..26-27) BUCS COVERAGE")
    lines.append(f"  {'Era & Gender':<22} {'Matches':>7} {'Sheets':>7} {'Scorers':>8} {'Sheet%':>8} {'Scorer%':>8}")
    for label, s_set in [("Pre-23/24", PRE_ERAS), ("Post-23/24", POST_ERAS)]:
        for g in ("Open", "Female"):
            sub = [m for m in matches if not m["eusa"] and m["season"] in s_set and m["gender"] == g]
            sht = sum(1 for m in sub if m["players"])
            sc = sum(1 for m in sub if m["has_scorers"])
            lines.append(f"  {f'{label} {g}':<22} {len(sub):>7} {sht:>7} {sc:>8} {100*sht/len(sub):>7.1f}% {100*sc/len(sub):>7.1f}%")

    lines.append("\n4. SEASON x TEAM COVERAGE MATRIX")
    lines.append(f"  {'Season':<10} {'Team':<5} {'Gender':<7} {'Played':>6} {'Sheet':>6} {'Scorers':>7} {'Scorer%':>8}")
    by_st: defaultdict[tuple[str, str], list[dict]] = defaultdict(list)
    for m in matches:
        by_st[(m["season"], m["team"])].append(m)
    for (sk, tk) in sorted(by_st.keys()):
        sub = by_st[(sk, tk)]
        sht = sum(1 for m in sub if m["players"])
        sc = sum(1 for m in sub if m["has_scorers"])
        g = sub[0]["gender"]
        lines.append(f"  {sk:<10} {tk:<5} {g:<7} {len(sub):>6} {sht:>6} {sc:>7} {100*sc/len(sub):>7.1f}%")

    lines.append("\n5. STAT CATEGORY ELIGIBILITY (% NON-NULL CARDS — ANTI-DUD READINESS)")
    lines.append(
        f"  {'Stat Key':<18} {'Bucket':<8} {'Career Open':>11} {'Career Fem':>10} "
        f"{'Prime Open':>10} {'Prime Fem':>10}"
    )
    for skey, meta in STAT_META.items():
        vals = []
        for ctype in ("career", "prime"):
            for g in ("Open", "Female"):
                sub = [c for c in cards if c["type"] == ctype and c["gender"] == g]
                pct = (100.0 * sum(1 for c in sub if c["stats"].get(skey) is not None) / len(sub)) if sub else 0.0
                vals.append(f"{pct:5.1f}%")
        lines.append(
            f"  {skey:<18} {meta['bucket']:<8} {vals[0]:>11} {vals[1]:>10} "
            f"{vals[2]:>10} {vals[3]:>10}"
        )
    lines.append("  Note: All Defence/Team/Longevity stats (except awayWinRate on short runs/EUSA) have 100% coverage across eras.")
    lines.append("  Note: gpgVsTop3 is 0% until data/league_top3.json is populated from league-table screenshots.")

    lines.append("\n6. CHEMISTRY PAIRS SUMMARY")
    lines.append(f"  Eligible pairs (>0 shared): {chem_meta['totalPairs']} (Open: {chem_meta['openPairs']}, Female: {chem_meta['femalePairs']}, Cross: {chem_meta['crossPairs']})")
    lines.append(f"  GK Perfect Link (5+ shared): {chem_meta['pairs5Plus']} pairs")

    lines.append("\n7. UNCOVERED GK MATCHES (>2 IN A SEASON ONLY)")
    rot_str = ", ".join(f"{sk} {tk}" for sk, tk in no_ded_gk_seasons)
    if rot_str:
        lines.append(f"  Rotated-GK seasons ignored: {rot_str}")
    if not uncovered_gk_seasons:
        lines.append("  None — every team-season has <=2 uncovered matches.")
    else:
        for sk, tk, unc_cnt, tot_cnt, unc_ms in uncovered_gk_seasons:
            lines.append(f"  {sk} {tk}: {unc_cnt}/{tot_cnt} sheeted matches without a tagged GK:")
            for m in unc_ms:
                zero_g = ", ".join(display_names[k] for k in sorted(m["players"]) if m["players"][k] == 0)
                lines.append(f"    - {m['date']} vs {m['opponent']} ({m['bs']}-{m['os']}, scorers={m['has_scorers']}) | 0-goal: {zero_g}")

    eusa_ms = [m for m in matches if m["eusa"]]
    eusa_home = sum(1 for m in eusa_ms if m["is_home"])
    eusa_away = len(eusa_ms) - eusa_home
    lines.append("\n8. EUSA 2023 VS BUCS STAT ISOLATION AUDIT")
    lines.append(
        f"  EUSA 2023 matches ({len(eusa_ms)}: {eusa_home} white-cap / {eusa_away} blue-cap, neutral venue in Hungary) "
        f"are isolated to standalone EUSA cards (awayWinRate falls back to BUCS career awayWinRate since EUSA was neutral-venue)."
    )
    lines.append(
        "  Regular Career/Prime rates & shared career-wide stats exclude EUSA matches (preventing awayWinRate, winRate, "
        "gpg, scoringStreak, and cupApps distortion)."
    )
    lines.append(
        "  Career.seasons & chemistry.json retain 'EUSA 2023' for 3-season Prime qualification and cross-era chemistry bridging."
    )
    lines.append("=" * 72)
    return "\n".join(lines)


def main() -> None:
    raw = load_json(RAW_PATH)
    corr = load_json(CORR_PATH)

    gk_cfg = ensure_template(GK_PATH, {
        "_about": "Manual GK and hybrid GK tags approved by dev. goalkeepers = dedicated GKs; hybridGKs = dual GK/outfield eligible for Starting 7 chemistry; noDedicatedGKSeasons = seasons where outfielders rotated in goal.",
        "goalkeepers": [],
        "hybridGKs": [],
        "noDedicatedGKSeasons": [],
        "positions": {},
    })
    immortals_cfg = ensure_template(IMMORTALS_PATH, {
        "_about": "Dev-approved Immortal cards only (never auto-generated; max 1 Immortal per player; add incrementally anytime and re-run build_cards.py). Each entry: {id, player, season, team, title, momentNote, statOverrides: {statKey: value}}.",
        "approved": [],
    })
    special_cards_cfg = ensure_template(SPECIAL_CARDS_PATH, {
        "_about": "Dev-curated special cards (Debut, Hattrick Hero, Iron Man, Fresher, Anchor). Max 1 special card per player across Talisman, Immortal, and this file (EUSA and Prime cards do not block eligibility).",
        "cards": [],
    })
    top3_exists = TOP3_PATH.exists()
    top3_cfg = load_json(TOP3_PATH) if top3_exists else {
        "_about": "Top-3 league teams per season/division from league-table screenshots. Map 'season|competition' to club names (e.g. ['Bristol', 'Oxford', 'Bath']).",
        "divisions": {},
    }

    norm_key = make_normaliser(corr.get("aliases", {}))
    disp_map = {re.sub(r"\s+", " ", n.strip()).lower(): n for n in corr.get("displayNames", [])}

    matches, name_variants, league_keys, audit_counts = parse_matches(
        raw, corr, norm_key, top3_cfg.get("divisions", {})
    )

    if not top3_exists:
        top3_cfg["divisions"] = {k: [] for k in sorted(league_keys)}
        write_json(TOP3_PATH, top3_cfg)

    captains_map = resolve_captains(raw, corr, norm_key)

    gk_keys = {norm_key(str(x)) for x in gk_cfg.get("goalkeepers", [])} | {
        to_player_id(norm_key(str(x))) for x in gk_cfg.get("goalkeepers", [])
    }
    hybrid_gk_keys = {norm_key(str(x)) for x in gk_cfg.get("hybridGKs", [])} | {
        to_player_id(norm_key(str(x))) for x in gk_cfg.get("hybridGKs", [])
    }
    all_gk_keys = gk_keys | hybrid_gk_keys
    no_ded_gk_seasons = {
        tuple(s.split("|", 1))
        for s in gk_cfg.get("noDedicatedGKSeasons", [])
        if "|" in s
    }
    positions = {
        to_player_id(norm_key(k)): v
        for k, v in gk_cfg.get("positions", {}).items()
    }
    match_gks = {
        str(fid): norm_key(str(name))
        for fid, name in gk_cfg.get("matchGKs", {}).items()
        if str(fid).strip() and str(name).strip()
    }

    player_matches: defaultdict[str, list[dict]] = defaultdict(list)
    player_genders: defaultdict[str, Counter] = defaultdict(Counter)
    st_matches: defaultdict[tuple[str, str], list[dict]] = defaultdict(list)

    for m in matches:
        st_matches[(m["season"], m["team"])].append(m)
        for pk in m["players"]:
            player_matches[pk].append(m)
            player_genders[pk][m["gender"]] += 1

    eligible = sorted(pk for pk, ms in player_matches.items() if len(ms) >= MIN_CAREER_APPS)
    eligible_set = set(eligible)
    display_names = {
        pk: resolve_display_name(pk, disp_map, name_variants[pk])
        for pk in player_matches
    }

    # Split BUCS vs EUSA matches so Career/Prime rates & shared career-wide stats never mix EUSA 2023
    player_bucs_matches: dict[str, list[dict]] = {
        pk: [m for m in ms if not m["eusa"]]
        for pk, ms in player_matches.items()
    }

    # Precompute regular BUCS season GPGs per player for career bestSeasonGpg
    player_season_gpgs: defaultdict[str, list[float]] = defaultdict(list)
    for pk in eligible:
        by_s_bucs: defaultdict[str, list[dict]] = defaultdict(list)
        for m in player_bucs_matches[pk]:
            by_s_bucs[m["season"]].append(m)
        for sms in by_s_bucs.values():
            s_ms = [m for m in sms if m["has_scorers"]]
            if len(s_ms) >= 2:
                player_season_gpgs[pk].append(round(sum(m["players"][pk] for m in s_ms) / len(s_ms), 2))

    shared_career_stats: dict[str, dict] = {
        pk: compute_shared_career_stats(
            pk,
            player_bucs_matches[pk] if player_bucs_matches[pk] else player_matches[pk],
            max(player_season_gpgs[pk]) if player_season_gpgs[pk] else None,
        )
        for pk in eligible
    }

    # Identify low-scorer regular team-seasons (<50% scoring data; excluded from Prime & Talisman)
    skipped_low_scorer_seasons: list[tuple[str, str]] = []
    for (sk, tk), ms in sorted(st_matches.items()):
        if sk == "EUSA 2023":
            continue
        sheeted = [m for m in ms if m["players"]]
        avail = len(sheeted)
        if avail > 0 and sum(1 for m in sheeted if m["has_scorers"]) * 2 < avail:
            skipped_low_scorer_seasons.append((sk, tk))
    skipped_st_set = set(skipped_low_scorer_seasons)

    cards: list[dict] = []
    career_away_win_rate: dict[str, float | None] = {}

    # 1. Career (Base) cards — every eligible player (>=3 total appearances)
    for pk in eligible:
        all_ms = player_matches[pk]
        bucs_ms = player_bucs_matches[pk] if player_bucs_matches[pk] else all_ms
        played_seasons = sorted({m["season"] for m in all_ms})
        gender = "Female" if player_genders[pk]["Female"] > player_genders[pk]["Open"] else "Open"
        card = build_card(
            f"career|{to_player_id(pk)}", pk, display_names[pk], gender,
            "career", "Career", "All", bucs_ms, shared_career_stats[pk],
            gk_keys, hybrid_gk_keys, positions,
            seasons=played_seasons,
        )
        career_away_win_rate[pk] = card["stats"]["awayWinRate"]
        cards.append(card)

    # 2. Prime cards (3+ distinct seasons incl. EUSA 2023 & 26-27; Role-Split best completed scorer-valid regular season)
    for pk in eligible:
        all_ms = player_matches[pk]
        played_seasons = sorted({m["season"] for m in all_ms})
        if len(played_seasons) < 3:
            continue
        pid = to_player_id(pk)
        is_pure_gk = (pk in gk_keys or pid in gk_keys) and not (pk in hybrid_gk_keys or pid in hybrid_gk_keys)

        by_prime_season: defaultdict[str, list[dict]] = defaultdict(list)
        for m in player_bucs_matches[pk]:
            if m["season"] in IN_PROGRESS_SEASONS:
                continue
            if (m["season"], m["team"]) in skipped_st_set:
                continue
            by_prime_season[m["season"]].append(m)

        candidates = []
        for sk, sms in sorted(by_prime_season.items()):
            if len(sms) < 3:
                continue
            apps = len(sms)
            total_goals = sum(m["players"][pk] for m in sms if m["has_scorers"])
            win_rate = round(100.0 * sum(1 for m in sms if m["bs"] > m["os"]) / apps, 1)
            gd_pg = round(sum(m["bs"] - m["os"] for m in sms) / apps, 2)
            conc_pg = round(sum(m["os"] for m in sms) / apps, 2)
            t_counts = Counter(m["team"] for m in sms)
            badge_teams = sorted(
                [t for t, cnt in t_counts.items() if cnt >= 2],
                key=lambda t: (0 if t in ("1st", "w1st") else 1, t),
            )
            has_1s = 1 if any(t in ("1st", "w1st") for t in badge_teams) else 0
            ones_apps = t_counts.get("1st", 0) + t_counts.get("w1st", 0)
            if is_pure_gk:
                rank = (-conc_pg, win_rate, apps, has_1s, ones_apps, sk)
            else:
                rank = (total_goals, win_rate, gd_pg, has_1s, ones_apps, sk)
            candidates.append((rank, sk, badge_teams, sms))

        if not candidates:
            continue

        candidates.sort(reverse=True)
        _, best_sk, badge_teams, best_sms = candidates[0]
        team_str = "/".join(badge_teams) if badge_teams else best_sms[0]["team"]
        gender = "Female" if player_genders[pk]["Female"] > player_genders[pk]["Open"] else "Open"
        cards.append(build_card(
            f"prime|{best_sk}|{pid}", pk, display_names[pk], gender,
            "prime", best_sk, team_str, best_sms, shared_career_stats[pk],
            gk_keys, hybrid_gk_keys, positions,
            seasons=[best_sk],
            extra={"teams": badge_teams},
        ))

    # 3. Standalone EUSA 2023 cards (>=50% of EUSA sheets)
    for (sk, tk), ms in sorted(st_matches.items()):
        if sk != "EUSA 2023":
            continue
        sheeted = [m for m in ms if m["players"]]
        avail = len(sheeted)
        if avail == 0:
            continue
        gender = "Female" if tk.startswith("w") else "Open"
        st_p_apps: defaultdict[str, list[dict]] = defaultdict(list)
        for m in sheeted:
            for pk in m["players"]:
                if pk in eligible_set:
                    st_p_apps[pk].append(m)
        for pk, p_ms in sorted(st_p_apps.items()):
            if len(p_ms) * 2 >= avail:
                cid = f"eusa|{sk}|{tk}|{to_player_id(pk)}"
                eusa_scope_ms = [
                    m for m in player_matches[pk]
                    if m["season"] in ("22-23", "EUSA 2023")
                ]
                cards.append(build_card(
                    cid, pk, display_names[pk], gender,
                    "eusa", sk, tk, eusa_scope_ms, shared_career_stats[pk],
                    gk_keys, hybrid_gk_keys, positions,
                    seasons=sorted({m["season"] for m in player_matches[pk]}),
                    away_win_rate_fallback=career_away_win_rate.get(pk),
                ))

    # 4. Special Captain (Talisman) cards (skip <50% scorer seasons and in-progress seasons)
    for (sk, tk), cap_keys in sorted(captains_map.items()):
        if (sk, tk) in skipped_st_set or sk in IN_PROGRESS_SEASONS:
            continue
        ms = st_matches.get((sk, tk), [])
        gender = "Female" if tk.startswith("w") else "Open"

        joint_spec = JOINT_CAPTAIN_SPECS.get((sk, tk))
        joint_pks: set[str] = set()
        if joint_spec:
            duo_pks = [norm_key(n) for n in joint_spec["players"]]
            duo_pks = [pk for pk in duo_pks if pk in eligible_set]
            if len(duo_pks) >= 2:
                duo_set = set(duo_pks)
                joint_pks = duo_set
                duo_pids = [to_player_id(pk) for pk in duo_pks]
                union_bucs = [
                    m for m in matches
                    if not m["eusa"] and any(pk in m["players"] for pk in duo_set)
                ]
                scope_ms = [m for m in ms if any(pk in m["players"] for pk in duo_set)]
                if scope_ms and union_bucs:
                    def duo_goals(m: dict) -> int:
                        return sum(m["players"].get(pk, 0) for pk in duo_set)

                    s_apps_tot = len(scope_ms)
                    s_wins = sum(1 for m in scope_ms if m["bs"] > m["os"])
                    s_away = [m for m in scope_ms if not m["is_home"] and not m["eusa"]]
                    s_away_wins = sum(1 for m in s_away if m["bs"] > m["os"])
                    s_scorer = [m for m in scope_ms if m["has_scorers"]]
                    s_gpg = round(sum(duo_goals(m) for m in s_scorer) / len(s_scorer), 2) if s_scorer else None
                    s_pct_scored = (
                        round(100.0 * sum(1 for m in s_scorer if duo_goals(m) >= 1) / len(s_scorer), 1)
                        if s_scorer else None
                    )
                    rate_stats = {
                        "gpg": s_gpg,
                        "pctGamesScored": s_pct_scored,
                        "winRate": round(100.0 * s_wins / s_apps_tot, 1),
                        "awayWinRate": round(100.0 * s_away_wins / len(s_away), 1) if s_away else None,
                        "concededPerGame": round(sum(m["os"] for m in scope_ms) / s_apps_tot, 2),
                        "goalDiffPerGame": round(sum(m["bs"] - m["os"] for m in scope_ms) / s_apps_tot, 2),
                    }

                    u_apps = len(union_bucs)
                    u_cleanest = min(m["os"] for m in union_bucs)
                    u_win_margins = [m["bs"] - m["os"] for m in union_bucs if m["bs"] > m["os"]]
                    u_active_st = len({(m["season"], m["team"]) for m in union_bucs})
                    u_cup_apps = sum(1 for m in union_bucs if m["is_cup"])
                    u_teammates = {
                        pk for m in union_bucs for pk in m["players"] if pk not in duo_set
                    }
                    u_scorer = [m for m in union_bucs if m["has_scorers"]]
                    u_best_game = u_streak = u_best_s_gpg = None
                    u_welsh = u_devon = u_bath = u_cup = u_top3 = None
                    if u_scorer:
                        g_list = [duo_goals(m) for m in u_scorer]
                        u_best_game = max(g_list)
                        cur = best_st = 0
                        for g in g_list:
                            cur = cur + 1 if g >= 1 else 0
                            if cur > best_st:
                                best_st = cur
                        u_streak = best_st

                        by_s_duo: defaultdict[str, list[dict]] = defaultdict(list)
                        for m in union_bucs:
                            by_s_duo[m["season"]].append(m)
                        s_gpgs = []
                        for sms in by_s_duo.values():
                            sm_sc = [m for m in sms if m["has_scorers"]]
                            if len(sm_sc) >= 2:
                                s_gpgs.append(round(sum(duo_goals(m) for m in sm_sc) / len(sm_sc), 2))
                        u_best_s_gpg = max(s_gpgs) if s_gpgs else round(sum(g_list) / len(u_scorer), 2)

                        def grp_gpg(flag_key: str) -> float | None:
                            sub = [m for m in u_scorer if m[flag_key]]
                            return round(sum(duo_goals(m) for m in sub) / len(sub), 2) if sub else None

                        u_welsh = grp_gpg("is_welsh")
                        u_devon = grp_gpg("is_devon")
                        u_bath = grp_gpg("is_bath_uwe")
                        u_cup = grp_gpg("is_cup")
                        u_top3 = grp_gpg("is_top3")

                    shared_duo = {
                        "bestGameGoals": u_best_game,
                        "bestSeasonGpg": u_best_s_gpg,
                        "scoringStreak": u_streak,
                        "gpgVsWelsh": u_welsh,
                        "gpgVsDevon": u_devon,
                        "gpgVsBathUwe": u_bath,
                        "gpgInCup": u_cup,
                        "gpgVsTop3": u_top3,
                        "cleanestGame": u_cleanest,
                        "biggestWinMargin": max(u_win_margins) if u_win_margins else None,
                        "appearances": u_apps,
                        "appsPerSeason": round(u_apps / u_active_st, 2) if u_active_st > 1 else float(u_apps),
                        "cupApps": u_cup_apps,
                        "teammatesCount": len(u_teammates),
                    }
                    merged_duo = {**shared_duo, **rate_stats}
                    duo_stats = {k: merged_duo[k] for k in STAT_META}
                    joint_pid = "+".join(duo_pids)
                    cards.append({
                        "id": f"captain|{sk}|{tk}|{joint_pid}",
                        "playerId": joint_pid,
                        "playerIds": duo_pids,
                        "isDuo": True,
                        "name": joint_spec["name"],
                        "gender": gender,
                        "type": "captain",
                        "tier": "Talisman",
                        "season": sk,
                        "seasons": [sk],
                        "team": tk,
                        "isGK": False,
                        "isHybridGK": False,
                        "position": "",
                        "isCaptainCard": True,
                        "apps": s_apps_tot,
                        "scorerApps": len(s_scorer),
                        "scorerCoverage": round(len(s_scorer) / s_apps_tot, 3) if s_apps_tot else 0.0,
                        "stats": duo_stats,
                    })

        for pk in cap_keys:
            if pk not in eligible_set or pk in joint_pks:
                continue
            p_ms = [m for m in ms if pk in m["players"]]
            if not p_ms:
                continue
            cid = f"captain|{sk}|{tk}|{to_player_id(pk)}"
            cap_scope_ms = (
                [m for m in player_matches[pk] if m["season"] in ("22-23", "EUSA 2023")]
                if sk == "EUSA 2023"
                else p_ms
            )
            cards.append(build_card(
                cid, pk, display_names[pk], gender,
                "captain", sk, tk, cap_scope_ms, shared_career_stats[pk],
                gk_keys, hybrid_gk_keys, positions,
                is_captain=True,
                seasons=[sk],
                away_win_rate_fallback=career_away_win_rate.get(pk) if sk == "EUSA 2023" else None,
            ))

    # 5. Dev-approved Immortal cards (max 1 per player; excludes in-progress seasons; allows <3 app one-offs)
    seen_immortal_players: set[str] = set()
    for entry in immortals_cfg.get("approved", []):
        pk = norm_key(entry["player"])
        if pk not in player_matches:
            print(f"WARNING: Immortal player not found in match data: {entry['player']}")
            continue
        if pk in seen_immortal_players:
            print(f"WARNING: Skipping duplicate Immortal for {entry['player']} (max 1 per player).")
            continue
        sk = entry.get("season", "Career")
        tk = entry.get("team", "All")
        if sk in IN_PROGRESS_SEASONS:
            print(f"WARNING: Skipping Immortal for {entry['player']} in in-progress season {sk}.")
            continue
        if sk != "Career" and tk != "All":
            p_ms = [m for m in st_matches.get((sk, tk), []) if pk in m["players"]]
        else:
            p_ms = player_bucs_matches[pk] if player_bucs_matches[pk] else player_matches[pk]
        if not p_ms:
            continue
        seen_immortal_players.add(pk)
        gender = "Female" if player_genders[pk]["Female"] > player_genders[pk]["Open"] else "Open"
        cid = entry.get("id") or f"immortal|{sk}|{tk}|{to_player_id(pk)}"
        shared_st = shared_career_stats.get(pk) or compute_shared_career_stats(
            pk,
            player_bucs_matches[pk] if player_bucs_matches[pk] else p_ms,
        )
        imm_seasons = sorted({m["season"] for m in player_matches[pk]}) if sk in ("Career", "All") else [sk]
        card = build_card(
            cid, pk, display_names[pk], gender,
            "immortal", sk, tk, p_ms, shared_st,
            gk_keys, hybrid_gk_keys, positions,
            seasons=imm_seasons,
            extra={
                "title": entry.get("title", "Immortal"),
                "momentNote": entry.get("momentNote", ""),
            },
        )
        for stat_k, stat_v in entry.get("statOverrides", {}).items():
            if stat_k in card["stats"]:
                card["stats"][stat_k] = stat_v
        cards.append(card)

    # 6. Dev-curated Special Cards (Debut, Hattrick Hero, Iron Man, Fresher, Anchor, Wall)
    # Talisman & Immortal players are excluded (except Wall); EUSA & Prime cards do not block eligibility.
    blocked_special_pids = set()
    for c in cards:
        if c.get("type") in ("captain", "immortal"):
            for bpid in (c.get("playerIds") or [c["playerId"]]):
                blocked_special_pids.add(bpid)
    seen_special_pids: set[str] = set()
    valid_special_types = {"debut", "hattrick", "ironman", "fresher", "anchor", "wall"}
    for entry in special_cards_cfg.get("cards", []):
        ctype = str(entry.get("type", "")).strip().lower()
        if ctype not in valid_special_types:
            print(f"WARNING: Unknown special card type '{entry.get('type')}' for {entry.get('player')}.")
            continue
        pk = norm_key(str(entry.get("player", "")))
        if pk not in player_matches:
            print(f"WARNING: Special card player not found in match data: {entry.get('player')}")
            continue
        pid = to_player_id(pk)
        if pid in blocked_special_pids and ctype != "wall":
            print(f"WARNING: Skipping {ctype} special card for {entry.get('player')} (already has Talisman/Immortal).")
            continue
        if pid in seen_special_pids and ctype != "wall":
            print(f"WARNING: Skipping duplicate {ctype} special card for {entry.get('player')} (max 1 special card per player).")
            continue

        sk = str(entry.get("season", "")).strip()
        tk_req = str(entry.get("team", "All") or "All").strip()
        bucs_ms = player_bucs_matches.get(pk, [])
        if sk and sk != "All":
            if tk_req and tk_req != "All":
                p_ms = [m for m in bucs_ms if m["season"] == sk and m["team"] == tk_req]
                if not p_ms:
                    p_ms = [m for m in bucs_ms if m["season"] == sk]
            else:
                p_ms = [m for m in bucs_ms if m["season"] == sk]
        else:
            p_ms = bucs_ms

        if not p_ms:
            print(f"WARNING: No matches found for {entry.get('player')} in season '{sk}' ({ctype}).")
            continue

        if ctype != "wall":
            seen_special_pids.add(pid)
        gender = "Female" if player_genders[pk]["Female"] > player_genders[pk]["Open"] else "Open"
        t_counts = Counter(m["team"] for m in p_ms)
        badge_teams = sorted(
            [t for t, cnt in t_counts.items() if cnt >= 2],
            key=lambda t: (0 if t in ("1st", "w1st") else 1, t),
        )
        if not badge_teams:
            badge_teams = sorted(
                t_counts.keys(),
                key=lambda t: (-t_counts[t], 0 if t in ("1st", "w1st") else 1, t),
            )
        team_str = "/".join(badge_teams) if tk_req in ("", "All") else tk_req
        card_season = sk if (sk and sk != "All") else "All"
        shared_st = shared_career_stats.get(pk) or compute_shared_career_stats(
            pk,
            bucs_ms if bucs_ms else player_matches[pk],
        )
        cid = entry.get("id") or f"{ctype}|{card_season}|{pid}"
        extra = {"teams": badge_teams}
        if entry.get("matchLabel"):
            extra["matchLabel"] = str(entry["matchLabel"])
        card = build_card(
            cid, pk, display_names[pk], gender,
            ctype, card_season, team_str, p_ms, shared_st,
            gk_keys, hybrid_gk_keys, positions,
            seasons=[card_season] if card_season != "All" else sorted({m["season"] for m in p_ms}),
            extra=extra,
            away_win_rate_fallback=career_away_win_rate.get(pk),
        )
        if ctype == "wall":
            if entry.get("conceded") is not None:
                card["stats"]["concededPerGame"] = float(entry["conceded"])
            if entry.get("goalDiff") is not None:
                card["stats"]["goalDiffPerGame"] = float(entry["goalDiff"])
        elif ctype == "hattrick":
            for gpg_key in ("gpg", "bestSeasonGpg", "gpgVsWelsh", "gpgVsDevon", "gpgVsBathUwe", "gpgInCup"):
                card["stats"][gpg_key] = 3.0
        cards.append(card)

    # Uncovered GK matches (>2 in a season only, skipping rotated-GK seasons)
    uncovered_gk_seasons: list[tuple[str, str, int, int, list[dict]]] = []
    for (sk, tk), ms in sorted(st_matches.items()):
        if (sk, tk) in no_ded_gk_seasons:
            continue
        sheeted = [m for m in ms if m["players"]]
        unc = [
            m for m in sheeted
            if not any(pk in all_gk_keys or to_player_id(pk) in all_gk_keys for pk in m["players"])
        ]
        if len(unc) > 2:
            uncovered_gk_seasons.append((sk, tk, len(unc), len(sheeted), unc))

    # Chemistry pairs (career totals + per-season bySeason breakdown)
    pair_matches: defaultdict[tuple[str, str], int] = defaultdict(int)
    pair_scored: defaultdict[tuple[str, str], int] = defaultdict(int)
    pair_seasons: defaultdict[tuple[str, str], set[str]] = defaultdict(set)
    pair_teams: defaultdict[tuple[str, str], set[str]] = defaultdict(set)
    pair_by_season: defaultdict[tuple[str, str], dict[str, dict]] = defaultdict(dict)

    for m in matches:
        sheet_pid_goals: defaultdict[str, int] = defaultdict(int)
        for pk, g_val in m["players"].items():
            if pk in eligible_set:
                sheet_pid_goals[to_player_id(pk)] += g_val
        elig_on_sheet = sorted(sheet_pid_goals.keys())
        sk = m["season"]
        tk = m["team"]
        for i in range(len(elig_on_sheet)):
            a = elig_on_sheet[i]
            for j in range(i + 1, len(elig_on_sheet)):
                b = elig_on_sheet[j]
                pair = (a, b)
                scored_together = 1 if (m["has_scorers"] and sheet_pid_goals[a] >= 1 and sheet_pid_goals[b] >= 1) else 0
                a_scored = 1 if (m["has_scorers"] and sheet_pid_goals[a] >= 1) else 0
                b_scored = 1 if (m["has_scorers"] and sheet_pid_goals[b] >= 1) else 0
                pair_matches[pair] += 1
                pair_scored[pair] += scored_together
                pair_seasons[pair].add(sk)
                pair_teams[pair].add(tk)
                s_bucket = pair_by_season[pair].setdefault(
                    sk, {"m": 0, "g": 0, "aScored": 0, "bScored": 0, "t": set()}
                )
                s_bucket["m"] += 1
                s_bucket["g"] += scored_together
                s_bucket["aScored"] += a_scored
                s_bucket["bScored"] += b_scored
                s_bucket["t"].add(tk)

    id_to_gender = {
        to_player_id(pk): ("Female" if player_genders[pk]["Female"] > player_genders[pk]["Open"] else "Open")
        for pk in eligible
    }
    chem_pairs = {}
    open_pairs = fem_pairs = cross_pairs = pairs_5plus = 0
    for pair in sorted(pair_matches.keys()):
        cnt = pair_matches[pair]
        if cnt >= 5:
            pairs_5plus += 1
        ga, gb = id_to_gender[pair[0]], id_to_gender[pair[1]]
        if ga == gb == "Open":
            open_pairs += 1
        elif ga == gb == "Female":
            fem_pairs += 1
        else:
            cross_pairs += 1
        chem_pairs[f"{pair[0]}|{pair[1]}"] = {
            "m": cnt,
            "g": pair_scored[pair],
            "s": sorted(pair_seasons[pair]),
            "t": sorted(pair_teams[pair]),
            "bySeason": {
                sk: {
                    "m": sdata["m"],
                    "g": sdata["g"],
                    "aScored": sdata["aScored"],
                    "bScored": sdata["bScored"],
                    "t": sorted(sdata["t"]),
                }
                for sk, sdata in sorted(pair_by_season[pair].items())
            },
        }

    chem_meta = {
        "eligiblePlayers": len(eligible),
        "totalPairs": len(chem_pairs),
        "openPairs": open_pairs,
        "femalePairs": fem_pairs,
        "crossPairs": cross_pairs,
        "pairs5Plus": pairs_5plus,
    }

    team_labels = {
        "1st": "Men's 1s",
        "2nd": "Men's 2s",
        "w1st": "Women's 1s",
        "w2nd": "Women's 2s",
    }
    career_by_pid = {c["playerId"]: c for c in cards if c.get("tier") == "Career"}
    campaign_matches = []
    for m in matches:
        elig_pids = sorted(
            {
                to_player_id(pk)
                for pk in m["players"]
                if pk in eligible_set and to_player_id(pk) in career_by_pid
            }
        )
        if len(elig_pids) < 7:
            continue
        cs = [career_by_pid[pid] for pid in elig_pids]
        non_null_gpg = sum(1 for c in cs if c["stats"].get("gpg") is not None)
        if non_null_gpg < 4:
            continue

        wrs = [c["stats"]["winRate"] for c in cs if c["stats"].get("winRate") is not None]
        gpgs = [c["stats"]["gpg"] for c in cs if c["stats"].get("gpg") is not None]
        concs = [c["stats"]["concededPerGame"] for c in cs if c["stats"].get("concededPerGame") is not None]
        avg_wr = sum(wrs) / len(wrs) if wrs else 45.0
        avg_gpg = sum(gpgs) / len(gpgs) if gpgs else 0.5
        avg_conc = sum(concs) / len(concs) if concs else 14.0
        career_power = round(avg_gpg * 14 + avg_wr * 0.42 + max(0.0, 18.0 - avg_conc) * 2.1, 1)

        t_label = "EUSA Squad" if m["season"] == "EUSA 2023" else team_labels.get(m["team"], m["team"])
        cap_set = set(captains_map.get((m["season"], m["team"]), []))
        match_gk_key = match_gks.get(m["fid"])
        raw_squad = []
        for pk, g_val in m["players"].items():
            pid = to_player_id(pk)
            if match_gk_key:
                is_pure_gk = (pk in gk_keys or pid in gk_keys) and not (pk in hybrid_gk_keys or pid in hybrid_gk_keys)
                is_gk = pk == match_gk_key or pid == to_player_id(match_gk_key)
                if not is_gk:
                    is_pure_gk = False
            else:
                is_hybrid = pk in hybrid_gk_keys or pid in hybrid_gk_keys
                is_pure_gk = (pk in gk_keys or pid in gk_keys) and not is_hybrid
                is_gk = is_pure_gk or is_hybrid
            entry = {
                "name": display_names.get(pk, pk.title()),
                "goals": int(g_val) if m["has_scorers"] else 0,
            }
            if pk in cap_set:
                entry["isCaptain"] = True
            if is_gk:
                entry["isGk"] = True
            if is_pure_gk:
                entry["isPureGk"] = True
            raw_squad.append(entry)

        has_pure_gk = any(e.get("isPureGk") for e in raw_squad)
        def _squad_sort_key(e: dict) -> tuple[int, str, str]:
            gk_rank = 0 if (e.get("isPureGk") if has_pure_gk else e.get("isGk")) else 1
            parts = e["name"].strip().split()
            surname = parts[-1].lower() if parts else ""
            return (gk_rank, surname, e["name"].strip().lower())
        raw_squad.sort(key=_squad_sort_key)

        campaign_matches.append({
            "id": m["fid"],
            "season": m["season"],
            "team": m["team"],
            "teamLabel": t_label,
            "gender": m["gender"],
            "opponent": m["opponent"],
            "oppClub": m["opp_club"],
            "bristolScore": m["bs"],
            "oppScore": m["os"],
            "isHome": bool(m["is_home"]),
            "isCup": bool(m["is_cup"]),
            "date": m.get("date", ""),
            "comp": m.get("comp", ""),
            "playerIds": elig_pids,
            "hasScorers": bool(m["has_scorers"]),
            "squad": raw_squad,
            "careerPower": career_power,
        })

    campaign_matches.sort(key=lambda x: (x["season"], x["team"], x["date"], x["id"]))

    # Build Collection Binder team-season rosters (regular seasons 21-22..26-27 + EUSA 2023)
    binder_rosters = []
    for (sk, tk), ms in sorted(st_matches.items()):
        app_counts: Counter = Counter()
        for m in ms:
            for pk in m["players"]:
                if pk in eligible_set:
                    pid = to_player_id(pk)
                    if pid in career_by_pid:
                        app_counts[pid] += 1
        if not app_counts:
            continue

        cap_ids: list[str] = []
        seen_caps: set[str] = set()
        for ck in captains_map.get((sk, tk), []):
            cpid = to_player_id(ck)
            if cpid in app_counts and cpid not in seen_caps:
                cap_ids.append(cpid)
                seen_caps.add(cpid)

        gender = "Female" if tk.startswith("w") else "Open"
        is_eusa = sk == "EUSA 2023"
        t_label = "EUSA 2023" if is_eusa else team_labels.get(tk, tk)
        roster_players = [
            {
                "playerId": pid,
                "apps": cnt,
                "isGK": bool(career_by_pid[pid]["isGK"]),
                "isHybridGK": bool(career_by_pid[pid]["isHybridGK"]),
            }
            for pid, cnt in app_counts.items()
        ]
        roster_players.sort(
            key=lambda p: (-p["apps"], -(career_by_pid[p["playerId"]]["apps"] or 0), career_by_pid[p["playerId"]]["name"])
        )
        binder_rosters.append({
            "season": sk,
            "team": tk,
            "teamLabel": t_label,
            "gender": gender,
            "isEusa": is_eusa,
            "captainIds": cap_ids,
            "players": roster_players,
        })

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    write_json(CARDS_OUT, {
        "meta": {
            "generatedAt": now_iso,
            "matches": len(matches),
            "eligiblePlayers": len(eligible),
            "cardCount": len(cards),
            "campaignMatchCount": len(campaign_matches),
            "binderRosterCount": len(binder_rosters),
        },
        "statMeta": STAT_META,
        "cards": cards,
        "campaignMatches": campaign_matches,
        "binderRosters": binder_rosters,
    }, compact=True)
    write_json(CHEM_OUT, {"meta": chem_meta, "pairs": chem_pairs}, compact=True)

    write_review_gk_csv(eligible, display_names, player_matches, player_genders, gk_keys, hybrid_gk_keys, positions)
    write_review_immortals_md(
        matches, cards, display_names, eligible_set, gk_keys, hybrid_gk_keys, skipped_low_scorer_seasons,
    )

    report = build_audit_report(
        matches, cards, chem_meta, len(player_matches), eligible, player_genders, audit_counts,
        skipped_low_scorer_seasons, uncovered_gk_seasons, sorted(no_ded_gk_seasons), display_names,
    )
    AUDIT_OUT.write_text(report + "\n", encoding="utf-8")
    print(report)
    print(f"\nWrote: {CARDS_OUT.name} ({CARDS_OUT.stat().st_size // 1024} KB), "
          f"{CHEM_OUT.name} ({CHEM_OUT.stat().st_size // 1024} KB), "
          f"{REVIEW_GK_OUT.name}, {REVIEW_IMMORTALS_OUT.name}, {AUDIT_OUT.name}")


if __name__ == "__main__":
    main()

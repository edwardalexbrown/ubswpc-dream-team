# 04 — Collection & Starting 7

## Collection & Views
- Players can browse all owned cards (filtered by pool/team/season/rarity) and place players into a **Starting 7** water polo lineup.
- **View toggle:** Switch freely between **Chemistry View** and **Position/Lineup View**, with **coloured chemistry links & per-player chemistry visible directly in the Formation View**.
- **Note on chemistry scope:** Chemistry in Starting 7 is **aesthetic / lineup-rating only** (separate from the dynamic hand chemistry inside Vs Mode).
- **Max 1 copy per player (`playerId`):** Only one version of any player may be placed in a Starting 7 lineup at a time.

## Water Polo Chemistry Link Map (Symmetric)
| Position | Connects To | Total Links |
| :--- | :--- | :---: |
| **GK** (Goalkeeper) | CB, Left Wing, Right Wing | 3 |
| **CB** (Centre Back) | GK, Left Driver, Right Driver | 3 |
| **Left Wing** | GK, Left Driver, Pit | 3 |
| **Right Wing** | GK, Right Driver, Pit | 3 |
| **Left Driver** | CB, Left Wing, Right Driver, Pit | 4 |
| **Right Driver** | CB, Right Wing, Left Driver, Pit | 4 |
| **Pit (CF)** | Left Wing, Right Wing, Left Driver, Right Driver | 4 |

## Classic FIFA-Style Link Rules
- **Era-aware scoping:** Links evaluate strictly across the two cards' overlapping `activeSeasons` (`Season` / `EUSA` / `Talisman` / single-season `Immortal` = single card season; `Veteran` / legacy fallback = **all played seasons** as an All-Eras Bridge) using per-season `chemistry.json` data (`m`, `bothScored`, `gkScorer` — to be verified/added in `build_cards.py` & `chemistry.js`):
- **No link (Dead — `0` pts):** Zero overlapping seasons in `activeSeasons`.
- **Orange link (`1` pt):** At least **1 overlapping season** in `activeSeasons`, regardless of team (e.g. `23-24` 1s linking to `23-24` 2s).
- **Green link (`2` pts):** **Played together** (`m >= 1`) in a team-season within `activeSeasons` (covers itself + cancels `1` dead link).
- **Perfect link (`3` pts):** **Both scored in the same shared game** (`bothScored >= 1`) in an overlapping season — or, for a **Goalkeeper**, an **outfielder scored in a shared game where that GK played** (covers itself + cancels `2` dead links).
- **Chemistry score (Max = Slot's Link Count; Total Max = `24`):**
  - Each slot's chemistry equals the sum of its link points (`Dead = 0`, `Orange = 1`, `Green = 2`, `Perfect = 3`), **capped at that slot's number of links** (`3` for GK, CB, Left Wing, Right Wing; `4` for Left Driver, Right Driver, Pit).
  - **Total Starting 7 Chemistry** = sum of all 7 slots' chemistry scores (max `24`).
- **Out-of-position GK penalty:** Outfield players **can** be placed in **GK**, capped at **0 chemistry**, contributing **0** to Goals/game and Win Rate, and **doubling** (`2×`) their Conceded/game contribution.

## Squad Stats & Historic Comparison
Compares your Starting 7 against historic Bristol squads using three **chemistry-scaled** aggregated metrics (each slot scaled by `share = chem / maxChem`):
- **Win Rate:** Mean of `winRate * share` across the 7 selected players.
- **Goals Per Game (Team):** Sum of `gpg * share` across the 7 players, **rounded** (outfield player in GK has `0` chem → contributes `0`).
- **Goals Conceded Per Game:** Mean of `concededPerGame * (2 - share)` across the 7 selected players (`0` chem doubles conceded).

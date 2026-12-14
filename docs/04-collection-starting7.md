# 04 — Collection & Starting 7

## Collection & Views
- Players can browse all owned cards (filtered by pool/team/season/rarity) and place players into a **Starting 7** water polo lineup.
- **View toggle:** Switch freely between **Chemistry View** (links & player chemistry) and **Position/Lineup View** (move players into their real pool roles).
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
- **Era-aware scoping:** Links evaluate strictly across the two cards' overlapping `activeSeasons` (`Season` / `EUSA` / `Talisman` / single-season `Immortal` = single card season; `Veteran` / legacy fallback = all played seasons) using per-season `chemistry.json` data (`m`, `g`):
- **No link:** Zero overlapping seasons in `activeSeasons`.
- **Orange link:** At least **1 overlapping season** in `activeSeasons`.
- **Green link:** **Played together** (`m >= 1`) in at least 1 overlapping season.
- **Perfect link:** **Scored together** (`g >= 1`) in an overlapping season — or, for a **Goalkeeper**, **played together in 5+ matches** (`m >= 5`) across overlapping seasons.
- **Chemistry score (max 10 per slot):**
  - All Orange links (or equivalent) = **10 chemistry**.
  - **1 Green link** cancels out **1 dead (no) link**.
  - **1 Perfect link** cancels out **2 dead (no) links**.
- **Out-of-position GK penalty:** Outfield players placed in **GK** are capped at **0 chemistry** and **contribute 0 to team goals scored**.

## Squad Stats & Historic Comparison
Compares your Starting 7 against historic Bristol squads using three aggregated metrics:
- **Win Rate:** Mean win rate across the 7 selected players.
- **Goals Per Game (Team):** Sum of the 7 players' GPG, **rounded** (outfield player in GK contributes `0`).
- **Goals Conceded Per Game:** Mean goals conceded per game across the 7 selected players.

# 04 — Collection & Starting 7

## Collection & Views
- Players can browse all owned cards (filtered by pool/team/season/rarity) and place players into a **Starting 7** water polo lineup.
- **View toggle:** Switch freely between **Chemistry View** (links & player chemistry) and **Position/Lineup View** (move players into their real pool roles).
- **Note on chemistry scope:** Chemistry in Starting 7 is **aesthetic / lineup-rating only** (separate from the dynamic hand chemistry inside Vs Mode).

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
- **No link:** Neither shared season nor shared match.
- **Orange link:** At least **1 overlapping season** at Bristol.
- **Green link:** **Played together** in at least 1 match.
- **Perfect link:** **Scored together** in the same match. *(Note `[TBD]`: Since GKs almost never score, decide whether a GK earns a Perfect Link via playing together in a low-conceded / clean-sheet win or stays capped at Green.)*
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

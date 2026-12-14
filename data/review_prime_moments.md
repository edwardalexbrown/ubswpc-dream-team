# Prime Moments Candidate Shortlist (For Dev Approval)

**How to approve:** Copy chosen entries into `data/prime_moments.json` under `"approved": [...]` with `{id, player, season, team, title, momentNote, statOverrides}`, then re-run `scripts/build_cards.py`.
Only approved entries become Prime Moments cards (never auto-generated).

## 0. Dev-Suggested Special Ideas
- **Matthew Oldcorn & Ciaran Collins** (Open, `23-24 2nd`, `2023-12-06` vs Cardiff Met Men's 1, `3-50` Men's National Trophy) — played a half each in goal in a 3–50 cup clash (note: `Ciaran Collins` has 1 career app so requires explicit approval in `data/prime_moments.json`).
- **Conor Egan** (Open, `25-26 1st`, `2025-10-29` HOME vs Exeter Open 1, `11-11` draw, Zac Downer absent) — stepped into goal for an 11–11 home draw vs Exeter.

## 1. Top Single-Game Goal Hauls — Open (Top 10)
1. **Ben Naish** — 12 goals (22-23 1st, 2022-10-23 vs Imperial Men's 1, 28-12) -> boost `gpg` to `12.0` / `bestGameGoals` `12`
2. **Max Rowley Sanchez** — 10 goals (23-24 1st, 2023-11-15 vs Imperial Men's 1, 24-17) -> boost `gpg` to `10.0` / `bestGameGoals` `10`
3. **Ben Naish** — 10 goals (22-23 1st, 2022-10-15 vs Oxford Men's 1, 24-15) -> boost `gpg` to `10.0` / `bestGameGoals` `10`
4. **Max Rowley Sanchez** — 9 goals (23-24 1st, 2023-12-02 vs UWE Men's 1, 31-6) -> boost `gpg` to `9.0` / `bestGameGoals` `9`
5. **Liam Dawson** — 9 goals (24-25 1st, 2024-10-09 vs Bath Open 1, 22-8) -> boost `gpg` to `9.0` / `bestGameGoals` `9`
6. **Liam Dawson** — 8 goals (24-25 1st, 2024-11-13 vs Bath Open 1, 18-13) -> boost `gpg` to `8.0` / `bestGameGoals` `8`
7. **Joseph Mathews** — 8 goals (26-27 1st, 2026-11-28 vs Oxford Open 1, 11-16) -> boost `gpg` to `8.0` / `bestGameGoals` `8`
8. **Ben Naish** — 8 goals (23-24 1st, 2023-10-04 vs Imperial Men's 1, 22-3) -> boost `gpg` to `8.0` / `bestGameGoals` `8`
9. **Andrei Delikatny** — 8 goals (21-22 1st, 2021-11-06 vs Bath Men's 1, 27-3) -> boost `gpg` to `8.0` / `bestGameGoals` `8`
10. **Sidney Gruber** — 7 goals (26-27 1st, 2026-10-21 vs Oxford Open 1, 14-8) -> boost `gpg` to `7.0` / `bestGameGoals` `7`

## 2. Top Single-Game Goal Hauls — Female (Top 10)
11. **Cate Du Toit** — 12 goals (24-25 w1st, 2024-11-06 vs Birmingham Female 1, 26-13) -> boost `gpg` to `12.0` / `bestGameGoals` `12`
12. **Cate Du Toit** — 12 goals (23-24 w1st, 2023-11-11 vs Cambridge Women's 1, 39-5) -> boost `gpg` to `12.0` / `bestGameGoals` `12`
13. **Imogen Smith** — 11 goals (23-24 w1st, 2023-11-11 vs Cambridge Women's 1, 39-5) -> boost `gpg` to `11.0` / `bestGameGoals` `11`
14. **Cate Du Toit** — 11 goals (24-25 w1st, 2024-10-05 vs Birmingham Female 1, 37-5) -> boost `gpg` to `11.0` / `bestGameGoals` `11`
15. **Katy Cutler** — 10 goals (25-26 w1st, 2025-12-03 vs Cardiff Female 1, 22-18) -> boost `gpg` to `10.0` / `bestGameGoals` `10`
16. **Katy Cutler** — 10 goals (25-26 w1st, 2025-11-01 vs Oxford Female 1, 19-4) -> boost `gpg` to `10.0` / `bestGameGoals` `10`
17. **Katy Cutler** — 10 goals (24-25 w1st, 2024-10-05 vs Birmingham Female 1, 37-5) -> boost `gpg` to `10.0` / `bestGameGoals` `10`
18. **Imogen Smith** — 10 goals (23-24 w1st, 2024-01-27 vs Cambridge Women's 1, 31-7) -> boost `gpg` to `10.0` / `bestGameGoals` `10`
19. **Katy Cutler** — 9 goals (24-25 w1st, 2024-10-23 vs Cardiff Female 1, 25-8) -> boost `gpg` to `9.0` / `bestGameGoals` `9`
20. **Katy Cutler** — 9 goals (24-25 w1st, 2024-10-16 vs Oxford Female 1, 32-7) -> boost `gpg` to `9.0` / `bestGameGoals` `9`

## 3. Cleanest Defensive Shutouts / Low-Conceded Games (<=3 Conceded)
21. **Female 21-22 w1st** (2021-11-21 vs Cambridge Women's 1, 23-1) — squad incl. Hannah Belton, Imogen Smith, Izzy Brewster, Kate Carroll, Katy Cutler, Lucy Denton-Smith,  -> boost `cleanestGame` / `concededPerGame`
22. **Open 22-23 2nd** (2023-03-04 vs Aberystwyth Men's 1, 34-2) — squad incl. Aaron Stevens, Alex Argyrou, Connell Sareen, Conor Egan, Edward Handley, Jack Vaughan, Jac -> boost `cleanestGame` / `concededPerGame`
23. **Female 24-25 w1st** (2024-10-12 vs Southampton Female 1, 31-2) — squad incl. Alice Tubby, Ashleigh Fenton, Cate Du Toit, Cerys Larsen, Eleanor Tarring, Gemma Lankester -> boost `cleanestGame` / `concededPerGame`
24. **Female 24-25 w1st** (2024-11-13 vs Southampton Female 1, 29-2) — squad incl. Ashleigh Fenton, Cate Du Toit, Cerys Larsen, Elizabeth Arnold, Evie Walker, Gemma Lankeste -> boost `cleanestGame` / `concededPerGame`
25. **Open 24-25 2nd** (2025-02-05 vs Bath Open 2, 12-2) — squad incl. Cosmo Freeland, Edward Brown, George English, Joe Kinsey, Llewellyn Rogers, Lucas Straugha -> boost `cleanestGame` / `concededPerGame`
26. **Open 25-26 1st** (2025-11-29 vs Cardiff Met Open 1, 28-3) — squad incl. Callum McKenzie, Charlie Shay, Conor Egan, Felix Monaghan, Freddy Moorman, Jacob Halperin, -> boost `cleanestGame` / `concededPerGame`
27. **Open 21-22 1st** (2021-11-06 vs Bath Men's 1, 27-3) — squad incl. Ali Jasem, Andrei Delikatny, Ben Naish, Callum Fawkes, Cam Sydenham, Hannibal Nabli, James -> boost `cleanestGame` / `concededPerGame`
28. **Open 23-24 1st** (2023-10-04 vs Imperial Men's 1, 22-3) — squad incl. Ben Barnish, Ben Naish, Charlie Shay, Connell Sareen, Edward Handley, Edward Pauling, Harr -> boost `cleanestGame` / `concededPerGame`

## 4. Strong & Championship-Run Captains (Top Win-Rate Captaincies)
29. **Cate Du Toit** (Female, 24-25 w1st) — 91.7% win rate in 12 apps, GD/g +17.08 -> boost `winRate` / `goalDiffPerGame`
30. **Ben Barnish** (Open, 24-25 1st) — 90.0% win rate in 10 apps, GD/g +6.0 -> boost `winRate` / `goalDiffPerGame`
31. **Evie Walker** (Female, 25-26 w1st) — 83.3% win rate in 12 apps, GD/g +7.33 -> boost `winRate` / `goalDiffPerGame`
32. **Ben Naish** (Open, 23-24 1st) — 81.8% win rate in 11 apps, GD/g +7.18 -> boost `winRate` / `goalDiffPerGame`
33. **Andrei Delikatny** (Open, 21-22 1st) — 80.0% win rate in 10 apps, GD/g +10.5 -> boost `winRate` / `goalDiffPerGame`
34. **Jude Tinkler-Davies** (Open, 22-23 1st) — 72.7% win rate in 11 apps, GD/g +7.73 -> boost `winRate` / `goalDiffPerGame`
35. **Lucy Denton-Smith** (Female, 23-24 w1st) — 72.7% win rate in 11 apps, GD/g +8.64 -> boost `winRate` / `goalDiffPerGame`
36. **Jaego Thursfield** (Open, 26-27 1st) — 71.4% win rate in 7 apps, GD/g +2.43 -> boost `winRate` / `goalDiffPerGame`
37. **Edward Brown** (Open, 24-25 2nd) — 50.0% win rate in 6 apps, GD/g -3.17 -> boost `winRate` / `goalDiffPerGame`
38. **Conor Egan** (Open, 22-23 2nd) — 44.4% win rate in 9 apps, GD/g +1.56 -> boost `winRate` / `goalDiffPerGame`
39. **Ben Naish** (Open, EUSA 2023 1st) — 37.5% win rate in 8 apps, GD/g -6.25 -> boost `winRate` / `goalDiffPerGame`
40. **Zachary Downer** (Open, 25-26 1st) — 30.0% win rate in 10 apps, GD/g +2.7 -> boost `winRate` / `goalDiffPerGame`

## 5. EUSA 2023 Standouts
41. **James Allan** (EUSA 2023 1st) — 8 apps, 1.12 GPG -> boost `gpg` / `cupApps`
42. **Andrei Delikatny** (EUSA 2023 1st) — 8 apps, 1.0 GPG -> boost `gpg` / `cupApps`
43. **Ben Naish** (EUSA 2023 1st) — 8 apps, 0.88 GPG -> boost `gpg` / `cupApps`
44. **Botond Marosi** (EUSA 2023 1st) — 8 apps, 0.88 GPG -> boost `gpg` / `cupApps`
45. **Matthew Cilliers** (EUSA 2023 1st) — 8 apps, 0.88 GPG -> boost `gpg` / `cupApps`
46. **Callum Fawkes** (EUSA 2023 1st) — 8 apps, 0.38 GPG -> boost `gpg` / `cupApps`
47. **Max Rowley Sanchez** (EUSA 2023 1st) — 8 apps, 0.38 GPG -> boost `gpg` / `cupApps`
48. **Charlie Shay** (EUSA 2023 1st) — 8 apps, 0.25 GPG -> boost `gpg` / `cupApps`

## 6. Season GPG Peaks (>=2.5 GPG, >=5 Scorer Apps)
49. **Katy Cutler** (Female, 25-26 w1st) — 7.22 GPG (9 scorer apps, best 10) -> boost `gpg` / `bestSeasonGpg`
50. **Cate Du Toit** (Female, 24-25 w1st) — 6.73 GPG (11 scorer apps, best 12) -> boost `gpg` / `bestSeasonGpg`
51. **Cate Du Toit** (Female, 23-24 w1st) — 6.38 GPG (8 scorer apps, best 12) -> boost `gpg` / `bestSeasonGpg`
52. **Katy Cutler** (Female, 24-25 w1st) — 6.25 GPG (8 scorer apps, best 10) -> boost `gpg` / `bestSeasonGpg`
53. **Imogen Smith** (Female, 23-24 w1st) — 5.56 GPG (9 scorer apps, best 11) -> boost `gpg` / `bestSeasonGpg`
54. **Ben Naish** (Open, 22-23 1st) — 5.0 GPG (9 scorer apps, best 12) -> boost `gpg` / `bestSeasonGpg`
55. **Sidney Gruber** (Open, 26-27 1st) — 4.83 GPG (6 scorer apps, best 7) -> boost `gpg` / `bestSeasonGpg`
56. **Imogen Smith** (Female, 24-25 w1st) — 4.4 GPG (10 scorer apps, best 7) -> boost `gpg` / `bestSeasonGpg`
57. **Liam Dawson** (Open, 24-25 1st) — 4.4 GPG (5 scorer apps, best 9) -> boost `gpg` / `bestSeasonGpg`
58. **Max Rowley Sanchez** (Open, 23-24 1st) — 3.9 GPG (10 scorer apps, best 10) -> boost `gpg` / `bestSeasonGpg`
59. **Andrei Delikatny** (Open, 21-22 1st) — 3.8 GPG (10 scorer apps, best 8) -> boost `gpg` / `bestSeasonGpg`
60. **Max Rowley Sanchez** (Open, 22-23 2nd) — 3.8 GPG (5 scorer apps, best 5) -> boost `gpg` / `bestSeasonGpg`

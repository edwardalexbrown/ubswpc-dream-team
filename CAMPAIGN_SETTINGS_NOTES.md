# Campaign Default Settings — Quick Notes

To change the default settings for **Campaign A (Draft / Monthly)** and **Campaign B (Collection)**, edit **`DEFAULT_CONFIG.campaign`** in `src/engine/config.js` (lines 39–69).

> **Dev Sandbox note:** Campaign A's Dev Sandbox panel also has its own UI defaults in `getDefaultDevSettingsA()` inside `src/ui/campaigns.js` — update those too if you want the Sandbox UI dropdowns to match.

---

## Campaign A: Draft / Monthly Campaign

| Setting | Key in `src/engine/config.js` | Current Default |
| :--- | :--- | :--- |
| Starters count | `campaignADeckSize` | `7` |
| Bench subs count | `campaignABenchSize` | `1` |
| Matches per run | `campaignAMatches` | `6` |
| Choices per outfield draft pick | `campaignADraftOfferSize` | `2` (`1 of 2`) |
| Extra GK guarantee | `campaignAGuaranteeGk` | `false` *(Pick #1 is always a 1-of-2 GK)* |
| 1s vs 2s draft weighting | `campaignAFirstTeamWeight` | `null` *(natural pool; `0`–`1` for custom)* |
| Draft card tier pool | `campaignADraftTierFilter` | `"all"` *(`"all"` \| `"career_only"` \| `"no_elite"`)* |
| Starting BUCS Points | `campaignAStartingBucsPoints` | `0` |
| BUCS Points per win | `bucsPointsPerWin` | `3` |
| Mid-match tactical subs / match | `campaignAMaxTacticalSubs` | `1` |
| Lives per run | `campaignAMaxLives` | `1` *(`1` = sudden death)* |
| AI difficulty curve | `campaignAAiDifficultyOverride` | `"escalating"` *(`"escalating"` \| `"campaign_easy"` \| `"campaign_medium"` \| `"campaign_hard"`)* |
| Wednesday Social skip cost | `socialSkipCost` | `2` |
| Chemistry Drill link tier | `chemistryDrillTier` | `2` |

### Campaign A Training Shop Costs (`shopCosts`)
- `respinPlayer`: `2`
- `benchUpgrade`: `2`
- `chemistryDrill`: `3`
- `buyRarityPrime`: `4`
- `buyRarityEusa`: `4`
- `buyRarityTalisman`: `5`
- `buyRarityImmortal`: `5`

---

## Campaign B: Collection Campaign

| Setting | Key in `src/engine/config.js` | Current Default |
| :--- | :--- | :--- |
| Active hand size (Best-of-5) | `campaignBDeckSize` | `5` |
| Matches per run | `campaignBMatches` | `6` |
| Matches per draft block | `campaignBMatchesPerDraft` | `2` *(redraft every 2 games)* |
| Minimum owned players required | `campaignBMinOwnedPlayers` | `20` |
| Completion reward (Keys) | `campaignBRewardKeys` | `2` |

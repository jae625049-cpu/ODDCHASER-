# IDEA ENGINE: generating "What If" premises that win

This is the idea-generation component. It turns what made the reference hits work into a repeatable generator, a scoring rubric and a pitch format. Claude runs it whenever the backlog has fewer than 5 unproduced ideas scoring ≥ 80, or when the user asks for new ideas.

**Files**
| File | Contents |
|---|---|
| `data/story/idea_matrix.json` | The premise matrix (axes, values, proven signals, saturation flags), title and thumbnail templates, rubric weights |
| `data/story/ideas_backlog.json` | Scored ideas. 25 were seeded on 2026-10-26 |
| `tools/ideas/novelty.py` | Lexical novelty check against competitor titles. Run with `python -I` |
| `data/story/competitors/*.txt` | Competitor title lists (`id\|duration_s\|views\|title`): 31 channels, 1,237 titles on 2026-10-26 |
| `data/story/patterns.json` | Story patterns. The rubric criteria "cost depth", "dilemma" and "sequel" come from here |
| `docs/story/STORY_BLUEPRINT.md` | What happens to a chosen idea next |

---

## 1. What wins: evidence from the title lists

View counts are from `novelty.py stats`. The multiple is relative to each channel's median, which corrects for channel size.

| Cluster | Winners (views, × channel median) | Read |
|---|---|---|
| **Time / perception** | Reaction Time 10x 4.5M (14.9×) · Reflexes 100x 351K (21.9×) · One Second Felt Like Ten 665K (2.2×) · Stop Time 593K (3.5×) · See 10 Seconds Into the Future 297K (10.2×) | The richest vein: 5 of the top ~15 outliers. Everyone has felt time slow down |
| **Body part × number** | 10x Faster 813K (4.8×) · Heart Beat 10x Faster 564K (19.4×) · 100x Stronger 240K | "Your [organ/trait] × N" is the cleanest title shape. A new body part gives a breakout even on small channels |
| **Intelligence** | 500 IQ 1.4M (4.6×) · IQ 10x Higher 865K (51×) · Knew Everything 82K (5.1×) | A universal fantasy. Late copies fade (1000 IQ: 16K, 1.0×) |
| **Iconic classic powers** | Turn Invisible at Will 454K (28×) · Shapeshift 342K · Teleport 309K · Fly 202K | Work on established channels. Saturated now |
| **No pain / invulnerable** | Stopped Feeling Pain 361K (12×) · Nobody Could Feel Pain 240K · Indestructible 234K | **Saturated:** 7+ channels have a "no pain" video, and most recent copies get under 2K |
| **Money mechanics** | Money Grew 10x Every Day 893K (5.6×) · $1 Every Time You Blinked 33K (52×) | An emerging cluster. The number is the hook |
| **Life reset** | Kindergarten With All Your Memories 388K · Time Loop 156K | A nostalgia angle. "Restart Your Life… Forever?" got 47K |
| **Underperformers** | Zombie Apocalypse 68K → 35K → 25K · Read Minds 75K · Walk Through Walls 70K · LeBron 5K · "(FULL MOVIE)" 24K / 19K · Hear 10x Better 4.6K | Scenarios, celebrities, compilations and senses-only powers don't travel |

**Seven laws of a winning premise.** Every rubric criterion traces back to one of these.
1. **Personal capability, not a scenario.** "You *are/can/have* X" beats "you're in place Y".
2. **A concrete number** (10x, 100x, 500, 10 seconds) in the title. That is 8 of the 10 biggest outliers.
3. **Instantly picturable in one shot.** The thumbnail and the cold open are the same image.
4. **Relatable everyday payoff** for a 13–25-year-old: school, chores, sport, games, money.
5. **Adjacent novelty beats pure novelty.** The biggest small-channel breakouts swapped *one* element of a proven family: heart instead of reaction time, reflexes ×100, IQ ×10. A brand-new power has no proven demand. A cloned power has no novelty.
6. **Built-in cost and dilemma.** The episode only works if the power itself causes the climax problem (see the blueprint, L4 and S1).
7. **The earliest clear version wins; sequels decay.** Part 2 is still above median; Part 3 roughly halves again. Clones of a title already done above 100K by a big channel underperform.

---

## 2. The premise matrix (generator)

An idea is one value from each axis. The full lists, with examples and proven signals, are in `idea_matrix.json`.

| Axis | What it is | Examples |
|---|---|---|
| **A. Power family** | What changes | time/perception · body multiplier · mind/skill · matter & energy · space/position · information HUD · biology · sound/senses · object rules · life-mechanic |
| **B. Number / multiplier** | The title hook | 10x · 100x · 1,000x · "10 seconds/minutes" · "N%" · "every day twice" · counts (3 slots, 10 copies) |
| **C. Everyday domain** | Where the perks live | school · home/chores · sport · part-time job · phone/gaming · family · friends/social media · transport |
| **D. Built-in cost** | The physics or biology bill | energy/calories · scaling (square–cube) · perception limits · momentum/inertia · time debt · sensory overload · side effects on others · can't switch off · conservation (it comes from somewhere) |
| **E. Planted limit** | What stays normal | body stays normal · senses stay normal · range · duration/cooldown · line of sight · must touch · silent · one at a time |
| **F. Dilemma archetype** | The climax choice | power-as-danger precision rescue · save the stranger vs keep the secret · the prize vs the person · moving harm elsewhere · truth vs kindness · sacrifice the power · corruption temptation |
| **G. Series potential** | What comes next | Part 2 number escalation · team role (scout, medic, tank, transport, intel, control) · counter-power villain |

**Combination rules**
- A + B must form a 3–7-word title. If the number feels forced, it belongs in the thumbnail badge instead (and the number-hook score drops).
- D must contain at least one *real, checkable number*. E must be able to cause F; check that F would not exist without E.
- Prefer an **adjacent-novelty move**: start from a proven family (Law 5) and change exactly one thing:
  - the **body part** (reaction → heart → eyes)
  - the **direction** (stop time → slow only what you look at)
  - the **target** (shrink yourself → enlarge objects)
  - the **sense of time** (future → past)
  - the **owner** (heal yourself → heal others but take their injury)
- Avoid any combination flagged `saturated` in `idea_matrix.json` unless the twist changes the dilemma completely.

---

## 3. Kill rules (any one rejects the idea)

1. A scenario or place with no personal power (zombies, a backrooms-style place, heaven, a celebrity's life).
2. Real people, brands or franchises in the title or the thumbnail.
3. Ad-unsafe core: drugs, sexual content, self-harm, gore, real tragedies or disasters, weapons as the main perk.
4. `novelty.py` verdict DUPLICATE against a title with ≥ 100K views, *and* no change to the dilemma.
5. The cold open can't show the power in one 3-second shot.
6. The climax doesn't need the planted limit.
7. Needs fluid, water or complex creature simulation that the engine can't fake (see feasibility in the rubric).

---

## 4. Idea scoring rubric (100 points)

Score honestly. When in doubt, take the lower anchor.

| Criterion | Pts | Max anchor | Mid anchor | Low anchor |
|---|---|---|---|---|
| **Number hook** | 10 | A multiplier or number is the premise and is in the title (10x, 100x, 10 minutes) | A number fits only the thumbnail badge (5) | No meaningful number (0–2) |
| **Instant visual demo** | 15 | One 3-second shot makes it unmistakable *and* is a thumbnail | Needs 2–3 shots or a card (8) | Needs explanation before it's visible (0–4) |
| **Relatable everyday use** | 10 | ≥ 4 obvious teen uses (school, home, sport, money) | 2–3 uses (5) | Only exotic uses (0–2) |
| **Perk breadth** | 5 | ≥ 6 distinct perks across home → world scale | 4 perks (3) | ≤ 2 perks (0–1) |
| **Cost depth** | 15 | ≥ 3 costs with real numbers, each showable as a gag, plus a "real problem" of a different kind (danger to others or identity) | 2 costs, or costs without numbers (8) | No real bill (0–4) |
| **Dilemma strength** | 15 | The power or the limit *itself* is the climax obstacle; binary with a price on both sides; a ticking clock comes from a rule | A dilemma exists but is external (8) | Hero just wins (0–4) |
| **Sequel / universe** | 10 | A Part 2 number escalation title, a clear team role and a counter-power villain all write themselves | 1–2 of those (5) | Closed story (0–2) |
| **Engine feasibility** | 10 | Existing sets, cards, FX and rig only | One small engine addition (6) | Needs fluids, creatures or deformation not supported (0–3) |
| **Novelty** | 10 | `novelty.py` score, adjusted for semantic overlap (lexical tool; see §5 step 4) | | |

**Thresholds**
- **≥ 85:** pitch now.
- **80–84:** pitch if the slate needs variety.
- **70–79:** keep in the backlog; try an adjacent-novelty twist.
- **< 70:** drop.

---

## 5. Procedure: 30 candidates → top 3 pitch

1. **Refresh** competitor lists if they are older than 7 days:
   ```
   python -I tools/ideas/novelty.py refresh
   ```
   Look for new channels about once a month:
   ```
   python -I tools/ideas/novelty.py search "what if you could" --n 40
   ```
   Then refresh with `--add <handle>` for any relevant NEW channel.
2. **Read the signal.** Run `python -I tools/ideas/novelty.py stats` and note any new outliers (≥ 5× channel median) from the last 30 days. Add their family to `idea_matrix.json → proven_signals`.
3. **Generate 30 candidates** in 3 batches:
   - **10 adjacent-novelty moves:** take the top 5 proven families and apply 2 of the 5 swap moves (§2) to each.
   - **10 matrix combinations:** pick an A × B × C × D × E × F combination, at least 2 from under-used families (sound, object rules, information HUD, biology).
   - **10 life-mechanic or number twists:** "every day twice", "$1 every time…", "N slots", "10 lives".

   Write each as a title plus a one-sentence logline in the form *mechanism → limit → dilemma*.
4. **Novelty pass.** Put the candidates in a temporary JSON file shaped `{"ideas": [{"title": …}]}` in the scratchpad, then run:
   ```
   python -I tools/ideas/novelty.py batch <file>
   ```
   The tool is **lexical**. Also judge semantic overlap by hand: "10 lives" ≈ "Respawn", "100% aim" ≈ "Never Miss", "heal others" ≈ "healing". Lower the novelty score where a premise is the same idea under different words, and record why in `novelty_note`.
5. **Kill pass.** Apply §3. Usually 30 → 18–22.
6. **Score** the survivors on the rubric, filling in all 9 numbers. Write the cost list and the dilemma line *before* scoring those criteria. If you can't write them, the score is low.
7. **Select the top 3 with variety.** Pick the highest score from **different power families**, and at least one adjacent-novelty move plus one pure-novelty idea. Break ties with dilemma strength, then visual demo.
8. **Pitch** each of the 3 in the format of §6, and append all scored ideas to `ideas_backlog.json` with `"status": "candidate"`. Keep the file sorted by `score.total`.
9. **After the user picks one:**
   - Set its status to `"chosen"`.
   - Fill in the blueprint's premise formula.
   - After release, record its views at 7 and 28 days in `results`.
   - Every 5 releases, compare the rubric scores with actual results and adjust the weights in `idea_matrix.json → rubric`.

---

## 6. Pitch format (one per idea)

```
TITLE         What If You …?                         (+ 2 alternates)
LOGLINE       One sentence: mechanism → what stays normal → what goes wrong.
COLD OPEN     The 3-second everyday shot that proves it.
NUMBERS       3 real numbers that carry the episode (baseline vs you).
COSTS         Problem 1 / 2 / 3 → the REAL problem.
DILEMMA       "A… or B." and why the limit causes it. Ticking clock.
CLIMAX        Which rule and plants win it; what it costs.
SEQUEL        Part 2 title · team role · counter-power for the cliffhanger.
THUMBNAIL     Character + expression · power visual · 1–2 word ALL-CAPS text ending in "." · number badge.
SETS / CARDS  Engine sets and card types needed; any engine addition.
SCORE         9-criterion breakdown + total; novelty verdict + closest competitor title.
```

**Title rules**
- Use the form "What If You [Could VERB / Were N× ADJ / Had N NOUN]?" or "What If Your [BODY PART] [Was/Were] N× [ADJ]?".
- 3–7 words. Title Case. The number as a digit, with a lowercase "x" ("10x").
- No "(Part 1)" in the first episode. Sequels escalate the number ("…10 Minutes…" → "…10 Years…") instead of saying "Part 2".
- No celebrities, brands or places.

**Thumbnail rules** (from the 3 references, translated to our engine)
- One hero, huge, with a smug or half-lidded expression. For the "too late" or "uh-oh" ideas, use a shocked face instead.
- One unmistakable power visual (a speed blur, a pause icon, a ghost echo, a split face).
- 1–2 ALL-CAPS words ending in a period, in white or yellow, that comment on the title rather than repeat it ("TOO SLOW." / "PAUSED." / "ALREADY HAPPENED.").
- An optional number badge in the top corner ("10×", "10 MIN").
- A night-city navy/purple background with one warm accent object.
- No real people, brands or products.

---

## 7. Series and universe planning

- Every idea records a **team role** (scout, medic, tank, transport, intel, control, stealth, support). Mix roles: the next three episodes should cover three different roles.
- Every idea records a **counter-power**, the thing that would beat it. The cliffhanger of episode N should reveal a counter-power that is episode N+1's idea (the perspective flip, X5).
- **Arcs:** plan at most 3 parts per premise. Release Part 2 within 2–5 days while Part 1 is still being recommended, and pin it at the top of Part 1's description.
- **Variety guard:** never two episodes in a row from the same power family, and never two corruption-variant episodes in a row.

---

## 8. Backlog snapshot (top 10 of 25, 2026-10-26)

All 25 are original premises written for this channel. Full details are in `ideas_backlog.json`.

| # | Title | Score | Novelty | Family |
|---|---|---|---|---|
| 1 | What If You Could See 10 Minutes Into the Past? | 90 | 10 NOVEL | time/perception |
| 2 | What If You Could Swap Places With Anyone? | 89 | 10 NOVEL | space/position |
| 3 | What If You Could Learn Any Skill in 10 Seconds? | 89 | 8 RELATED | mind/skill |
| 4 | What If Your Voice Was 100x Louder? | 87 | 8 RELATED | sound |
| 5 | What If You Could See Everyone's Stats? | 87 | 8 RELATED | information HUD |
| 6 | What If You Could Make Anything 10x Bigger? | 86 | 6 (tool 4 CLOSE to a 1K-view "Woke Up 10x Bigger") | object rules |
| 7 | What If You Could Jump 100x Higher? | 86 | 4 CLOSE (only an 886-view video) | body multiplier |
| 8 | What If You Could Copy Anything You Touch? | 86 | 9 NOVEL | matter |
| 9 | What If Your Eyes Were 10x Faster? | 86 | 5 (tool 3; adjacent to Reaction Time 10x) | time/perception |
| 10 | What If You Could Stretch 10x Longer? | 86 | 9 NOVEL (needs rig work) | body multiplier |

**Suggested first slate** (3 different families and roles):
1. *See 10 Minutes Into the Past* (intel). Its full outline is the blueprint's worked example.
2. *Swap Places With Anyone* (transport).
3. *Learn Any Skill in 10 Seconds* (support).

The cliffhanger of episode 1 already seeds photos of the "wall", "shattered windows" and "mid-swap" kids, which correspond to backlog ideas *Walk on Walls*, *Voice 100x Louder* and *Swap Places*.

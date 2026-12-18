# STORY BLUEPRINT: "What If" episodes (8–12 min, 2nd person)

This is the writing manual for every episode. Follow it top to bottom: premise → outline → plant ledger → draft → checklist → score. Don't start writing narration until the outline passes §9.

**Where it comes from**
- **Data:** a beat-by-beat teardown of IFOLOGY FILMS' three best videos: *10x Faster* (813K views), *Stop Time* (592K) and *Shapeshift* (340K, 22 min).
  - Transcripts: `data/story/transcripts/`
  - Annotated beats and measured stats: `data/story/beats/`
  - Pattern library with pattern IDs (H1, L3, …): `data/story/patterns.json`
- **Craft:** classic story principles (§2) applied concretely to this format.
- **Wider context:** `docs/research/script_analysis.md` covers 12 videos across channels and packaging. This document goes deeper on the three.
- **Rebuilding the data:** all scripts are in `tools/ideas/story_build/`. Run each with `python -I`.
  1. `dedupe.py` turns captions into segments.
  2. `build_transcript.py` uses the speaker overrides in `data/story/beats/src/speakers_*.json` to produce the transcripts.
  3. `beat_stats.py` combines the hand annotations in `data/story/beats/src/beats_*.json` with the shot cuts to produce `data/story/beats/*.json`.

> **Originality rule.** Never reuse a line, joke, character, organisation or catchphrase from the reference videos. That includes their recruiting organisation, their recurring stranger in a coat, their channel tagline, their sign-off line and their viral-clip title. We copy *structures*, never *content*. Every example in this document is written fresh.

---

## 0. The 12 laws, measured from the three hits

| # | Law | Measured evidence |
|---|---|---|
| 1 | **Open on a tiny everyday problem that the power fixes in one shot.** No intro and no title card first. | Cold opens of 11, 35 and 35 s: late for school, a spilled drink, a kitchen identity mix-up (H1) |
| 2 | **Say the title question word for word by 0:40**, then pivot straight into the mechanism. | Spoken at 0:11, 0:35 and 0:36 (T1) |
| 3 | **Say what changes, then what stays the same.** The part that stays the same is the planted limit, and it becomes the real problem. | The limit is flagged at 0:22 and called back at 4:24 in *10x Faster* (M1, L1) |
| 4 | **Explain with 1–3 real facts, each introduced by a teaser.** | 3 science anchors in the first 100 s of every episode (M2, M3) |
| 5 | **Rules and costs come as numbered lists.** Each item gets a number, a gag and a cheap fix. | 3–4 rules or problems per episode (L2, L3) |
| 6 | **Turn inside the turn.** After the costs: "none of that is the real problem." | Lands at 43–50% of runtime (L4) |
| 7 | **The climax is solved by knowledge, not raw power.** At least 3 plants pay off. | 6, 6 and 8 plant→payoff pairs (L5) |
| 8 | **Stakes stay flat, then fall off a cliff.** Stakes stay at 1–2/5 for the first ~25–45%, then jump to 5/5 at the crisis. | 5/5 reached at 63% and 75% in the 10-min episodes, 33% in the 22-min one. Stakes curves are in `beats/*.json` (E2) |
| 9 | **New information every ~25–40 s. A hard turn every ~80–120 s.** | Medians: new information 25 / 31 / 40 s; turns 79 / 120 / 225 s (R1, R2) |
| 10 | **Fast, dense narration with short witness quips.** | 181–193 wpm. Sentences average 8–9 words. 8–12% of words are dialogue, with a character line every 19–25 s (V1, K2) |
| 11 | **Numbers sell the fantasy.** | The top video has 3.8 numbers/min; the others 1.3 and 0.6. Always pair "normal vs you" (N1, N2) |
| 12 | **End big.** A public artefact, then the bigger world arrives, then a rule-breaking cliffhanger, then a 2-question CTA. | The bigger world arrives at 76–88%. The CTA is the last 16–22 s (X1–X4, A1) |

---

## 1. Pipeline (what Claude does for every episode)

1. **Premise.** Pick a pitched idea from `data/story/ideas_backlog.json` (or run `docs/story/IDEA_ENGINE.md`), then fill in the premise formula (§3).
2. **Outline.** Use the beat sheet for the target length (§4). Fill in every row's "must contain".
3. **Plant ledger.** List every setup, its payoff and the timestamps of both. The climax must cash at least 3 plants.
4. **Fact sheet.** Write every number used, with its source type, and double-check the arithmetic. If a number can't be verified, cut it.
5. **Checks.** Run the checklist (§9). Fix, then score with the rubric (§10). **Write only if the outline scores ≥ 80.**
6. **Draft.** Write the narration beat by beat with word budgets. After each beat, check the voice rules (§6).
7. **Visual plan.** Assign sets, cards and overlays per beat (§7). Every sentence must be picturable with our engine.
8. **Re-score the draft.** Fix anything below the rubric line, then hand off to the episode JSON (`public/episodes/<slug>/episode.json`).

---

## 2. Storytelling principles, applied to this format

Each principle has a short "in our format" rule. The beat sheet in §4 already encodes them all.

### 2.1 Story circle (Harmon): the spine of every episode
| Step | Meaning | Where it lives in a What-If |
|---|---|---|
| 1. **You** (comfort) | Ordinary teen life | Cold open: a normal morning, already with the power |
| 2. **Need/Want** | Something you want | Implicit want: an easier life, never being late, winning. State it once in a single sentence in the perk montage |
| 3. **Go** (unfamiliar situation) | Crossing into new rules | Mechanism, then the rules you discover (the power as a new world) |
| 4. **Search** (adapt, try and fail) | Learning the cost | Problems 1–3 plus the try-fail crash |
| 5. **Find** (get what you wanted) | Mastery | The training montage and the theme rule: you've "solved" the power |
| 6. **Take** (pay the price) | The crisis demands it | Dilemma and climax: the power at full strength would hurt someone, so you pay a cost |
| 7. **Return** | Back to normal life | Aftermath at home with family; the public artefact |
| 8. **Change** | You are different | One line showing you now act differently (look forward, slow down, tell the truth). Then the bigger world opens the next circle (sequel hook) |

### 2.2 "But / therefore", never "and then"
Each beat must connect to the next with **BUT** (a complication) or **THEREFORE** (a consequence). Read the outline aloud with those words between rows. If "and then" is the only word that fits, the beat is a list item: cut it, or give it a cause. The perk montage is the one place where "and" is allowed, and even there it should end on a **BUT**.
- Bad: "You run to school. And then you run to the store. And then you join soccer."
- Good: "You run to school, **so** you're never late. **But** at soccer you leave the ball behind, **so** you learn speed isn't control."

### 2.3 Want vs need, and character change
- **Want** (external): an easier, more impressive life using the power.
- **Need** (internal): the theme rule. Examples: restraint ("slow down before you have to"), honesty, staying yourself, looking forward instead of back.
- **Change** shows in the climax: you *choose* the need over the want. That means slowing down instead of showing off, telling the truth instead of hiding, or giving up the prize. In the corruption variant (E5), you choose the want and pay for it, and the cliffhanger punishes you.
- In 2nd person the change has to be shown through actions. One reflective sentence in the aftermath is enough.

### 2.4 Try–fail cycles
The power must fail you at least **three times** before the climax, with rising cost each time:
1. A comic fail (perk montage: the ball left behind, the couch breaks).
2. A costly fail (problems: shoes, calories, a missed turn into a pool).
3. A scary near-miss (real problem: the dog you only cleared by luck).

The climax succeeds *because* of what those failures taught you.

### 2.5 Setup → payoff (Chekhov) and the plant ledger
Every rule, odd detail, gag object and number in Act 1 is a loaded gun. Keep a ledger:

| Plant (what, time) | How it's flagged | Payoff (what, time) | Type |
|---|---|---|---|
| Limit stated at 0:30 | Short flag line ("keep that in your back pocket") | Becomes the real problem at 4:40, and the climax obstacle at 6:50 | Main loop |
| Gag object in the cold open | None (hidden) | Returns as the thing lost in the climax | Running gag |
| Kindness in the perk montage | The narrator calls it the best use of the power | Mirrors the climax choice | Moral benchmark |

Minimums: **5 plants, ≥ 3 cashed in the climax, 1 running gag paid in the aftermath, 1 open loop left open for the sequel.**

### 2.6 Escalating stakes and the rule of three
- **Scale ladder:** home → school → town → public/region → organisation/world. Each step uses a bigger engine set.
- **Stakes ladder:** comic (1) → inconvenient (2) → dangerous (3) → life or identity (5).
- **Rule of three:** three perks of rising scale, three problems of rising cost, three repetitions at the climax peak ("one row, two rows, three"). In every list of three, the **third** item is the longest or the strangest.

### 2.7 Curiosity gaps, open loops and re-hooks (YouTube retention)
- **Micro gap (every fact):** a 3–6-word teaser before the fact ("Now, the strange part.").
- **Beat gap (every 60–90 s):** each beat ends with a button that pulls into the next (a quip, a reversal, an ominous half-line).
- **Macro loops (the whole video):** at least one unresolved question must be open at every second. Open the next loop *before* closing the current one.
- **Re-hook map for 10 minutes:**
  - 0:25 the flagged limit
  - 1:25 the proof test
  - 2:30 a comic fail
  - 3:10 the "but" turn
  - 4:40 the real problem
  - 5:25 the theme rule
  - 6:05 the crisis
  - 6:50 the climax
  - 8:00 the knock / the bigger world
  - 9:10 the cliffhanger

  The gaps are never more than 90 s.

### 2.8 Ticking clock
Every climax needs a visible countdown. Our engine shows it as a `Stopwatch` overlay or a `clock` card. Examples: seconds until the truck arrives; an echo fading at 10:00; a cooldown timer; air running out.
- State the number twice: when it starts, and when it's almost gone.
- Make the clock come from a rule (the power's limit), not from coincidence.

### 2.9 Reversal and twist
- **Mid reversal (≈45%):** the real problem flips perks into danger.
- **Climax reversal:** the power itself is the danger, so you win by using *less* of it.
- **End twist:** the last beat breaks a rule the audience trusted (someone moves in frozen time; an echo looks back at you). Fair-play test: the twist must be explainable by something already shown.

### 2.10 Theme stated through a dilemma
Don't preach. Put the theme into a **binary choice with a price on both sides**, phrased in 2–6 words ("The trail... or the truth."). The theme rule (§3) gives the right answer, but it still costs something.

### 2.11 Satisfying cost at the climax
The win must cost something visible and proportionate:
- **Body:** melted shoes, a nosebleed, a headache, exhaustion.
- **Object:** a lost or broken thing, ideally the cold-open gag object.
- **Status:** exposure, a lost match, a lost prize.

Never have nobody pay, and never kill an innocent. Kids' and teens' content tolerates peril, not gore.

### 2.12 Sequel hook
The last 90 s turn the solved story into a bigger question:
1. A public artefact goes out.
2. Someone is watching it.
3. They arrive with an offer or a threat.
4. Something stronger appears that breaks a rule.

Design cliffhanger N so that it can become hero N+1 (X5).

---

## 3. The premise formula

Fill in every slot before outlining. If a slot is empty, the idea isn't ready.

```
TITLE      What If You [Could VERB | Were N× ADJ | Had N NOUN]?        (3–7 words, a number if possible)
MECHANISM  Your [specific body part/system] [changes by N].            (2–4 sentences, plain words)
STAYS      Everything else is normal, especially [LIMIT].              (the planted limit, flagged)
ANCHOR     [Animal/organ/machine] already does a tiny version: [fact + number].
LADDER     Normal [baseline number] → you [N×] → [3 picturable comparisons].
PERKS      Home: __ / School: __ / Job or money: __ / Sport or game: __ / Kindness: __ / Big flex: __
RULES      1 __ (test scene)  2 __ (test scene)  3 __ (test scene)
COSTS      1 [annoying] __ #__  2 [expensive] __ #__  3 [dangerous] __ #__   (each: number, gag, cheap fix)
REAL       [LIMIT] turns [perk] into danger for [someone else / your identity].
THEME RULE "[Practical instruction a teen could put on a sticky note]."
CRISIS     [Innocent of the planted category] in danger at [place], [ticking clock from a rule].
DILEMMA    "[A]… or [B]." Full power would [hurt them / expose you / cost X].
CLIMAX     Solved by [rule + plant + plant]. Cost paid: [body/object/status].
ARTEFACT   [Clip/headline] titled "[ironic opposite of the power]".
BIGGER     [Who watched it] arrives with [offer/threat]; [counter-power] breaks [rule].
CTA        Q1 What would you do first with __?   Q2 [story-debate question only viewers can answer]
```

**Premise tests.** All must be yes:
- A 13-year-old can say the premise in one breath.
- The cold open can show it in a single 3-second shot.
- The limit, not luck, creates the climax.
- There is at least one number a viewer could repeat to a friend.
- The dilemma could start an argument in the comments.
- Our engine can stage every beat with existing sets, cards and FX, or with one small addition.

---

## 4. Beat sheets

**Narration speed.** IFOLOGY measured 181–193 words per minute over the whole runtime, with almost no silence.
- **House target:** 175 wpm over the runtime. That leaves about 5% for 3–6 deliberate silent beats (dilemma, climax peak, cliffhanger) of 1.5–4 s each.
- **After choosing a voice,** time a 200-word sample. Set the budget to minutes × measured wpm × 0.95.
- Word counts below are at 175 wpm and already include room for the silences.

Legend:
- **N** = must deliver new information.
- **↻** = re-hook (a turn or an open loop) that must land in that window.
- **Cuts/min** are targets for the visual plan (§7).

### 4.1 Master beat sheet: 10:00 (≈ 1,710 words)

| # | Time | % | Beat | Words | Must contain | ↻/N | Cuts/min |
|---|---|---|---|---|---|---|---|
| 1 | 0:00–0:20 | 0–3 | **Cold open** | 55 | Prop close-up of an everyday problem → power fixes it in one visible move → witness confusion line (≤8 words) + deadpan answer. 1–2 unexplained oddities (H3) | N | 30–40 |
| 2 | 0:20–0:25 | 3–4 | **Title question** | 15 | "So, what if you…?" verbatim + mechanism pivot (vary the wording) | ↻ | — |
| 3 | 0:25–0:50 | 4–8 | **Mechanism + planted limit** | 75 | What changes (with the number); what stays normal; **flag line on the limit** | N ↻ | 15–20 |
| 4 | 0:50–1:25 | 8–14 | **Number ladder + science anchor** | 100 | Teaser → real precedent → baseline vs you → 3 rising comparisons → record-beating line | N | 15–20 |
| 5 | 1:25–1:50 | 14–18 | **Proof test** | 70 | A skeptical authority with an instrument (stopwatch, scale, test); triple look; 1–2 quips | ↻ | 20–30 |
| 6 | 1:50–2:30 | 18–25 | **Rules discovered** | 115 | 2–3 numbered rules, each with statement → test scene → comic consequence. *Simple powers: replace with "first day" discovery gags* | N | 18–25 |
| 7 | 2:30–3:10 | 25–32 | **Perk montage** | 115 | 4 perks of rising scale (home → school → job/sport → big); 1 kindness benchmark; 1 comic fail; 2 quips | ↻ | 25–40 |
| 8 | 3:10–4:40 | 32–47 | **"But" turn + Problems 1–3** | 265 | "But" pivot line; each problem: name → real number → 2–4 vivid consequences → cheap fix → family reaction. Order: annoying → expensive → dangerous-ish | N ↻ | 15–25 |
| 9 | 4:40–5:25 | 47–54 | **The real problem** | 130 | "None of that is the real problem" (reworded) → **callback to the planted limit using its keyword** → scary near-miss survived by luck | N ↻ | 10–18 |
| 10 | 5:25–6:05 | 54–61 | **Mastery + theme rule** | 115 | Teaser → animal or science analogy → training try-fail (friends help) → **theme rule stated as an instruction** | N ↻ | 12–20 |
| 11 | 6:05–6:30 | 61–65 | **For a while… then one day: crisis** | 70 | One compression line → specific day and place → innocent in danger → **ticking clock starts** (number) | ↻ | 18–25 |
| 12 | 6:30–6:50 | 65–68 | **Dilemma** | 55 + 2 s silence | Worked maths of the problem; why full power would hurt; binary line "A… or B." | N | 10–15 |
| 13 | 6:50–7:35 | 68–76 | **Climax** | 120 + 3 s silence | Executes the theme rule; cashes ≥3 plants; repetition run ×3; cost paid; object lost; understatement button | ↻ | 10–15 |
| 14 | 7:35–8:00 | 76–80 | **Aftermath + public reframe** | 70 | Physical cost close-up; family or innocent reaction; running-gag payoff; viral clip or headline with an ironic title; one "change" sentence | — | 15–25 |
| 15 | 8:00–9:10 | 80–92 | **The bigger world** | 205 | Watcher → knock, arrival or envelope; offer or threat; series cameos (≤5 lines) or our recurring stranger; family grounding line | N ↻ | 15–22 |
| 16 | 9:10–9:40 | 92–97 | **Cliffhanger** | 85 | A rule the audience trusted breaks; fear in someone strong; end mid-tension, then 1 s of black | ↻ | 10–15 |
| 17 | 9:40–10:00 | 97–100 | **CTA** | 50 | Q1 personal fantasy + Q2 story debate → comment ask → our sign-off | — | 3–6 |
| | | | **Total** | **≈1,710** | | | |

Turn positions compared with the data:

| Turn | Ours | Data |
|---|---|---|
| Costs begin | 32% | 26%, 50%, 23% |
| Real problem | 47% | 43–50% |
| Crisis | 61% | 56–63% |
| Climax start | 68% | 69–77% |
| Bigger world | 80% | 76–88% |
| CTA | 97% | 97–98% |

### 4.2 Compact: 8:00 (≈ 1,360 words)
Merge the rules into the proof test and perks. Use 2 problems plus the real problem. Shorten the bigger world.

| # | Time | Beat | Words | Notes |
|---|---|---|---|---|
| 1 | 0:00–0:18 | Cold open | 50 | |
| 2 | 0:18–0:22 | Title question | 12 | |
| 3 | 0:22–0:42 | Mechanism + flagged limit | 60 | |
| 4 | 0:42–1:10 | Number ladder + 1 anchor | 80 | |
| 5 | 1:10–1:30 | Proof test | 55 | |
| 6 | 1:30–2:15 | Rules-as-perks montage | 130 | Each perk reveals a rule; 1 comic fail |
| 7 | 2:15–3:30 | "But" + Problems 1–2 (3 if short) | 215 | |
| 8 | 3:30–4:05 | Real problem (limit callback) | 100 | 44% |
| 9 | 4:05–4:35 | Mastery + theme rule | 85 | |
| 10 | 4:35–4:55 | Crisis + clock | 60 | 57% |
| 11 | 4:55–5:10 | Dilemma | 40 + 2 s | |
| 12 | 5:10–5:50 | Climax | 110 + 3 s | 65–73% |
| 13 | 5:50–6:10 | Aftermath + artefact | 55 | |
| 14 | 6:10–7:05 | Bigger world | 160 | 77% |
| 15 | 7:05–7:40 | Cliffhanger | 95 | |
| 16 | 7:40–8:00 | CTA | 50 | |

### 4.3 Extended: 12:00 (≈ 2,070 words)
Add a **B-story** and a **failed first attempt** at the crisis. *Shapeshift* shows the longer format is "the 10-min scaffold, compressed, plus a bigger second half".

| # | Time | Beat | Words | Notes |
|---|---|---|---|---|
| 1 | 0:00–0:25 | Cold open | 70 | |
| 2 | 0:25–0:30 | Title question | 15 | |
| 3 | 0:30–0:55 | Mechanism + flagged limit | 75 | |
| 4 | 0:55–1:35 | Ladder + 2 anchors | 115 | |
| 5 | 1:35–2:00 | Proof test | 70 | |
| 6 | 2:00–2:50 | Rules 1–3 | 145 | |
| 7 | 2:50–3:35 | Perk montage | 130 | |
| 8 | 3:35–4:05 | **B-story:** the friend's secret or want | 85 | Becomes the crisis stake (C1) |
| 9 | 4:05–5:30 | "But" + Problems 1–3 | 250 | 34% |
| 10 | 5:30–6:15 | Real problem | 130 | 46% |
| 11 | 6:15–6:45 | **Quiet beat:** the cost felt; mom notices | 85 | A tone shift that lets the audience breathe |
| 12 | 6:45–7:25 | Mastery + theme rule | 115 | |
| 13 | 7:25–7:50 | Crisis + clock | 70 | 62% |
| 14 | 7:50–8:30 | **First attempt fails** (full power → it backfires) | 115 | Stakes up; the clock jumps |
| 15 | 8:30–8:50 | Dilemma | 55 + 2 s | |
| 16 | 8:50–9:40 | Climax (theme rule + plants) | 140 + 3 s | 74–81% |
| 17 | 9:40–10:05 | Aftermath + artefact | 70 | |
| 18 | 10:05–11:15 | Bigger world | 205 | 84% |
| 19 | 11:15–11:40 | Cliffhanger | 75 | |
| 20 | 11:40–12:00 | CTA | 50 | |

**Alternative arc (any length): the corruption variant (E5).** Replace beats 9–14 (10-min) with:
- tone shift (wonder and loneliness)
- trigger (humiliation or temptation)
- misuse ladder in 3 rungs, each justified by the same logic
- a friend acting as conscience who drifts away
- a heist, interrupted by an innocent in danger
- the **dark choice** (mirroring the kindness benchmark)
- a hollow aftermath

The bigger world then arrives to *confront*, not recruit. Use this for undetectable powers (time, invisibility, minds). Use it at most once every 4 episodes.

---

## 5. Per-beat rules, with fresh examples

The examples use a demo premise, **"What If You Were Magnetic?"**, so the voice stays consistent. None of these lines exist in the reference videos. Use them as models, not as text to paste.

### B1 Cold open (0:00–0:20)
- **Do:**
  - Start inside the action with "You…".
  - Make shot 1 a prop close-up.
  - Use one everyday problem and a fix in one move.
  - End on a witness line plus a deadpan answer.
  - Leave one oddity unexplained.
- **Don't:**
  - Use an intro, "Imagine…", a channel name or a title card.
  - Use heroics, danger or more than one location.
- **Example:**
  > You're late, and your keys are somewhere in this house. You hold out one hand. In the kitchen, something rattles, slides off the counter, bounces off the cat, and smacks into your palm. Keys. Also four spoons. Also every magnet off the fridge.
  > **Little brother:** Why is the fridge naked?
  > **You:** Not now.

### B2 Title question
- **Do:**
  - Say the exact title, then a pivot that promises the mechanism.
  - Overlay the title card on a wide shot of the main set.
- **Don't:**
  - Paraphrase the title.
  - Ask a second question unless it widens the scope (T2).
- **Example:**
  > So, what if you were magnetic? Not fridge-magnet magnetic. Let's see what that actually means.

### B3 Mechanism + planted limit
- **Do:**
  - Name the system that changes, with a number.
  - Name what stays normal.
  - Flag the limit with a fresh flag line (bank in §6.6).
- **Don't:**
  - Explain more than 3 things.
  - Use jargon without an image.
- **Example:**
  > Your body puts out a magnetic field as strong as a hospital scanner. You switch it on like flexing a muscle. But you can't aim it. It pulls on every piece of steel around you at once, and the closer something is, the harder it pulls. Half the distance, eight times the pull. Keep that in your back pocket.

### B4 Number ladder + science anchor
- **Do:**
  - Teaser, then a real precedent, then a baseline vs you comparison.
  - Use 3 comparisons in rising order.
  - End with a record-beating or myth-busting line.
  - Give every number a card or overlay.
- **Don't:**
  - State a lone number.
  - Stack more than 2 numbers in one sentence.
- **Example:**
  > Here's the wild part: some animals already sense magnetism. Sea turtles use Earth's field like a map. Earth's field is weak, about fifty millionths of a tesla. A fridge magnet: about five thousandths. A hospital MRI: three tesla, strong enough to yank an oxygen tank across a room. You: three tesla. Walking around. In sneakers.
- **Myth bust to answer the viewer's obvious question:**
  > And no, it doesn't pull the iron out of your blood. That iron is locked inside molecules, and barely magnetic at all.

### B5 Proof test (skeptic authority)
- **Do:**
  - Use a measurable test (instrument) and a triple look (instrument → you → instrument).
  - Have the authority demand a rerun or get suspicious.
- **Don't:**
  - Let the authority believe you immediately.
- **Example:**
  > The school nurse wants to check your heart rate. She clips the monitor on. The monitor flies off, sticks to the filing cabinet, and beeps at the wall.
  > **Nurse:** …Seventy-two. Apparently.

### B6 Rules discovered
- **Do:**
  - Number them ("Rule one…").
  - Discover each by testing, not by a mentor telling you.
  - Each rule gets one test scene and one gag.
  - At least 2 rules must return in the climax.
- **Example:**
  > Rule one: only steel and iron care. Aluminium soda cans ignore you. Gold ignores you. Your little brother's braces do not ignore you. You find that out at dinner.

### B7 Perk montage
- **Do:**
  - Order perks by rising scale.
  - Each perk is 20–35 words and ends on a button.
  - Include one kindness (the moral benchmark) and one comic fail.
- **Don't:**
  - Let it run longer than 45 s.
  - Let any perk be dangerous yet.
- **Example perk:**
  > You get a summer job at the junkyard. Nine hours of sorting metal. You do it in nine minutes, standing in the middle, arms out, like a very weird scarecrow.
- **Example kindness:**
  > A kid drops his house key down a storm drain. You lie on the curb, hold your hand over the grate, and fish it out without touching anything. He thinks it's a magic trick. Honestly, it kind of is.

### B8 "But" turn + Problems 1–3
- **Do:**
  - Use a one-line pivot (bank §6.6).
  - Each problem: name → number → 2–4 vivid consequences (rule of three, longest last) → cheap fix (deadpan two-beat) → family reaction.
- **Don't:**
  - Fix a problem with a new power.
  - Make any problem lethal yet.
- **Example problem:**
  > Problem two: everything with a magnetic stripe. Bank cards, hotel key cards, your mom's parking pass. One hug and they're blank. So you keep your arms to yourself at family events. It looks rude. It saves money.
  > **Mom:** Why is my card declined… again?

### B9 The real problem
- **Do:**
  - Reword the "none of that is the real problem" turn.
  - **Repeat the planted limit's keyword.**
  - Escalate the kind of danger (to others, or to identity).
  - Include a near-miss you survive by luck.
- **Example:**
  > But here's what actually scares you: you can't aim it. Remember, closer means stronger, eight times stronger at half the distance. At the crosswalk, a car stops a little too close. Its door panel bends toward you with a sound like a tin can. The driver stares. You walk away very, very fast.

### B10 Mastery + theme rule
- **Do:**
  - Teaser, then a nature or engineering analogy (card), then a training montage with 1 fail and friends helping.
  - State the **theme rule as an instruction**.
- **Example:**
  > So you study the one machine that controls this exact problem: a junkyard crane magnet. It doesn't grab everything. It drops into the pile, switches on for one second, lifts, and switches off. Short bursts. Close range. Then nothing. Your rule: pulse, don't pull.

### B11 Crisis
- **Do:**
  - Use one compression line, then name a specific day and place.
  - Put an innocent from the planted category in danger.
  - Start the clock with a number from a rule.
- **Example:**
  > For two months, you pulse. Nothing bends. And then, one Sunday at the street market, a delivery van with no driver starts rolling backwards down the hill toward the crowd. Eleven seconds until it reaches the stalls.

### B12 Dilemma
- **Do:**
  - Work through the maths of why full power fails or hurts.
  - Phrase the binary in 2–6 words.
  - Follow it with 1.5–2 s of silence.
- **Example:**
  > Full power would stop the van. It could also throw the pacemaker in Mr. Okafor's chest out of rhythm. He's standing four meters from you. The van… or the man.

### B13 Climax
- **Do:**
  - Execute the theme rule.
  - Cash ≥ 3 plants.
  - Include a 3× repetition run with SFX on each hit.
  - Show the cost on screen.
  - Lose the gag object.
  - Button it with an understatement about an object, never a person.
- **Example:**
  > You don't pull. You run, closer to the van and away from him. Eight times stronger at half the distance. You pulse. Once. The van lurches. Twice. It slows. Three times. It stops a hand's width from the fruit stall. Every key, spoon and coin in the market is now stuck to your hoodie. Including your brother's braces. He was not invited.

### B14 Aftermath + public reframe
- **Do:**
  - Close-up of the physical cost.
  - Running-gag payoff.
  - A public artefact whose title is the **ironic opposite** of the power.
  - One "change" sentence.
- **Example:**
  > By dinner, the clip is everywhere: "Kid Gets Covered in Cutlery, Stops Van." Nobody mentions the magnet. Turns out the strongest thing you did all day was switch it off.

### B15 The bigger world
- **Do:**
  - Show who watched the artefact.
  - Have them physically arrive (doorbell, van, envelope, stranger).
  - Make an offer or a threat.
  - Cameos ≤ 5 lines (series). Family grounding: one line.
- **Don't:**
  - Use the reference channel's organisation, coat stranger or recruitment pitch.
  - Our series bible is in §8.

### B16 Cliffhanger
- **Do:**
  - Break a trusted rule.
  - Introduce a counter-power or show fear in someone strong.
  - End mid-tension with 1 s of black before the CTA.
- **Example:**
  > Then every magnet on the fridge drops to the floor at the same time. Not pulled. Pushed. Someone out there doesn't attract metal. They repel it.

### B17 CTA
- **Do:**
  - Q1 is the personal fantasy.
  - Q2 is a story debate that only viewers of this episode can answer.
  - Then the comment ask, then our sign-off. Keep it to 15–20 s.
  - The like ask may be tied to the moral choice ("if you'd have saved the man too, …").
- **Example:**
  > So what's the first thing you'd pull if you were magnetic? And the one who pushes: are they coming to help you, or to stop you? Tell us in the comments. [SIGN-OFF]

---

## 6. Voice and writing rules

### 6.1 POV, tense, register
- **2nd person, present tense,** always. The viewer is "you".
- Other characters are "your mom", "your best friend Theo", "a kid in a yellow raincoat". Give names only to the 1–2 who matter.
- **Teen-world register.** Settings: school, home, chores, sport, part-time job, phones, games. Mild slang appears only in dialogue.
- **Reading level:** grade 2–4. Avoid polysyllabic words unless they are the science term, and explain those immediately.

### 6.2 Sentence rhythm
- Target an average of **8–9 words per sentence**.
- About 40% of sentences should be **≤ 6 words**, and fewer than 5% **≥ 20 words**. Long sentences are only for montage lists.
- **Action peaks:** runs of 2–4-word sentences. Then one longer sentence that releases.
- **Repetition run** at the climax: 3 hits, each with SFX.
- Start most sentences with a concrete subject ("You…", "The ball…", "Your mom…"). Avoid starting with "It is", "There is" or "This is" unless it's a punchline.

### 6.3 Comedy ratio
- **Character lines:** 25–32 per 10 min, almost all **≤ 8 words**. That is 8–12% of words, one line every 19–25 s.
- **Comic beats:** at least one every 45–60 s in Acts 1–2 and one every 90 s after the crisis. Never inside the dilemma.
- **Tools (K1–K9):**
  - deadpan two-beat
  - witness quip
  - narrator aside (1–3 per episode, < 10 words)
  - list of three with a twist on the third
  - literal physics gag
  - one friend pop-culture reference (gamer or anime register; generic or invented if a name might date)
  - one running gag with 2–3 appearances
  - laugh-then-silence before a serious turn
  - one understatement in the climax

### 6.4 Numbers
- **Density:** 2–4 numbers per minute in the first half, about 1 per minute after.
- **Always pair:** normal vs you, or the record vs you.
- **Familiar units for anything ≥ 3 digits:** football fields, school buses, phones, pizzas, a week of food.
- **2–3 worked sums per episode,** done in one breath (rate × amount = result → familiar unit). Check the arithmetic twice.
- **Round for speech** ("about fourteen thousand"), but keep the fact sheet exact.
- Say a number as digits on screen and as words in the voice-over.

### 6.5 Dialogue
- Dialogue is **reaction, not exposition**. The narrator explains; characters react.
- **Mom** gets 2–4 lines and must notice the hidden cost first.
- The **best friend** gets 3–5 lines (witness, translator, conscience or helper).
- The **skeptic authority** gets 1–2 lines.
- The **stranger or villain** speaks in short, calm sentences. Never monologue more than 3 sentences.

### 6.6 Transition bank (original phrasings; rotate them and never repeat within an episode)
- **Title pivot:**
  - "Let's see what that actually means."
  - "Here's what really changes."
  - "Here's the deal."
  - "Let's break it down."
  - "Here's how that would really go."
- **Limit flag:**
  - "Keep that in your back pocket."
  - "Hold on to that."
  - "File that away. You'll need it."
  - "That part is going to matter."
  - "Don't forget that one."
- **Callback:**
  - "Remember that back pocket?"
  - "That thing you filed away?"
  - "Here's where it matters."
- **Fact teaser:**
  - "Now, the strange part."
  - "This next bit is real."
  - "Scientists actually tested this."
  - "And it gets weirder."
  - "Here's a fact that sounds made up."
- **"But" turn:**
  - "That's the fun version. Here's the bill."
  - "Then the problems show up, one at a time."
  - "There's a catch. Actually, three."
- **Real problem:**
  - "Those are annoying. This one is dangerous."
  - "None of that is what keeps you up at night."
  - "And then you meet the real problem."
- **Compression:**
  - "For a few weeks, that's your life."
  - "It works. Mostly."
  - "For two months, nothing goes wrong."
- **Into the bigger world:**
  - "That night, …"
  - "Across town, somebody is watching the same clip."
  - "The next morning, there's an envelope."

### 6.7 Banned clichés and borrowed signatures
- **Narration clichés:**
  - "little did you know"
  - "in a world where"
  - "buckle up"
  - "but wait, there's more"
  - "fast forward to"
  - "long story short"
  - "needless to say"
  - "at the end of the day"
  - "the rest is history"
  - "everything changed"
  - "you won't believe"
  - "mind-blowing"
  - "game-changer"
  - "let that sink in"
  - "plot twist"
  - "with great power comes great responsibility"
  - "journey"
  - "unleash"
  - "embark"
  - "delve"
  - "testament to"
  - "suddenly" (name the event instead)
  - "literally" (outside dialogue)
  - "epic" / "insane" (more than once)
- **Reference-channel signatures (never use):**
  - their recruiting organisation's name
  - a mentor or stranger in a gray coat
  - their tagline about stories starting with "IF"
  - their "only the beginning" sign-off
  - their mechanism pivot phrased word for word
  - their exact plant-flag phrasing
  - their viral-clip title
  - their character tags (blue-hoodie telekinetic, orange-goggles flyer, headphones mind-reader, beetle-armour guy, red-cap strongman)
- **Brands and real people:** no product brands and no real celebrities in scripts or thumbnails. Use invented names ("the world's fastest sprinter" is fine; a named athlete is a fact anchor only, at most once, and never in a thumbnail).

### 6.8 Sign-off (ours)
Pick one and keep it forever:
- "See you in the next what-if."
- "Stay curious. Stay weird."
- "Every power has a price. See you next time."

The channel name and tagline are the user's call. Leave `[SIGN-OFF]` in the script until they decide.

---

## 7. Visual rules per beat

**Engine vocabulary:**
- **Sets:** `suburb`, `home`, `bedroom`, `classroom`, `cafeteria`, `void`, `city`, `park`, `stadium`, `rooftop`.
- **Cards** (navy explainers, `src/cards`): `stat`, `compare`, `distance`, `speed`, `clock`, `chain`, `rules`, `icon`, `title`.
- **Overlays:** `Stat` callout, `Stopwatch`, `Label`, `Bubble`, `Energy`, `TitleOverlay`.
- **FX:** ghosts, `Shockwave`, `SpeedLines`, `Sparks`, `DustBurst`, `Trail`, `Glow`.

**Measured cut rates:**
- 10-min episodes: 19–21 cuts/min overall (≈3 s shots, 9–10 words per shot).
- Comedy montages: 27–44 cuts/min.
- Explainer and card beats: 8–15 cuts/min.
- The 22-min episode's set pieces: 2.5–12 cuts/min, using held wides and slow camera moves.

**Rule of thumb:** one new visual per 1–2 sentences. Never hold a card longer than 6 s or a 3D shot longer than 8 s, except frozen tableaux and set-piece wides.

| Beat | Sets | Cards / overlays | Shot grammar |
|---|---|---|---|
| Cold open | `bedroom`/`home`/`classroom`/`cafeteria` | none | Shot 1: prop close-up (clock, phone, empty hook). Then mid on the hero, a power FX insert, and a witness two-shot. 6–10 shots in 20 s |
| Title question | Wide of the main set (`suburb` aerial, `classroom` wide) | `title` with `bg:false` over 3D | One 4–5 s wide, slow push-in |
| Mechanism + limit | `void` or the main set | `icon` (the body part), `chain` (what changes → what doesn't), `rules` for the limit if needed | Card, then a 3D demo shot of the change |
| Number ladder | 3D action plus cards | `compare` (NORMAL vs YOU), `speed`/`stat`/`distance`; `Stat` callout or gauge over 3D | Alternate card ↔ 3D every 3–5 s |
| Proof test | `stadium`/`park`/`classroom` | `Stopwatch` overlay, `stat` for the result | Authority close-up → instrument insert → hero → authority (triple look) |
| Rules | Where each test happens | `rules` card (current rule highlighted) before each test | Card 2–3 s → 3D test 6–10 s → gag reaction |
| Perk montage | Rising ladder: `home` → `classroom` → `suburb`/`city` → `park`/`stadium` | Occasional `Label` | 3–5 s shots, fastest cutting of the episode, SFX on each button |
| Problems 1–3 | 3D gag locations | One card per problem (`stat`/`compare`/`chain`) | Card → gag → fix → family reaction (a home close-up) |
| Real problem | `suburb`/`city` near-miss | `distance` or `chain` for the limit maths | Slow down: a longer POV shot, then a sharp near-miss |
| Mastery | `park`/`rooftop`/`stadium` for training | `icon` for the analogy (animal or machine), `rules` for the theme rule | Montage of 3 tries (fail, fail-ish, success) |
| Crisis | `park`/`suburb`/`city`/`stadium` wide → tight | `Stopwatch` or `clock` starts (it stays on screen until the climax ends) | Establishing wide, danger object insert, innocent close, hero reaction |
| Dilemma | Same set | `distance`/`clock` card with the maths | Hero face close-up; hold 1.5–2 s of silence |
| Climax | Same set, the biggest scale in the episode | `Stopwatch` overlay only. No full cards | Long moves, 10–15 cuts/min, 1 frozen-tableau or slow-motion beat max, SFX on each of the 3 repetition hits |
| Aftermath | Same set → `home` | Phone/video overlay with the viral title (`Label`) | Cost close-up (an object), family hug wide, phone insert |
| Bigger world | `suburb` night, `bedroom` window, `void` for reveals | Optional `title`-style caps text for an envelope or message | Slower; silhouettes; one dramatic reveal shot |
| Cliffhanger | `void`/`city`/`rooftop`/window | none | 2–4 shots, the last one a held close, then 1 s of black |
| CTA | Ensemble lineup or the hero close-up | `title` card with Q1/Q2 in caps (our wording) | One static or slow push-in shot |

**Thumbnail** (from the three references): one character, very large, with a smug or half-lidded expression (`Face` with `lid` 0.4–0.5, `mouth` 0.5, `size` 1.8). One visual of the power: a pause icon, a speed blur or a split face. 1–2 ALL-CAPS words ending in a period, which are **not** the title ("TOO SLOW.", "PAUSED."). An optional big number badge ("10×"). A night-city navy/purple background with one warm accent. No brands, no real faces.

---

## 8. Series bible (ours)

- **Hero:** our purple-hoodie stickman ("you"). Each episode's power belongs to a *different* "you". Earlier heroes return as cameos with one visual tag and one tic. Keep the cast list in `data/story/cast_bible.json` once episode 2 exists.
- **Recurring stranger (proposal):** the man with the yellow umbrella. He carries it closed, on sunny days, and he appears in echoes, reflections and the edges of frames. Calm, polite, ambiguous. His counter-power is foresight; he seems to know where you'll be. Reveal 1 new fact per episode and never his full motive.
- **The bigger world (proposal):** no organisation name yet. Early episodes hint at it through envelopes containing photos of other powered kids. Name it only when the user approves.
- **Sequel logic:** Part 2 titles escalate the number of the same premise ("…10 Minutes Into the Past" → "…10 Years Into the Past"). Stop at Part 3: the data shows each sequel roughly halves views.
- **Cliffhanger N → hero N+1:** the counter-power at the end of an episode should be a backlog idea, so the next episode answers it.

---

## 9. Script quality checklist (all must be yes)

**Premise and outline**
- [ ] Premise formula fully filled; all 6 premise tests pass (§3).
- [ ] The title is 3–7 words, with a number if at all possible.
- [ ] The limit is planted ≤ 0:50 with a flag line and called back by keyword at 45–55%.
- [ ] Plant ledger: ≥ 5 plants; ≥ 3 cashed in the climax; 1 running gag; 1 loop left open.
- [ ] Read the outline with "but/therefore" between beats. No "and then" links outside the montage.
- [ ] Stakes stay ≤ 2 until 45%, reach 5 by 60–65%, and stay at 5 for ≤ 25% of the runtime.
- [ ] Every beat is marked N or ↻. No gap > 40 s without N in the first 60%, and no gap > 90 s without ↻.

**Hook**
- [ ] Shot 1 is a prop close-up. The power is visible by 0:08. No intro or channel name.
- [ ] A witness line plus a deadpan answer close the cold open.
- [ ] The title question is said word for word by 0:40.

**Science and numbers**
- [ ] ≥ 15 numbers per 10 min, every one verified on the fact sheet, paired (normal vs you), and with a familiar unit where ≥ 3 digits.
- [ ] 2–3 worked sums, with the arithmetic checked twice.
- [ ] Each fact has a teaser line before it.

**Turns and climax**
- [ ] The "but" turn lands at 25–35%; the real problem at 43–50%; the crisis at 56–65%; the climax starts at 65–72%.
- [ ] The crisis has a ticking clock that comes from a rule.
- [ ] The dilemma is a 2–6-word binary with a price on both sides.
- [ ] The climax is won by the theme rule, not by more power. A visible cost is paid. The gag object is lost.
- [ ] The change sentence appears in the aftermath.

**Comedy and voice**
- [ ] 25–32 character lines per 10 min, ≥ 90% of them ≤ 8 words.
- [ ] A comic beat every ≤ 60 s before the crisis.
- [ ] 2nd person present throughout; average sentence 8–9 words; 35–45% of sentences ≤ 6 words.
- [ ] No banned clichés or reference signatures (§6.7). Run a search for each phrase.
- [ ] Word count is within ±5% of the budget for the target length.

**Ending**
- [ ] The public artefact has an ironic title. A watcher is shown. The bigger world physically arrives.
- [ ] The cliffhanger breaks a trusted rule and is fair-play (explainable by something already shown).
- [ ] The CTA is Q1 (fantasy) + Q2 (story debate), ≤ 20 s, with our sign-off.

**Production fit**
- [ ] Every beat maps to existing sets, cards and FX (§7), or lists the one engine addition it needs.
- [ ] At least one frozen tableau or slow-motion peak, one ensemble or crowd shot, and 8–14 cards per 10 min.
- [ ] The thumbnail concept follows §7 and its text is not the title.

---

## 10. Scoring rubric (100 points)

Score the outline before drafting and the draft before production.
- **≥ 85:** ship.
- **80–84:** ship after fixing the lowest category.
- **70–79:** rework the weakest two categories.
- **< 70:** rethink the premise.

| Category | Pts | Full marks when… | Half marks when… | Zero when… |
|---|---|---|---|---|
| Hook | 10 | Prop close-up; power visible ≤ 0:08; witness button; title by 0:25; an oddity seeded | Title at 0:25–0:40 or a weak button | Intro, a title card first, or the title after 0:45 |
| Premise clarity | 8 | Mechanism in ≤ 4 sentences, limit flagged, ladder of 3 comparisons | The limit is implicit | The viewer can't restate the power |
| Causality (but/therefore) | 10 | Every beat linked by consequence or complication | 1–2 "and then" links | A list of scenes |
| Setup/payoff | 10 | ≥ 5 plants; the climax cashes ≥ 3; running gag; fair twist | 3–4 plants or the climax cashes 2 | The climax uses something new |
| Escalation | 8 | Scale ladder across ≥ 4 sets; the stakes curve matches §9 | Stakes rise early or late | Flat or random stakes |
| Retention cadence | 10 | New information ≤ 40 s apart; re-hooks ≤ 90 s apart; an open loop at all times | One 60–90 s dry spell | Dry spells over 90 s |
| Comedy | 8 | 25–32 short quips; deadpan two-beats; running gag; an aside | Quips present but long or rare | Joke-free or jokes in the dilemma |
| Science and numbers | 8 | ≥ 15 verified, paired numbers; 2–3 worked sums; teasers | Fewer than 10, or unpaired | Wrong or made-up numbers (cap the total score at 70) |
| Dilemma and climax | 12 | The power is the danger; binary line; ticking clock from a rule; the theme rule wins; cost paid | A clock or the cost is missing | Won by luck or new power |
| Character | 6 | Want vs need, change shown; mom notices the cost; the friend has a function; a skeptic present | Roles present but flat | Only "you" exists |
| Ending | 5 | Ironic artefact → watcher → arrival → rule-breaking cliffhanger → 2-question CTA | Missing one element | No hook or no CTA |
| Voice and production | 5 | 2nd person present; sentence stats on target; ±5% words; every line picturable with the engine | Minor drift | Unfilmable or the wrong POV |

---

## 11. Worked example: an original 10-min outline

### "What If You Could See 10 Minutes Into the Past?"
*Novelty check (`tools/ideas/novelty.py`, 2026-10-26): NOVEL, 10/10, nothing similar among 1,237 competitor titles.*

**Premise formula**
```
TITLE      What If You Could See 10 Minutes Into the Past?
MECHANISM  Wherever you look, see-through "echoes" replay everything that happened there in the last
           10 minutes, layered over the present. Fresh echoes are bright; old ones are faint.
STAYS      You see the past, but you can't hear it or touch it. Echoes are silent, and at exactly 10:00
           they're gone. (Flag line: "Keep that in your back pocket.")
ANCHOR     You already see the past. Your brain shows you the world about a tenth of a second late.
           Moonlight is 1.3 seconds old. Sunlight is about 8 minutes 20 seconds old.
LADDER     Normal you: 0.1 s → looking at the Sun: 8 min 20 s → you: 10 minutes, anywhere
           (600 s vs 0.1 s = 6,000x).
PERKS      Home: never lose anything. Family: solve "who ate it". Job: mall lost-and-found champion.
           Game: unbeatable hide-and-seek. Kindness: a lost stuffed rabbit returned.
           Big flex: a muted movie ending (comic fail).
RULES      1 Echoes fade with age: newest = brightest, gone at 10:00.  2 Echoes stay where they happened.
           3 You can only watch: no sound, no touch.
COSTS      1 Crowds: 10 minutes of 300 people = a blizzard of ghosts (fix: lock onto one colour).
           2 Privacy: you see what nobody meant you to see.
           3 Fuel: the brain is 2% of your body weight but burns about 20% of your energy (fix: raisins).
REAL       The clock and the silence. The past is a trail that's always disappearing, and you're a witness
           nobody can believe.
THEME RULE "Don't chase the echo. Get to where it's going."
CRISIS     Your 6-year-old sister vanishes at the county fair; you notice at minute 4. Six minutes until
           her echo is gone.
DILEMMA    Running back to tell Mom and security costs the trail. Following alone costs the truth.
           "The trail… or the truth."
CLIMAX     Cut ahead instead of following (theme rule). Her echo fades one floor short (limit).
           The puppy's newer, brighter echo leads the rest of the way (Rule 1). Cost: a pounding head,
           and your phone falls 30 m (cold-open object).
ARTEFACT   Local news clip: "The Kid Who Never Looked Back." (Ironic: you only look back.)
BIGGER     That night, a 9-minute-old echo under the streetlight: a man with a closed yellow umbrella
           watching your window, then leaving an envelope of photos of other powered kids.
CLIFF      Just before his echo fades, he turns and looks at where you're standing now, and says
           something you can lip-read. An echo can't see you. This one does.
CTA        Q1 What would you look for first with 10 minutes of the past?
           Q2 The umbrella man: warning you, or hunting you?
```

**Want / need / change.**
- **Want:** never be wrong, never lose anything. Be the one who *knows*.
- **Need:** stop living in the replay. Act on what you know before it's gone, and trust family with the truth.
- **Change:** in the climax you run *ahead* of the evidence. In the aftermath you tell Mom one true sentence.

**Cast.**
- You (the established pure-black Stickman).
- Mia, 6, your little sister, in a yellow raincoat. She is the planted colour and steals your raisins.
- Theo, your best friend. He runs the cup game and is the training partner.
- Mom.
- Dad (one gag).
- A security guard (skeptic).
- The man with the yellow umbrella (new recurring stranger).
- A puppy named Biscuit.

**Plant ledger**

| # | Plant (time) | Flag | Payoff (time) |
|---|---|---|---|
| P1 | Phone found in the fridge (0:05) | hidden | The phone falls 30 m off the upper deck in the climax (7:25) |
| P2 | Echoes are silent (0:44) | "back pocket" flag | Muted-movie gag (2:20) → "a witness nobody can believe" (5:05) → lip-reading training (5:50) → cliffhanger lip-read (9:30) |
| P3 | Rule 1: newest = brightest (1:55) | rules card | The puppy's brighter echo saves the climax (7:15) |
| P4 | Cup game 20/20, odds 1 in 3.5 billion (1:35) | stat card | The guard's "how'd you know?", then Theo's "1-in-3.5-billion lucky" text (7:50) |
| P5 | Crowd fix: lock onto one colour, Mia's yellow raincoat (3:25) | shown | Finding Mia's echo in the fair crowd (6:30) |
| P6 | Raisins as brain fuel; Mia steals them (4:20) | running gag | Mia hands you her stolen raisins after the rescue (7:40) |
| P7 | Theme rule: get to where it's going (6:00) | rules card | Cutting across the empty stands (7:00) |
| P8 | Kindness: the lost stuffed rabbit returned to a kid (2:55) | narrator: "best thing you ever found" | Mirrors finding Mia (7:30). Same category: a small kid |
| P9 | The umbrella man in the background of the fair crowd, closed umbrella, sunny day (6:20) | none | Recognised in the night echo (8:10). Open loop for Part 2 |

**Beat-by-beat** (words at 175 wpm; ≈1,715 total)

| # | Time | Beat | Words | Content (key lines are original examples) | Visual plan |
|---|---|---|---|---|---|
| 1 | 0:00–0:20 | Cold open | 55 | Your phone isn't on the charger. You squint, and a see-through you from six minutes ago walks past, phone in one hand, milk in the other, and opens the fridge. Mia: "Why is your phone sweating?" You: "It had a long morning." | `home`: charger close-up → squint → cyan ghost actor (ghostOpacity 0.35) → fridge → two-shot with Mia. 8 shots |
| 2 | 0:20–0:25 | Title question | 15 | "So, what if you could see ten minutes into the past? Here's what really changes." | `title` (bg:false) over a `suburb` morning aerial |
| 3 | 0:25–0:50 | Mechanism + limit | 75 | Echoes layer over the present; bright when fresh, faint when old, gone at exactly ten minutes. "And one more thing: echoes are silent. You see everything. You hear none of it. Keep that in your back pocket." | `icon` eye card → `clock` (tick, label "10:00") → `home` shot with three ghosts of different opacity |
| 4 | 0:50–1:25 | Ladder + science | 100 | Teaser: "Here's the strange part: you already do this." Brain lag ≈0.1 s; the Moon 1.3 s; the Sun 8 min 20 s. "Normal you: a tenth of a second behind. Looking at the Sun: eight minutes. You: ten minutes, anywhere you look. Six thousand times further back." | `compare` (NORMAL 0.1 s vs YOU 600 s, "×6,000 FURTHER"), `stat` (8:20, label "SUNLIGHT IS THIS OLD"), `void` sun shot |
| 5 | 1:25–1:50 | Proof test | 70 | Theo's three-cup coin game while you wait in the hall. Twenty rounds, twenty wins. "The odds of that by luck: about one in three and a half billion." Theo: "Do it with your eyes closed." You: "That's… not how eyes work." | `bedroom`: cups insert → ghost of Theo's hands → Theo's face (triple look) → `stat` "1 IN 3.5 BILLION" |
| 6 | 1:50–2:30 | Rules | 115 | Rule 1: the dog's echo walks the yard, then blinks out mid-step at 10:00. Rule 2: from across the street you can't see the bakery's morning; you have to stand where it happened. Rule 3: you watch the last ten minutes of the family movie you missed, all faces and no words, and guess the ending wrong. Dad: "He was the brother?!" | `rules` card ×3 (current 1/2/3) → `suburb` yard ghost dog → `city` bakery → `home` couch ghosts |
| 7 | 2:30–3:10 | Perks | 115 | Never lose keys or earbuds again; the remote is under Dad. "Who ate the last slice?" The echo says: Dad. Dad: "I was… checking it." A mall lost-and-found job: 40 wallets back in a week. A kid's stuffed rabbit returned: "Best thing you ever found." Hide-and-seek: you're banned. | Fast montage: `home` → `city` mall front → `park`. `Label` "40 WALLETS / 1 WEEK" |
| 8 | 3:10–4:40 | "But" + Problems 1–3 | 265 | "That's the fun version. Here's the bill." **P1 Crowds:** lunch is ten minutes of 300 kids stacked into a blizzard of ghosts; you walk into a table. Fix: lock onto one colour and ignore the rest; you practise on Mia's yellow raincoat. **P2 Privacy:** Dad rehearsing a speech to his boss in the mirror 14 times; your teacher dancing alone in an empty classroom. You can't unsee it. Teacher: "Why are you smiling?" You: "Allergies." **P3 Fuel:** "Your brain is two percent of your body, but it burns about twenty percent of your energy. Run two timelines at once and you're starving by ten a.m." Raisins in every pocket. Mia steals them. Mom buys raisins by the tub. | `cafeteria` with a 30-ghost blizzard → yellow-coat isolation shot (others desaturated) → `home` mirror ghost → `classroom` ghost teacher → `compare` (2% weight vs 20% energy) → pocket insert |
| 9 | 4:40–5:25 | Real problem | 130 | "Those are annoying. This one is dangerous." Callback: *ten minutes, and silent*. Theo's bike is stolen from the school rack. You get there at 9:30, and see thirty seconds of a hood and a direction. Then it blinks out. Even if you'd seen a face, who believes "I watched the past"? "You're a witness nobody can believe, holding evidence that deletes itself." | `suburb` school rack → ghost thief fading (opacity ramp) → `clock` card (fast, "9:30 → 10:00") → Theo's face |
| 10 | 5:25–6:05 | Mastery + theme rule | 115 | Teaser: "So you study the best trackers on Earth." A bloodhound can follow a trail that's days old, and a good tracker doesn't just follow; they guess where the trail is going and cut the corner. Training: Theo walks random routes; you start at minute nine. Fail. Fail. Then you start predicting. Lip-reading on muted videos: "only about a third of speech even shows on the lips." Theme rule: "Don't chase the echo. Get to where it's going." | `icon` (dog/arrow) → `park` training ghosts → shortcut shot → `rules` card showing the theme rule |
| 11 | 6:05–6:30 | Crisis | 70 | "For a month, nothing in your house gets lost. Then, the county fair." You buy lemonade; Mia is gone. You notice at minute four. "Six minutes until her echo disappears." (Background: a man holding a closed yellow umbrella on a sunny day.) | `park`/`stadium` fair crowd wide → lemonade insert → empty spot → `Stopwatch` overlay "ECHO 06:00" starts and stays |
| 12 | 6:30–6:50 | Dilemma | 55 + 2 s | The yellow raincoat technique finds her echo chasing a loose puppy through a gap in the fence into the closed stadium. Mom is across the fairground; that's two minutes there and back, plus explaining something nobody believes. "The trail… or the truth." You text one line ("Stadium. Gate C. Trust me.") and run. | Crowd blizzard → yellow-coat isolation → fence gap → face close-up (silence) → phone text insert |
| 13 | 6:50–7:35 | Climax | 120 + 3 s | Her faint echo climbs ramp after ramp. At minute eight you stop following; she's going *up*, so you cut across the empty stands. Row after row. At 10:00 her echo blinks out a floor short. Nothing. Then a brighter shape: the puppy, two minutes old, running back and forth from one door. Newest is brightest. You follow it to the upper deck: Mia behind a broken railing, holding the puppy. One step. Two. Three. You pull her back. Your phone slips out of your pocket and falls thirty meters. It does not survive. | `stadium` empty: wide climb → ghost Mia fading → shortcut over the seats (long move) → black-out beat → bright ghost puppy → railing close → 3 step hits with SFX → phone fall insert. `Stopwatch` hits 00:00 |
| 14 | 7:35–8:00 | Aftermath | 70 | Your head pounds. Mia hands you a fistful of your own stolen raisins. A guard: "How'd you know where she went?" You: "Lucky guess." Theo's text: "1-in-3.5-billion lucky." The local news runs the stadium camera clip: "The Kid Who Never Looked Back." Change line: you tell Mom one true sentence about what you can see, and she just holds your hand. | `stadium` steps → raisins insert → guard → phone insert of the news title (`Label`) → `home` with Mom |
| 15 | 8:00–9:10 | Bigger world | 205 | That night you look down from your window: an echo nine minutes old, a man under the streetlight with a closed yellow umbrella, looking up at your window for eight minutes. He walks to your mailbox, leaves an envelope, and goes. Inside are three photos of kids you've never met: one standing sideways on a wall, one in front of shattered windows, one blurred mid-swap between a classroom and a rooftop. On the back: "They'll need someone who sees what happened." Mom, from downstairs: "Is your new phone in the fridge?" You: "I don't have a phone." | `bedroom` window → `suburb` night ghost under the streetlight (cool cyan, low opacity) → mailbox insert → envelope → 3 photo inserts (seeds for backlog ideas) → `home` stairs |
| 16 | 9:10–9:40 | Cliffhanger | 85 | You replay his echo once more, close up. At 9:40 of the echo, just before it fades, he turns and looks straight at where you're standing *now*. An echo can't see you. This one does. His lips move. Only a third of speech shows on lips, but you've practised. "I've already seen how this ends." Then 10:00. Gone. | Ghost face push-in → hero reaction → lip close-up → ghost dissolves → 1 s black |
| 17 | 9:40–10:00 | CTA | 50 | "So what would you look for first if you could see ten minutes into the past? And the man with the yellow umbrella: is he warning you, or hunting you? Tell us in the comments. [SIGN-OFF]" | `title` card with Q1/Q2 over the night `suburb` |

**Numbers fact sheet (verify before voicing).**
- Visual perception lags reality by roughly 0.1 s (≈80–100 ms).
- Moonlight takes about 1.3 s to reach Earth. Sunlight takes about 8 min 20 s.
- 600 s ÷ 0.1 s = 6,000.
- (1/3)^20 = 1 in 3,486,784,401 ≈ 1 in 3.5 billion.
- The brain is about 2% of body mass and uses about 20% of resting energy.
- Lip-reading: only about 30–40% of English speech sounds are distinguishable on the lips.
- Bloodhounds can follow scent trails that are days old.
- 300 students and 30 m are story numbers, not facts. Say them as story.

**Re-hook map (gaps):**

| Time | Re-hook | Gap |
|---|---|---|
| 0:44 | limit flag | — |
| 1:35 | 1 in 3.5 billion | 51 s |
| 2:20 | wrong movie ending | 45 s |
| 3:10 | the bill | 50 s |
| 4:40 | dangerous | 90 s |
| 6:00 | theme rule | 80 s |
| 6:20 | 6-minute clock | 20 s |
| 6:50 | trail or truth | 30 s |
| 7:15 | the puppy's brighter echo | 25 s |
| 8:00 | the umbrella echo | 45 s |
| 9:30 | the echo looks at you | 90 s |

No gap is longer than 90 s.

**Escalation.**
- **Scale:** `home` → `bedroom` → `suburb`/`city` → `cafeteria`/`classroom` → `park` fair → `stadium` → night street (the bigger world).
- **Stakes:**
  - 1 until 3:10
  - 2 during the problems
  - 3 at the bike theft (4:40, 47%)
  - 5 from Mia's disappearance (6:05, 61%) through the climax
  - 4–5 in the cliffhanger

**Production notes.**
- Echoes use ghost actors (cool cyan, opacity mapped to age: 1 min = 0.6 → 9 min = 0.12).
- The crowd blizzard uses 20–30 low-opacity ghosts on looping walk paths.
- The yellow-coat isolation shot uses a desaturating grade on everything except Mia's ghost.
- The `Stopwatch` overlay runs from 6:05 to 7:35.
- No new sets are needed.
- Engine additions: none required. Nice to have: an opacity-over-time helper for ghosts.

**Thumbnail.**
- Hero close-up with a half-lidded smirk, one eye glowing cyan.
- Behind him, a faded cyan ghost of himself mid-step.
- Text: "ALREADY HAPPENED." Number badge: "10 MIN".
- Night suburb background, warm porch light as the accent.

**Description draft.**
> Seeing the past sounds like a superpower. Until the past starts disappearing. Who do you think the man with the yellow umbrella is? Tell us below. ▶ [related episode link]

**Self-score (outline):**

| Category | Score |
|---|---|
| Hook | 9 |
| Premise | 8 |
| Causality | 9 |
| Setup/payoff | 10 |
| Escalation | 7 |
| Retention | 9 |
| Comedy | 7 |
| Numbers | 7 |
| Dilemma/climax | 11 |
| Character | 5 |
| Ending | 5 |
| Voice/production | 5 |
| **Total** | **92/100** |

- **Weakest:** number density (≈12 numbers). Add 3 more verified numbers in the problems.
- **Also weak:** escalation. The fair is a big jump, so add one town-scale perk.

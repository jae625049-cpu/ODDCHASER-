# Script, Narrative & Packaging Analysis: 3D Stickman Longform References

Scope: 12 videos from 5 faceless stickman channels. This covers script, narration, structure and packaging only (visual analysis is separate).
Analysis date: 2026-10-26. All view counts come from yt-dlp metadata, or from the channel listings in `research/meta`.

## Method and caveats

- **Captions.** Ifverse uploads clean manual subtitles (`en.vtt`/`en.srt`), and I used those for text and timing. Its `en-orig` files are ASR (speech recognition), which I used only for `[music]` tags and as a cross-check. For IFOLOGY and all of cluster B, `en` and `en-orig` are the same ASR track in rolling format, so I deduplicated it to the newly added line of each cue. spITWqYE53Y has no caption track.
- **No-narration %.** This is the sum of all gaps longer than 2 s between speech intervals, including any lead-in and tail. For ASR without word timing, I capped each line's speech end at a words × 0.28–0.42 s estimate. The result is robust: IFOLOGY comes out at 0–1% across all settings. On Ifverse, ASR gives 15–23% and manual subtitles give 18–30%.
- **Cluster B is effectively wordless.** Its "script" is on-screen text: captions, inner-voice text, speech bubbles and HUD counters. For those films I reconstructed the script from the description chapters, which are written as story lines, and from the 24-frame overview and 48 s hook contact sheets in `research/sheets`. I could not count on-screen words exactly, so the counts are estimates.
- **No heatmap or retention data** was present in any info.json.
- **All channels are very young.** Upload dates fall between 2026-09-27 and 2026-10-26. Each channel's breakout was among its first 1–8 uploads, which suggests a niche that the algorithm is actively pushing right now, with copycats arriving fast (see §6).
- **Tools.** Scripts are in `scratchpad/tools`: `extract_meta.py`, `captions.py`, `compact.py`, `ngrams.py`, `turns.py`, `packaging.py`, `perminute.py`, `gap_sensitivity.py` and `shots.py`. Derived stats (`stats.json`, `meta.json`, and per-video `*.tags.txt` gap and music timelines) are in `research/derived`. Full deduplicated transcripts are not kept; running `captions.py` against `dl` regenerates them.

## TL;DR

- **The two clusters are different products.**
  - **A ("What If")** is a narrated 2nd-person, present-tense story. IFOLOGY runs wall-to-wall at about 185 wpm. Ifverse is clipped and cinematic, at about 100–115 wpm with 18–30% silent action beats.
  - **B (motivational)** is a silent film: music plus on-screen text. It has only 0–29 spoken words per film, mostly whispered "inner voice" lines, and 89–100% of runtime has no narration.
- **Winning A formula.** The video opens on a 5–15 s cold-open demo of the power in a mundane moment. It then asks the title question verbatim between 0:11 and 0:37, and moves into "Here's how it works" with real numbers and science. Next comes a perk montage, then a "but" turn into rules and costs, with a limitation planted early that pays off later. One high-stakes set piece forces a moral choice, often "save the kid" versus the prize. The video ends on a recruitment or villain cliffhanger and a two-question comment CTA.
- **Winning B formula.** The film opens on a one-line title card that states the flaw. It shows a looping failure ritual with a DAY-N or score HUD and a shadow "inner voice" that whispers 2–5-word temptations. Then comes rock bottom, a tiny "Day 1" action and a grind montage with a relapse. The ending is a bookend that reverses the opening line, followed by an antithesis aphorism and a title card with a binary-choice tagline.
- **Packaging winners.**
  - A: "What If You [Were N× ___ / Could ___ / Had N ___]?" with a concrete multiplier. Top examples: Ifverse "Reaction Time Was 10x Faster" (4.5M, 15× channel median) and "500 IQ" (1.4M); IFOLOGY "10x Faster" (813K, 4.8× median).
  - B: an ALL-CAPS single word plus "| An Animated Short Film" (DISCIPLINE 5.1M, 55× median), or "X Is Killing You." (1.0M). Lust/porn, discipline and dopamine dominate.
- **Recommendation.** Make the primary format **A at 8–10 min, Ifverse-style**: about 1,250 words, sparse and punchy, with IFOLOGY's explicit rules and problems scaffolding. It has the higher median (171K–301K vs 34K–108K for B), a more consistent floor, mid-roll eligibility, an unlimited topic matrix and series or universe mechanics. **B** is a cheap, high-variance side lane: it gets more views per produced minute, but it is hit-driven, short (no mid-rolls), its topics are ad-sensitive and copycats are saturating it.

---

## 0. Dataset

| Video | Channel | Dur | Views | Age (d) | Views/day | Like % | Comments/1k |
|---|---|---|---|---|---|---|---|
| MroF1XmHOZw "Reaction Time 10x Faster" | Ifverse | 7:13 | 4.58M | 19 | 241K | 1.18 | 0.70 |
| 4kHPfx6Gy00 "500 IQ" | Ifverse | 8:56 | 1.40M | 12 | 117K | 1.44 | 1.21 |
| B2kgO-UOs8w "5x Weaker Gravity (FULL MOVIE)" | Ifverse | 24:21 | 18.9K | <1 | n/a | 2.60 | 6.51 |
| y300HjYnHPw "10x Faster" | IFOLOGY | 10:19 | 813K | 11 | 74K | 0.91 | 0.60 |
| YznR5NmI3bc "Stop Time" | IFOLOGY | 10:10 | 592K | 10 | 59K | 1.36 | 1.31 |
| RxAhxw6Emec "Shapeshift" | IFOLOGY | 22:06 | 340K | 5 | 68K | 1.18 | 1.32 |
| 8atK0pF4oJY "DISCIPLINE" | Day One | 2:38 | 5.18M | 29 | 179K | 1.83 | 0.35 |
| WVBLVdNaJvo "Lust Is Killing You." | Day One | 3:20 | 1.02M | 8 | 127K | 1.47 | 0.95 |
| ZBOrlg7_YV0 "LUST VS LOVE" | Monk Mode | 2:51 | 2.15M | 8 | 269K | 1.79 | 1.02 |
| spITWqYE53Y "LUST PART 2" | Monk Mode | 3:31 | 552K | 9 | 61K | 1.17 | 0.97 |
| NeWlC4bJTMs "1 MINUTE" | Last Soul | 4:59 | 747K | 15 | 50K | 1.42 | 0.57 |
| C4D0wtHzLJM "He Was Always Connected…" | Last Soul | 5:33 | 19K | 12 | 1.6K | 1.98 | 3.83 |

---

## 1. Narration density and silence

| Video | Text source | Spoken words | WPM over runtime | Speaking rate | No narration (gaps > 2 s) | First voice | Where the silences are |
|---|---|---|---|---|---|---|---|
| IFOLOGY y300 (10x Faster) | ASR | 1,917 | **186** | ~189 | **~0%** | 0:00 | none; wall-to-wall VO |
| IFOLOGY Yzn (Stop Time) | ASR | 1,833 | **180** | ~185 | **~1%** | 0:00 | one 6 s gap before the CTA |
| IFOLOGY Rx (Shapeshift) | ASR | 4,262 | **193** | ~196 | **<1%** | 0:00 | none |
| Ifverse MroF (Reaction 10x) | manual | 704 | **98** | ~165–200 | **30%** (ASR: 23%) | 0:01 | 10 gaps ≥ 5 s, all action beats: catches, table tennis, baseball, boxing (9 s), and the dive at 5:31 (10.6 s, the longest, at the moral choice) |
| Ifverse 4kHP (500 IQ) | manual | 1,021 | **114** | ~166 | **18%** (ASR: 15%) | 0:01 | many 2–5 s breaths, plus 10.4 s (7:18, arrest/door) and 13.8 s (8:20, hacker-typing reveal before the cliffhanger) |
| Ifverse B2kgO (Full Movie) | manual | 1,529 | **63** | ~162 | **56%** | 0:06 | dialogue only, no narrator; silent sequences of 15–50 s (arrival wonder at 2:33–3:24, chase at 17:00–17:37, climax at 18:33–19:21) |
| Day One 8atK (DISCIPLINE) | ASR | ~29* | 11 | n/a | **90%** | 0:16 | music throughout; voice only in short whispers or sung fragments |
| Day One WVBL (Lust Is Killing You) | ASR | 18 | 5 | n/a | **95%** | 0:47 | only the "inner voice" whispers (2–3-word lines) |
| Monk Mode ZBO (LUST VS LOVE) | ASR | 1 | 0.4 | n/a | **99.6%** | 2:10 | a single "Oh." Everything else is music plus on-screen text |
| Monk Mode spIT (LUST PART 2) | none | n/a | n/a | n/a | (no caption track; consistent with wordless) | n/a | n/a |
| Last Soul NeWl (1 MINUTE) | ASR | 5 | 1 | n/a | **99%** | ~2:00 | sighs and panting as SFX; dialogue appears as on-screen speech text |
| Last Soul C4D0 | ASR | 4 | 0.7 | n/a | **99%** | n/a | "Shh" twice |

\*Some of the DISCIPLINE ASR is likely vocal music or affirmation lines rather than story VO.

**Music.** In cluster A, ASR inserts a `[music]` tag every 10–20 s for the whole runtime (32–58 tags per video), which means a continuous music bed under the narration. There are no music-only sections except the Ifverse action beats listed above. Cluster B is 100% music-driven: `[music]` cues cover the whole film, punctuated by diegetic SFX (`[bell]`, `[sighs and gasps]`, `[panting]`).

**Dialogue share in A.**
- IFOLOGY: about 8–11% of words sit in short character turns. That is 23–65 turns per video, or one quip every ~25 s, each line of 8 words or fewer.
- Ifverse: about 20–25% of words are character dialogue, estimated by reading. This includes in-world "he" lines from commentators and news anchors that show public perception.
- Ifverse full movie: 100% character dialogue with no narrator, told in 3rd person.

**Words per shot** (cut data from `report.json`): IFOLOGY 9–17 words/shot at 11–21 cuts/min, Ifverse 8–10 words/shot at 11–12 cuts/min. Plan roughly one new visual per sentence or two.

---

## 2. Voice, POV, tense, sentence length and tone

### Cluster A

| Metric | IFOLOGY (3 videos) | Ifverse short (2 videos) | Ifverse full movie |
|---|---|---|---|
| POV / tense | 2nd person, present (~90% present-tense "be" forms) | 2nd person, present | 3rd person, dialogue |
| Avg sentence length (words) | 8.2–9.0 (median 7–8) | 4.6–5.1 (median 4) | 4.4 (median 4) |
| Sentences ≤ 6 words | 40–46% | 70–80% | 79% |
| Sentences ≥ 20 words | 3–7% (run-on montage lists) | 0% | <1% |
| Flesch-Kincaid grade (approx.) | 2.1–2.4 | 1.6–1.7 | 0.5 |
| Polysyllabic words | 3–5% | 5–6% | 3% |
| "you/your" per 100 words | 7.2–9.2 | 7.8 | 5.0 |
| Questions per minute | 0.9–1.6 | 1.8–1.9 | 1.3 |
| "but" per minute | 0.5–1.1 | 0.4–0.7 | 0.2 |

**IFOLOGY's voice** is a chatty, deadpan, teen-world explainer.
- **Setting.** Stories happen at school, at home with mom and the best friend, at soccer and pizza delivery, with gamer and anime references.
- **Facts.** Every perk or problem is anchored to a real number or study: a famous sprinter's top speed, cheetah grip, GPS time drift, cuttlefish, dog-nose receptors, calorie maths.
- **Comedy.** Gags work as setup, a deadpan two-beat (a short claim, then a short contradiction), then a short character quip.
- **Tone shift.** Around 60% of the runtime the tone turns earnest or dark: a rescue, a villain arc, a missing friend.
- **Explicit scaffolding.** These are its recurring transitions, as patterns (only four are quoted verbatim):
  - "So, what if you…? Here's how it works." This is the pivot from the cold open, used in all 3 videos.
  - A teaser for the strange part before the science fact.
  - Enumerated "Rule N" and "Problem N" lists, with up to 4 of each per video.
  - "Remember that. It matters later." This plants a callback; "remember" appears 7× across 3 videos.
  - "But here's the thing…", which sets up a reveal that the costs so far aren't the real problem.
  - A "for a while it works → and then one day…" bridge into the set piece.
  - A "that night, a knock at the door" bridge into the universe hook.
  - Every episode closes on "…because this is only the beginning," plus a channel tagline.

**Ifverse's voice** is a clipped, cinematic "trailer" voice that uses fragments, ellipses and silence for timing.
- **Number-contrast couplets.** A normal-person figure, then a one-word "You?", then a one-word or one-number payoff.
- **One-word payoffs.** A single verb or noun is repeated as a rhythm across 3–4 quick events.
- **Listicle framing.** One video structures its perks and costs as Plus/Minus items. Its thesis is two words: "Amazing. And awful."
- **Cost beats.** One-line pivots: a 2–3-word question or statement introducing the cost or catch.
- **Time-jump cards** ("N years/days later").
- **Emotional core.** Family (a mother scammed out of a university fund) or a stranger child, which leads to a moral choice framed as a short binary: "The ball… or the boy."
- **Callbacks.** It plants character tics early (no excitement ever "sparks"; laughing a beat late) and pays both off in the last minute.

**Ifverse full movie** is a different genre: a character drama (an 18-year-old pulled to another planet, a mother's secret, a law and a villain-turned-ally) carried entirely by dialogue and silent sequences. It uses an invented-language greeting as an emotional refrain, about 10 times.

### Cluster B: text and inner-voice grammar

- **Narrator captions.** White text, 3rd person past tense, 4–9 words per card, often a two-line antithesis with the second line bold. The shape is "He had done X a thousand times. / He had never done Y once."
- **Inner voice.** A shadow or demon figure, red on Day One and pink/magenta on Monk Mode, appears as handwritten text and occasionally as a whisper. It always speaks 2–5-word, 2nd-person, present-tense lines. Four tactics rotate:
  1. delay ("tomorrow")
  2. identity attack ("you're lazy")
  3. permission ("you earned it")
  4. minimisation (it's only once, it's already lost)

  On LUST PART 2 the voice learns to imitate the hero's own voice, which escalates its tactics.
- **HUD counters** are a story device: DAY 1 → DAY 412 → DAY 0, SEEN 1,512 / KNOWN 0 → KNOWN 1, alarm 5:00, 3:17 AM, 1% battery, a crossed-out 10K-EVERY-DAY calendar. The counter provides progress, time compression and the twist.
- **Diegetic text** carries a lot of story and needs no VO: phone chats, sticky notes, speech bubbles.
- **Vocabulary** is grade 1–2, with concrete nouns (alarm, mirror, stairs, umbrella, shoes).

**Per-channel differences in B:**
- **Day One** has a pure-black minimal world, a red demon and an abstract-noun theme.
- **Monk Mode** uses the same grammar with colour and pink "lust" demons, and adds a romance counterpart. Its breakout, LUST VS LOVE, is the only one built around a real person to "look up" at.
- **Last Soul** uses silhouettes and naturalistic sets. It relies more on character dialogue shown as on-screen speech, relationship and family themes, and a philosopher quote card. It runs longer (5–5.5 min).

---

## 3. Hooks: first 15, 30 and 60 seconds, and the title payoff

### Cluster A (all start talking within the first second)

| Video | 0–15 s | 15–30 s | 30–60 s | Title question spoken |
|---|---|---|---|---|
| Ifverse Reaction 10x (4.5M) | Two instant demos: catches a fly, then catches a falling cup before it starts to fall (29 words) | A friend's amazed line, then the stat contrast: normal 0.25 s vs you 0.025 s (53 words by 0:30) | "Here's how it works" (brain fast, muscles not), then the ruler test with a 30 cm vs 3 mm contrast | 0:34 |
| Ifverse 500 IQ (1.4M) | Gadget demo: phone rebuilt at breakfast, signal underground, tea still hot (38 words) | IQ scale facts (100 / 140 / 160), then the "You?" + 500 reveal (63 words) | Mom dialogue gag, then the amazing/awful thesis at 0:48 | ~0:48 (paraphrased) |
| IFOLOGY 10x Faster (813K) | Late for school, at the desk before the bell, then a 2-line quip (50 words) | Mechanism, plus the planted limit: eyes and brain stay normal, and that matters later (97 words) | Speed numbers vs a car and the world's fastest sprinter, then the track-trial scene starts | 0:11 |
| IFOLOGY Stop Time (592K) | Spilled juice freezes mid-air and the whole cafeteria freezes (40 words) | Fixes the juice, time resumes, friend confused (84 words) | Science: stopped-clock illusion, GPS clock drift, animal perception (the "three problems" turn follows at ~1:30) | ~0:33 |
| IFOLOGY Shapeshift (340K) | Two moms in the kitchen; dad runs an identity test (54 words) | A kid's voice comes out of "mom"; the dog barks only at you (100 words) | Cuttlefish science, then the idea that the whole world becomes a costume store | ~0:37 |
| Ifverse Full Movie (18.9K, <1 day old) | Waking up and insisting it's a dream, then a 15 s silence | Flashback card to Earth, earlier that night | Birthday-dinner dialogue | never; no premise statement |

**Patterns:**
- **Show before you tell.** The first 10–15 s is the title's power solving a trivial everyday problem. It is the title promise paid off in miniature, plus a bystander reaction line.
- **The title question is said verbatim** between 0:11 and 0:37, usually opened with "So…" and followed by "Here's how it works."
- **By 0:30–0:60 there is a hard number**, normal vs you, and often an early open loop: a planted limitation or "Amazing. And awful."
- **Pace.** IFOLOGY reaches ~180–200 words by 60 s; Ifverse ~115–125 words plus 2–3 silent visual beats.
- **The full movie skips all of this**, along with a premise line and number contrast. Its predecessor compilation (g61MZDcopSM) got 24K against 4.5M for the original. Treat that as a warning.

**How the title promise is paid off:**
- The first 25% delivers a tour of the power (perks, numbers, comedy).
- The middle delivers the costs: the "is it actually good?" question.
- The set piece shows the power at maximum scale.
- Ifverse goes further and pays off the hidden promise, "what would it mean?", through a moral choice. Examples: losing the World Cup to save a child, or a genius who chose invisibility using it once, for his mother.

### Cluster B

| Video | 0–15 s | 15–30 s | 30–60 s | Title payoff |
|---|---|---|---|---|
| DISCIPLINE (5.1M) | Black card stating the daily sameness, then bed, alarm and snooze, with a red "5 more minutes" whisper | DAY 1 → DAY 27 counter; demon on the couch says "tomorrow"; studying, then a fatigue whisper | DAY 47 → 340 time-lapse of failure, then the mirror and an identity insult | Day 1 at 1:00 (38%); end card "Day one, or one day." |
| LUST VS LOVE (2.1M) | Two-line card: seen a thousand, never held a hand; HUD SEEN 1,001 / KNOWN 0 | 3:17 AM scrolling, then a girl at the bus stop while the demon belittles her | SEEN keeps rising; a card contrasts endless faces on the phone with her one face | KNOWN 0 → 1 at the end, then the aphorism card |
| 1 MINUTE (747K) | Theme card (big plans feel better than small steps), then the shoe shop and an over-ambitious daily 10K plan | Buys shoes; the 10K-EVERY-DAY plan goes on the fridge | 5:30 alarm, then snooze plus orange excuse text and crossed-out boxes | The shop clerk asks for just one minute of running at 2:10 (44%) |

**Patterns:**
- The first frame is a black title card with one theme or flaw line.
- The HUD counter is on screen within 20 s.
- The antagonist voice appears within 15–30 s.
- The title word is withheld until the end card, except in 1 MINUTE, where the title is the turning-point line.

---

## 4. Beat structure

### A. Representative video: IFOLOGY "What IF You Were 10x Faster?" (10:19, 1,917 words)

| Time | % | Beat | Function |
|---|---|---|---|
| 0:00–0:10 | 0–2 | Cold open: at school before the bell, plus a 2-line quip | Proof of power, comedy |
| 0:11–0:28 | 2–5 | Title question, then "Here's how it works"; legs 10× but **eyes, brain and reflexes normal: remember it** | Premise + **planted limit (open loop)** |
| 0:29–0:58 | 5–9 | Number ladder: 25 → 250 km/h, faster than a highway car, passes the world's fastest sprinter, 100 m in <1.5 s | Wow facts |
| 0:58–1:18 | 9–13 | Track trial: coach and stopwatch gag | First scene + authority reaction |
| 1:18–1:50 | 13–18 | Real science: treadmill study, foot-contact time | Credibility |
| 1:50–2:43 | 18–26 | Perk montage: chores, pizza delivery (quip), soccer gag where the **ball gets left behind** (first comic limit), lunch in another city | Fun, escalating scale |
| 2:43–3:33 | 26–34 | "But then… the problems." **Problem 1: air** (hurricane-force wind, drag ×100), fix = goggles; sound-barrier aside | "But" turn, cost + fix |
| 3:33–3:49 | 34–37 | **Problem 2: shoes** wear out in a week | Cost |
| 3:49–4:24 | 37–43 | **Problem 3: food** (~14,000 kcal/day); mom buys giant cereal | Cost + gag |
| 4:24–5:41 | 43–55 | "Here's the thing… none of that is **the real problem**: stopping." **Callback to the planted limit**: tunnel vision, 14 m reaction distance, 300 m braking, turning circles; crash into a neighbour's pool | Real stakes, open loop deepened |
| 5:41–6:31 | 55–63 | Research and training: cheetah grip and tail, spikes, leaning, map of danger corners; core rule "slow down before you need to" | Mastery / theme line |
| 6:31–6:49 | 63–66 | "For a while, it works. And then, one Saturday…": kid chasing a ball, truck, distracted driver | **Inciting crisis** |
| 6:49–7:35 | 66–74 | The maths: brake 300 m early, arrive at walking speed, kid saved, ball crushed | **Climax**: the limit is solved by the learned rule |
| 7:35–7:52 | 74–76 | Aftermath: viral clip titled "Slowest Rescue Ever Recorded" | Ironic reframe / social proof |
| 7:52–9:31 | 76–92 | Knock at the door: the woman in the gray coat and a van of powered teens, who are the powers from earlier episodes; "Project IF"; recruited ("be home for dinner") | **Universe crossover hook** |
| 9:31–10:05 | 92–97 | Alert: the mind-reader can't read the new threat; a highway of floating, stopped cars and a figure staring at the camera | **Cliffhanger**, which tees up the next episode (Stop Time) |
| 10:05–10:19 | 97–100 | Two questions: what would you do / who is the villain; subscribe; tagline | CTA |

**Pacing:**
- About 22 distinct beats in 10 min, one every ~28 s.
- A new rule, problem or limit every ~50–75 s across the first 60% of the runtime: planted limit, ball gag, air, shoes, food, real problem, cornering, braking rule.
- The tone flips at about 63%. Everything after that is one continuous set piece plus the hook.
- Escalation runs on two axes:
  - Scale: home → school → town → public → world/organisation.
  - Stakes: comic → inconvenient → dangerous → moral/life.

**How the other A videos differ:**
- **Ifverse Reaction 10x (7:13).**
  - Power tour runs 0:00–4:45 (66%): everyday catches (0:00–1:56), games, sports in three escalating rungs (2:14–3:27), the life-changing sport (goalkeeper → national team → cheating test → a real false-start rule fact), then "And there's a cost" (4:30, short: headaches, hunger, boredom).
  - Time jump at 4:46 into the biggest possible stage. Dilemma at 5:09–5:31 (71–76%): **only you have time to choose**, followed by 11 s of silence.
  - Reframe: loss, then ovation, then a moral thesis (5:42–6:28).
  - Recruiter in a black car (6:30–6:58), then the CTA.
  - It has about 29 micro-beats, one every ~15 s, and builds tension through rhythm rather than explanation.
- **Ifverse 500 IQ (8:56).**
  - Plus/Minus tour runs 0:00–4:00 (45%) and includes philosophy and ethics bits (asylum metaphor, refusing to steal).
  - The **emotional anchor** (mom's savings) is introduced at 4:01 (45%), and the inciting incident (scam call) lands at 4:49 (54%).
  - Low point at 5:23–5:45, then the turn line at 5:56. Investigation and takedown run 6:02–7:17, followed by the payoff.
  - Callbacks to two planted Act-1 tics come at 8:00–8:09, then the cliffhanger: someone is one step ahead of you (8:15–8:43). This was the "Part 1 of 3" setup.
- **IFOLOGY Stop Time (10:10).**
  - Same scaffold: science → "three problems" (blind, deaf, stuck in frozen air) → Rules 1–3 → fun → loneliness and ageing cost.
  - At 5:38 (55%) it pivots to a **villain arc**: revenge, petty theft, then a heist where you choose not to save a crashing car. The narrator winks that you were never promised to be the hero.
  - The confrontation with the team ends with the gray-coat woman, who is not frozen. Episode 2 of the universe recasts the previous episode's villain as "you".
- **IFOLOGY Shapeshift (22:06).**
  - The 10-min scaffold (origin, Rules 1–4, Problems 1–4) is compressed into 0:00–7:00 (31%).
  - Then the friend gets abducted (inciting, 33%), an infiltration and spy act runs 8:23–11:23 (you hide as a case inside the team base), and a 9-min stadium battle with the whole cast follows.
  - It ends on a revelation turn (the villain says the mentor knows the truth) and a question about the mentor's honesty.
  - The longer IFOLOGY videos are the same template plus an extended ensemble action act.

**Open loops and "but" turns used in A:**
1. A planted limitation, paid off at 45–75%.
2. A thesis tension: amazing *and* awful, or would you honestly use it for good?
3. A mysterious organisation or recurring stranger (gray coat, black van or black car).
4. A named emotional stake set up before the crisis (mom's fund, best friend Milo).
5. The cliffhanger in the last 60–90 s, always a new, more powerful unknown.

"But" frequency is 0.4–1.1 per minute, about one every 60–150 s. Each one flips perk into cost, or safety into crisis.

### B. Representative video: Day One "DISCIPLINE" (2:38, 5.1M), using the creator's chapter marks plus frames

| Time | % | Beat | Text / voice |
|---|---|---|---|
| 0:00–0:40 | 0–25 | **The loop**: alarm, snooze, couch, failing to study; DAY counter jumps 1 → 27 → 47 → 88 → 150 → 203 → 301 → 340 | Opening card; red whispers rotating delay, fatigue and "why try" |
| 0:40–0:50 | 25–32 | **The mirror**: the demon is his reflection and the glass cracks | Identity attack (laziness) |
| 0:50–1:00 | 32–38 | **Rock bottom**: curled up in a spotlight | Narrator card that rejects the label (identity reframe) |
| 1:00–1:12 | 38–45 | **Day 1**: the 5:00 alarm and he gets up; counter resets to DAY 1/3 | (silent) |
| 1:12–1:49 | 45–69 | **Grind**: DAY 12 (falls; the demon gloats), DAY 64 (punching bag while the voice says it isn't working), DAY 121 studying, DAY 190 the mirror now shows a strong self | Voice keeps attacking, he keeps moving |
| 1:49–2:04 | 69–78 | **Final fight**: DAY 270, stairs; the demon tries to push him down | Theme card (motivation starts / discipline keeps); a last "you can't" whisper |
| 2:04–2:25 | 78–92 | **Summit** at sunrise | Two cards: nobody will rescue you, so rescue yourself |
| 2:25–2:38 | 92–100 | **Bookend**: same bed and alarm, now he rises; title card | Tagline "Day one, or one day." plus a "you decide" line |

**LUST VS LOVE (2:51)** runs: flaw card (0:00) → she appears (0:21) → a date offer (0:48) → he's on his phone during the date while the demon whispers that he's missing things (0:58–1:28) → rock bottom with 3:17 AM, 1% battery and a handwritten note to look up (1:28) → **Day 1 at 1:42 (60%)** → urge wave and DAY 4/11/29 calendar → **final temptation at 2:06**: a pink doorway on one side, the girl with the umbrella on the other → she greets him, KNOWN 0 → 1 (2:16) → bookend card → aphorism → title plus a binary tagline.

**LUST PART 2 (3:31)** runs: streak at DAY 300–412 → the voice starts to imitate his own voice (0:25) → bad day plus permission whispers → relapse at 1:23 (39%) → counter shows **DAY 0** → shame spiral, ignored friend texts → muscle memory of the streak brings him back (2:22) → restart (2:51, 81%) → title card with a "tomorrow is day one, or lose twice" style tagline.

**B structure:**
- Loop/flaw (25–30%) → mirror/rock bottom (10–15%) → tiny decision "Day 1" at 38–60% → grind with at least one relapse (20–25%) → final temptation/fight (8–10%) → summit/bookend (10–15%) → title card plus binary tagline (5–8%).
- A new visual beat or counter jump comes every 5–10 s, and a new text card every ~7–10 s. That is about 50–100 on-screen words per film, or ~20–35 words per minute of text.

---

## 5. Endings

| Channel | Story ending | Twist / hook | CTA |
|---|---|---|---|
| IFOLOGY | A rescue or villain moment with an ironic public reframe (viral clip, news) | **Shared universe "Project IF."** Each episode's "you" becomes a team member in later episodes (speed, telekinesis, flight, mind-reading, strength, indestructible, teleport, gravity, webs). Stop Time recasts the previous episode's villain as "you". Ends on a power/villain the team can't handle, or a betrayal hint | Spoken: what would you do + a story-debate question (who's the villain? join or fight? is she lying?), then a comment prompt and the "only the beginning" sign-off. Description repeats the debate question and links one related episode |
| Ifverse | Moral victory at a personal cost: lost the final, saved a child; kept hidden, outed the scammers | Mysterious recruiter who has been watching you, or someone one step ahead → **3-part arcs**. Part 2/3 titles escalate the same premise instead of saying "Part 2" ("One Second Felt Like Ten" → "…Like Forever") | Spoken: [what would you do with X?] → [comment prompt] → [if you'd also have made the moral choice, like] → [subscribe for Part 2]. **The like request is tied to the emotional choice** |
| Ifverse full movie | Tragic and bittersweet (mother sacrifices herself, sky-burial), then home | Closed story | Description comment question only |
| Day One | Bookend: same opening situation, now overcome; or a 2-word imperative to choose real life | none | No spoken CTA. Title card with a binary tagline. Description: story line, logline, aphorism, chapters, "made from scratch" claim, subscribe line, **Skool course CTA** (learn to make these videos; also as an end card) |
| Monk Mode | Bookend that transforms the opening line, then an antithesis aphorism | **Franchise sequels** (LUST → PART 2 → PART 3; LUST VS LOVE → PART 2–6) | Title card with an "X, or Y" choice. Description: links to the other parts, helpline line, subscribe |
| Last Soul | Bookend (back at the shop; a sticky-note twist on the opening phrase) plus a philosopher quote | none | Description comment question prefixed with an emoji, asking about the viewer's own habit |

---

## 6. Packaging

### Title formulas and outliers (median = channel median views)

**IFOLOGY** (26 uploads, median 171K, 16/22 videos over 100K): the title is always "What IF You [Were N× / Could ___]?", with "IF" capitalised.
- Over: **10x Faster 813K (4.8×)**, Stop Time 592K (3.5×), Shapeshift 340K in 5 days (2.0×), Teleport 308K (1.8×).
- Under: **Zombie Apocalypse** (a scenario, not a power) 68K → Part 2 35K → Part 3 25K; Read Minds 75K; Walk Through Walls 70K; LeBron 5K (new).
- Very new and still unknown: NPC in GTA 6, Backrooms, Heaven, Hell. The channel is drifting to places and celebrities, a riskier direction.
- Length: 5 of the first 6 uploads were 3.5–6.5 min (75–239K). The breakout came at ~10 min (#7 and #8). Recent uploads are 15–23 min, and per-day velocity holds (Shapeshift 68K/day vs 10x Faster 74K/day), so longer is not penalised.

**Ifverse** (12 uploads, median 301K): titled "What If You…?" with a **concrete number** wherever possible.
- Over: **Reaction Time 10x 4.5M (15×, its first upload)**, 500 IQ 1.4M (4.7×), One Second Felt Like Ten 664K (2.2×), 500 IQ to Disappear 511K, Kindergarten With All Your Memories 387K, One Second Felt Like Forever 372K.
- Under: **(FULL MOVIE)** compilations at 24K and 18.9K (day 1), Restart Your Life… Forever? 47K, Mentalist 79K.
- Sequel decay: 4.5M → 664K → 372K and 1.4M → 511K → 230K. That is still above the channel median for Part 2, so arcs are worth doing, but a Part 3 roughly halves again.

**Day One Films** (15 uploads, median 93K): two formulas.
1. ALL-CAPS abstract noun + " | An Animated Short Film": **DISCIPLINE 5.1M (55×)**, DOPAMINE 506K (5.4×), ROOTS 129K, READY 95K, ONE LAST TIME 61K.
2. Declarative 2nd-person sentence ending in a period: **Lust Is Killing You. 1.0M (10.8×)**, Motivation Will Fail You. 218K, Stop Overthinking 151K, You're Not Lazy. You're Too Comfortable. 93K. "Gaming Is Killing You." got only 33K and "Lust Is Poison." 13K, which shows the formula works only with the strongest topic.

**Monk Mode** (14 uploads, median 108K):
- ALL-CAPS noun + "| An Animated Short Film". The first attempts copied Day One's words (DISCIPLINE 35K, DOPAMINE 36K, MOTIVATION 17K, CONSISTENCY 26K): **a clone title with no new angle failed**.
- Pivoting to **LUST** worked: 302K, then PART 2 551K, then **LUST VS LOVE 2.1M (19.5×)**. Adding a romance or "love" counterpart was the multiplier.
- Its franchise decays steeply: LvL Part 2/3 268K → Part 4 129K → Part 5 86K → Part 6 41K.

**Last Soul** (5 uploads, median 34K): **1 MINUTE 747K (22×)**, an ALL-CAPS short title with a concrete number, against long confessional sentence titles at 7.6K–45K ("I Told Mom I Had Friends…", "He Was Always Connected…").

**Cross-cluster title rules:**
1. Use a concrete number or multiplier: 10x, 500 IQ, 1 MINUTE, One Second → Ten.
2. Use a single clear power or single clear vice, not a scenario or setting.
3. Keep it to 3–7 words.
4. The earliest, simplest version of an idea wins; derivatives decay.
5. "(FULL MOVIE)" or recompiled cuts do not travel.

### Descriptions, tags and chapters

- **Ifverse:**
  - Opens with the title question, then 2–3 lines expanding it with numbers ("0.025 s instead of 0.25") and the amazing/awful tension.
  - Says "This is Part 1 of 3." Once sequels exist, "▶ PART 2 / PART 3 is out" links are added **at the very top**.
  - Comment prompt (which X would YOU…?), chapters with evocative scene names (an object plus a moment, not a topic), optional "Science notes" with sourced numbers, subscribe link, 3 hashtags.
  - 15–21 tags: long-tail title phrase, synonyms, setting words ("goalkeeper", "world cup final"), and "could this really happen".
- **IFOLOGY:**
  - Very short: title, a one-line provocation (the power sounds great until its catch, or "be honest, would you?"), a story-debate question, 📺 link to one related episode, tagline, 3 hashtags.
  - **20 tags, including the competitor's brand and titles** ("ifverse", "what if your reaction time was 10x faster"). It is deliberately riding the leader's suggested-video graph.
  - 6–14 chapters with SEO-descriptive names ("The physics of extreme speed").
  - Videos are released as Premieres (a live_chat track is present).
- **Day One / Monk Mode:**
  - First line is the film's opening line, then "[TITLE] is a short animated film about…", then an aphorism.
  - **Chapters are written as story sentences** (8–10 per film; they double as the on-screen text script).
  - Both use the identical "every frame, sound and note made from scratch" authenticity line, which points to a shared template or operator. Then a subscribe line, a findahelpline.com line for addiction topics, and 5 hashtags.
  - Day One uses no tags; Monk Mode uses 20 topic-synonym tags. Day One monetises via a Skool course.
- **Last Soul:** a prose synopsis that stops at the inciting question, an emoji-prefixed comment question, chapters, and #AnimatedShortFilm #2DAnimation.

### Upload cadence

All channels are new: first uploads fall between late September and early October 2026.

| Channel | Cadence |
|---|---|
| Ifverse | 12 uploads in 20 days (Oct 7 → Oct 26), about one every 1.7 days; 3-part arcs released back-to-back |
| IFOLOGY | 26 uploads; about 19 uploads in the 11 days after Oct 15 (~1.7/day) while lengthening to 15–23 min, with premieres scheduled ahead |
| Day One | 15 uploads in ~30 days, about one every 2 days |
| Monk Mode | 14 uploads; 6 in the 8 days after its Oct-18 hit (sequel milking) |
| Last Soul | 5 uploads in about 3 weeks |

Each channel's breakout came at upload #1 (Ifverse, Day One), #2 (Last Soul), #7 (IFOLOGY) or #8 (Monk Mode).

### Views per produced minute and hit rate

| Channel | Produced min | Total views | Views per produced min | Median | ≥100K | ≥500K |
|---|---|---|---|---|---|---|
| Day One (B) | 49 | 7.66M | 157K | 93K | 6/15 | 3/15 |
| Monk Mode (B) | 47 | 4.18M | 89K | 108K | 7/14 | 2/14 |
| Ifverse (A) | 129 | 8.39M | 65K | **301K** | 8/12 | 4/12 |
| Last Soul (B) | 23 | 0.85M | 37K | 34K | 1/5 | 1/5 |
| IFOLOGY (A) | 293 | 4.44M | 15K | **171K** | **16/22** | 2/22 |

---

## 7. Recommendation, templates and topics

### Which format?

**Primary: cluster A, "What If", 8–10 min, in Ifverse's voice on IFOLOGY's scaffold.**

1. **Higher and steadier medians per video.** Ifverse's median is 301K and IFOLOGY's is 171K, with 73% of IFOLOGY videos over 100K. Cluster B channels have medians of 34–108K, with roughly half their uploads under 100K. B is a lottery dominated by 1–2 mega-hits per channel.
2. **Monetisation per view.** At 8 min or longer you get mid-roll ads and roughly 3–4× the watch time per view. B films at 2.5–5.5 min cannot carry mid-rolls, and their core topics (lust/porn, addiction) are ad-sensitive.
3. **The script carries comprehension.** Narration explains everything, so visuals only need to illustrate one idea per 3–5 s shot. That suits an AI or 3D stickman pipeline. B films depend on wordless acting: long takes (11–26 s average in Day One and Monk Mode), facial nuance and staging, which are the hardest thing to generate.
4. **Unlimited, repeatable topic matrix** (power × multiplier × limitation × dilemma), plus built-in **series mechanics** (3-part arcs, a shared universe) that keep the next upload fed.
5. **Format is proven at new-channel scale.** Ifverse's first upload reached 4.5M; IFOLOGY copied the template and still reached 800K by its 7th upload.

**Secondary/test lane: B.** It gets far more views per produced minute (89–157K) and needs almost no VO, so it is language-neutral. But it is saturating: Monk Mode cloned Day One's titles, and the clones got 17–36K. Only open with a fresh angle (a new vice, a new counter device, a human counterpart). B films can double as Shorts teasers or cut-downs.

**Avoid:**
- full-movie compilations
- scenario premises with no single power (zombies, places)
- celebrity premises
- Part 4+ sequels
- long confessional titles

### Template A: 10:00 "What If" beat sheet

**Targets:**
- About **1,250 spoken words** (~125 wpm over runtime, ~165 wpm while speaking), with 15–20% of runtime as silent action beats (4–8 beats of 4–12 s each).
- 2nd person, present tense, average 5–8 words per sentence, maximum ~15, grade ≤3.
- About 20% of words as character quips of 8 words or fewer, roughly one every 25–30 s.
- One real number or fact every 45–60 s.
- A "but" turn every 60–90 s.
- A new micro-beat every 15–30 s.
- For a denser IFOLOGY-style read, scale every section ×1.5 (about 1,850 words, wall-to-wall).

| # | Section | Time | Words | Must contain |
|---|---|---|---|---|
| 1 | Cold-open demo | 0:00–0:20 | 45 | 2–3 instant everyday uses of the power, plus one bystander line. No intro, no title card |
| 2 | The number + title question | 0:20–0:40 | 40 | Normal-person stat vs "You?" stat; the title question said verbatim by 0:35 at the latest |
| 3 | How it works + planted limit | 0:40–1:20 | 90 | Mechanism in 3 short sentences; one real science fact; **one limitation planted with a "remember this" signal** |
| 4 | Proof test | 1:20–1:50 | 50 | Measured test with a skeptical authority (coach, teacher, doctor); comic reaction |
| 5 | Perk montage | 1:50–3:10 | 170 | 4–5 perks of rising scale (home → school → town → online/sport), each 20–35 words with a punchline, 2 quips; one comic mini-limit |
| 6 | "But" turn: rules and costs | 3:10–4:50 | 210 | "But then…": Problem 1/2/3, each with a number plus a funny workaround; then "none of that is the **real** problem" → callback to the planted limit |
| 7 | Big stage + suspicion | 4:50–6:00 | 150 | Mastery or training rule (theme line); the power used in public at the biggest stage; fame, then a "you must be cheating" test; a time-jump card |
| 8 | Crisis + dilemma | 6:00–7:20 | 170 + 10–15 s silence | Two things you care about collide; **only you have time to choose**; a binary phrasing ("the X… or the Y") |
| 9 | Climax execution | 7:20–8:10 | 110 | Solved by the learned rule or planted limit; a real cost paid (lose the prize, injury, exposure) |
| 10 | Aftermath + reframe | 8:10–8:50 | 90 | Public reaction (replay, viral clip, news line); pay off one Act-1 setup; the thesis in one sentence |
| 11 | Sequel / universe hook | 8:50–9:35 | 80 | Recruiter, organisation, or "someone one step ahead"; a bigger power; end mid-tension |
| 12 | CTA | 9:35–10:00 | 45 | Q1 "what would you do with ___?" + Q2 story-debate question; a conditional like ("if you'd have also…"); subscribe for Part 2 |
| | **Total** | | **1,250** | |

Structural ratios to keep: tour ≈ 45–60%, crisis begins at 55–65%, climax at 70–82%, hook plus CTA ≤ 10%. For a 20-min version, keep sections 1–7 at ≤35% and spend the extra time on an investigation or infiltration act and an ensemble set piece, as IFOLOGY's Shapeshift does.

**Packaging checklist for A:**
- Title "What If You [Were N× ___ / Could ___ / Had N ___]?"
- Description: question, 2 lines with a number and the amazing/awful tension, "Part 1 of 3", comment question, evocative chapters, science notes, 3 hashtags, 15–20 tags (exact long-tail phrase, synonyms, setting words).
- Release Part 2 within 2–5 days and pin its link at the top of Part 1.

### Template B: 3:00 motivational short film

**Targets:**
- 0–15 spoken words (whispered inner voice only, optional).
- **About 100 on-screen words across ~18–24 text cards.** Narrator cards are 3rd person past, 4–9 words. Inner voice is 2nd person present, 2–5 words, in red or pink.
- One HUD counter visible throughout. Music 100%, with diegetic SFX.
- One theme word as the title.

| # | Section | Time | On-screen words | Must contain |
|---|---|---|---|---|
| 1 | Flaw card | 0:00–0:08 | 12 | Black screen, two-line antithesis (state / wound); line 2 bold |
| 2 | The loop | 0:08–0:40 | 15 | The daily ritual of failure; counter jumps (DAY 1 → 27 → 90…); 3–4 whispers rotating delay, permission and identity tactics |
| 3 | The want | 0:40–1:00 | 10 | What he is losing (a person, a goal, a friend's invite); the voice sabotages it |
| 4 | Rock bottom | 1:00–1:20 | 12 | A concrete symbol (3:17 AM, 1% battery, crossed-out plan, mirror); one narrator truth line |
| 5 | Day 1 | 1:20–1:35 | 6 | A tiny physical action (phone face down, alarm set, one minute); the counter resets |
| 6 | Grind with relapse | 1:35–2:15 | 15 | Counter climbs; one fall and the voice says "told you"; he gets up; the voice changes tactics |
| 7 | Final temptation | 2:15–2:35 | 5 | A split frame: the voice's offer vs the real thing; a silent choice |
| 8 | Bookend payoff | 2:35–2:50 | 12 | The opening line returns transformed; the counter flips (0 → 1) |
| 9 | Aphorism + title card | 2:50–3:00 | 15 | "[Vice] does X / [virtue] does Y" antithesis; ALL-CAPS title; binary tagline ("…or…") |
| | **Total** | | **~100** | |

**Packaging checklist for B:**
- ALL-CAPS 1–2-word title + " | An Animated Short Film", or "[Vice] Is Killing You."
- Description: opening line, "[TITLE] is a short animated film about…", aphorism, chapters written as story lines, subscribe line, helpline line for addiction topics, 5 hashtags.
- Do not number sequels past Part 3.

### 10 original "What If" topics

Each has a number hook, a planted limit and a climax dilemma.

1. **What If You Only Needed 1 Hour of Sleep?** Limit: dreams stop and memory frays. Dilemma: stay awake to guard a sick sibling, or crash at the big exam.
2. **What If Your Body Healed 100x Faster?** Limit: healing burns huge calories and sets bones crooked if they aren't aligned. Dilemma: reveal it to save a crash victim on live TV.
3. **What If You Could Hear Every Lie?** Limit: kind lies hurt too, and you can't switch it off. Dilemma: a parent's loving lie vs exposing a scam.
4. **What If You Could Split Into 10 Copies?** Limit: each copy has 1/10 of your strength, and memories merge painfully. Dilemma: one copy refuses to merge back.
5. **What If You Were 10x Lighter?** Limit: no traction, so wind is lethal. Dilemma: a rooftop rescue in a storm where only a light person can reach the child.
6. **What If You Aged 10x Slower?** Limit: everyone you love ages past you. Dilemma: a lab wants your blood to save thousands.
7. **What If You Remembered Every Second of Your Life?** Limit: you can't forget pain, and crowds overload you. Dilemma: the only witness to a crime nobody believes.
8. **What If Your Luck Was 1,000x Better?** Limit: luck is borrowed from people nearby. Dilemma: winning means your best friend loses.
9. **What If You Could Breathe Underwater?** Limit: you dry out on land in 3 hours. Dilemma: a trapped dive team vs your secret.
10. **What If You Could Control Electricity?** Limit: you can't touch your phone or people when emotional. Dilemma: a city blackout at the hospital vs revealing yourself.

Arc and series idea: make 3 of these a 3-part escalation (e.g. 1 Hour of Sleep → "No Sleep… Ever?"), and give every hero a cameo slot in a shared team, as IFOLOGY does.

### 10 original motivational film topics

Each has a title, a HUD device, an inner-voice tactic and an end-card shape.

1. **LATER**: HUD "DAYS LEFT: 30 → 0"; the voice only ever says "later". Bookend: the same desk, now a finished page.
2. **SCROLL**: HUD "HOURS SCROLLED / PAGES WRITTEN". End card contrasts a thumb that moves against a hand that makes.
3. **1%**: HUD "1.00 → 37.78" (1% daily compounding); the voice says "it's too small to matter".
4. **ENVY**: HUD "HIS LIKES / MY REPS"; the voice compares; the turn is when he mutes the feed.
5. **The Cloud Is Lying.**: HUD "PUFFS TODAY / STAIRS WITHOUT STOPPING"; vaping; permission whispers ("just one hit").
6. **He Waited for Monday.**: HUD "MONDAYS MISSED: 52"; the voice says "fresh start next week"; ends on an ordinary Thursday start.
7. **Nobody Claps at 5 AM.**: HUD "AUDIENCE: 0"; discipline nobody sees. Bookend: one person, his kid, finally watches.
8. **ANGER**: HUD "WORDS SAID / WORDS MEANT"; father and son. Final temptation: slam the door or sit down.
9. **STARTED 9. FINISHED 0.**: a shelf of abandoned hobbies; the voice says "you're not a finisher"; the counter flips to FINISHED 1.
10. **QUIET**: HUD "NOTIFICATIONS: 999+ / REAL TALKS: 0"; loneliness inside a group chat. Ends with a call instead of a text.

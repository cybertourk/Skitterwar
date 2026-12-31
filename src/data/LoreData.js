/**
 * Official D&D 5e (2014) / Forgotten Realms narrative lore for Skitterwar:
 * - Avowed Renown progression
 * - Viewable Benign Order of the Third Eye hidden tomes (containing readable
 *   Candlekeep / Forgotten Realms / Alaundo / Pantheon lore that helps solve
 *   ancient Avowed riddles and Q&A wards)
 * - Ancient Avowed riddles & lore questions (created generations ago by the
 *   Avowed—NOT by the heretical Third Eye cult)
 * - Great Reader A'lai Aivenmore & Hero portrait cutscene scripts
 */

export const AVOWED_RENOWN_RANKS = [
  { min: 0, title: 'Tolerated' },
  { min: 30, title: 'Accepted' },
  { min: 75, title: 'Respected' },
  { min: 135, title: 'Appreciated' },
  { min: 210, title: 'Honored' },
  { min: 300, title: 'Celebrated' },
];

export function getRenownRank(renown) {
  let rank = AVOWED_RENOWN_RANKS[0];
  for (const r of AVOWED_RENOWN_RANKS) {
    if (renown >= r.min) rank = r;
  }
  return rank.title;
}

/**
 * Viewable books hidden in Candlekeep's lower chambers by heretical archivists
 * of the Benign Order of the Third Eye. Each book holds authentic Forgotten Realms
 * and Candlekeep lore whose excerpts help answer ancient Avowed riddle wards.
 */
export const THIRD_EYE_TOMES = [
  {
    id: 'tome_scepter_azuth',
    title: 'Of the Scepter and the All-Seeing',
    color: 'book_purple',
    renown: 15,
    note: 'A treatise on the ancient duel between Azuth and Savras, stamped with a faint yellow eye.',
    excerpt: [
      'Before the Dawn Cataclysm, the wizard-deity Azuth contended with Savras for mastery over mortal spellcraft. Azuth prevailed and bound Savras’s divine essence inside a magical staff—the Scepter of Savras—where the Lord of Divination endured centuries of captivity.',
      'Only after the Time of Troubles (1358 DR) did Azuth finally release Savras in exchange for an oath of fealty. Orthodox Savrans still insist their god foresaw his own defeat and entered the staff willingly.',
    ],
  },
  {
    id: 'tome_heresy_1371',
    title: 'Minutes of the Third Eye Schism (1371 DR)',
    color: 'book_yellow',
    renown: 15,
    note: 'Condemns the Benign Order of the Third Eye as heretics who violated Savras’s own command to conceal nothing.',
    excerpt: [
      'Mainstream priests of Savras teach a stark commandment: “Search for truth in all things and conceal nothing—for lies and misdirection, even for benign motives, are the root of all sorrow.”',
      'Yet in 1371 DR, a secretive faction of archivists calling themselves the Benign Order of the Third Eye broke with orthodox doctrine. Driven by visions of a coming war with Cyric, the Prince of Lies, they began secretly hoarding books and robbing tombs—practices orthodox Savrans denounce as heresy.',
    ],
  },
  {
    id: 'tome_alaundo_chant',
    title: 'Commentaries on Alaundo’s Quatrains',
    color: 'book_blue',
    renown: 15,
    note: 'Annotated verse from Candlekeep’s legendary prophet, whose chants still echo across the Court of Air.',
    excerpt: [
      'Though the church of Savras remained small for centuries during his imprisonment, his single most famous mortal servant made this sea-crag fortress famous across Faerûn: Alaundo the Seer.',
      'Alaundo arrived at Candlekeep bearing visions of centuries yet unborn—including the Time of Troubles and the coming of Bhaalspawn. To this day, Avowed scribes walk the courtyards reciting the unending Chant of Alaundo.',
    ],
  },
  {
    id: 'tome_feast_vision',
    title: 'Rites of the Crystal Brow',
    color: 'book_yellow',
    renown: 15,
    note: 'Catalogs the orthodox vestments, carved staves, and annual vigil of Savras’s true clergy.',
    excerpt: [
      'True priests of Savras serve as impartial judges, truth-speakers, and strategists across Faerûn. They wear pale yellow robes, tattoo an eye upon their brows—senior clergy bonding a clear gemstone at its center—and carry ornate staves hoping their god may briefly inhabit one.',
      'Once each year on the Feast of the Moon, devout Savrans observe The Vision: twenty-four unbroken hours of meditation amid incense or steam to receive a glimpse of coming fate.',
    ],
  },
  {
    id: 'tome_deneir_glyphs',
    title: 'Glyphs of the First Scribe',
    color: 'book_red',
    renown: 15,
    note: 'An illuminated Avowed manual dedicated to Deneir, patron of writers, cartographers, and scribes.',
    excerpt: [
      'Visitors often confuse the eye emblems carved throughout Candlekeep. While Savras’s sign is a crystal orb swirling with eyes, the gentle Lord of All Glyphs and Images—Deneir—bears a lit candle burning above a single open eye.',
      'Serving beneath Oghma, Deneir watches over calligraphers, illustrators, and mapmakers. Many of the Avowed who copy manuscripts at the House of the Binder quietly whisper his name before dipping their quills.',
    ],
  },
  {
    id: 'tome_oghma_temple',
    title: 'Liturgy of the Blank Scroll',
    color: 'book_brown',
    renown: 15,
    note: 'Chronicles the Temple of Oghma in Candlekeep’s Court of Air and the Avowed’s nondenominational vow.',
    excerpt: [
      'Though the Avowed accept scholars of every peaceful faith, the grandest house of worship in the Court of Air is the Temple of Oghma, the Binder of What Is Known.',
      'Oghma’s holy symbol is a simple blank scroll—representing every idea yet to be written and every truth waiting to be recorded. Inside his temple stand three smaller shrines honoring Deneir, Gond, and Milil.',
    ],
  },
  {
    id: 'tome_gond_gears',
    title: 'Clockwork & Ink: The Wonderbringer’s Shrine',
    color: 'book_green',
    renown: 15,
    note: 'Notes on Gond’s devotees at Candlekeep—bookbinders, lockmakers, and ingenious artificers.',
    excerpt: [
      'Alongside the shrines to Deneir and Milil within Candlekeep’s Temple of Oghma stands an alcove marked by a four-spoked toothed cog—the holy sign of Gond, the Wonderbringer and Lord of All Smiths.',
      'Devotees of Gond prize practical invention: precision locks, bookbinding presses, and arcane clockwork. It is whispered that even the hidden vaults below owe their counterweighted doors to Gondar engineers.',
    ],
  },
  {
    id: 'tome_milil_songs',
    title: 'Ballads of the Leaf-Wrought Harp',
    color: 'book_green',
    renown: 15,
    note: 'A collection of historical epics preserved by followers of Milil, Lord of All Songs.',
    excerpt: [
      'Before ink touched parchment, history survived in song. In Candlekeep’s Temple of Oghma, bards and chroniclers lay offerings before the shrine of Milil, the Lord of All Songs.',
      'Milil’s emblem is a five-stringed harp fashioned from living leaves. His faithful work alongside the scribes of Deneir so that poetry, eloquence, and spoken histories are never lost to silent dust.',
    ],
  },
  {
    id: 'tome_hearth_wards',
    title: 'Treatise on Candlekeep’s Protective Wards',
    color: 'book_red',
    renown: 15,
    note: 'Details the ancient Fire Suppression ward and the single warm exception granted in the Court of Air.',
    excerpt: [
      'To guard millions of irreplaceable parchments from ruin, Candlekeep’s archmages maintain an overarching Fire Suppression ward: any flame larger than a single candle is instantaneously snuffed within the fortress walls.',
      'Only one hearthfire is exempt from this ancient enchantment—the warm fireplace blazing inside The Hearth, Candlekeep’s welcoming tavern in the Court of Air where seekers share meals and debate.',
    ],
  },
  {
    id: 'tome_sentinel_wyrm',
    title: 'The Binding of the Sentinel Wyrm',
    color: 'book_black',
    renown: 15,
    note: 'A restricted Inner Ward chronicle describing the spectral dragon guarding Candlekeep’s vaults.',
    excerpt: [
      'More than a millennium ago, an arrogant silver dragon named Miirym raided Candlekeep in search of magical treasure, slaying several Avowed before the archmages struck her down.',
      'As penance for her crime, the Keepers bound Miirym’s spirit to the library as the Sentinel Wyrm. To this day, her spectral form patrols the deepest vaults, sworn to protect the very tomes she once sought to plunder.',
    ],
  },
  {
    id: 'tome_orders_accordance',
    title: 'The Four Orders of Accordance & The Emerald Door',
    color: 'book_blue',
    renown: 15,
    note: 'Every seeker’s primer on Candlekeep’s admission gift, rules of conduct, and threshold into the Inner Ward.',
    excerpt: [
      'Travelers who follow the Way of the Lion to Candlekeep’s double gates must present an entrance gift: a written work not already held in the library’s collection. Once admitted as Seekers, they must swear to the Four Orders of Accordance—no fighting, no stealing, no copying without permission, and no marking or damaging works.',
      'Ordinary visitors remain in the Court of Air; only the Avowed and invited guests may pass through the towering Emerald Door into the Inner Ward.',
    ],
  },
  {
    id: 'tome_spellplague_shar',
    title: 'Veils of Shadow & The Year of Blue Fire',
    color: 'book_black',
    renown: 15,
    note: 'Recounts the cataclysm of 1385 DR when Cyric and Shar shattered Dweomerheart.',
    excerpt: [
      'In the Year of Blue Fire (1385 DR), Cyric—aided by Shar, goddess of darkness and loss—murdered Mystra in Dweomerheart, unleashing the Spellplague. Savras perished in the plane’s collapse, only to be restored decades later during the Second Sundering.',
      'Above all other foes save Cyric, Savras despises Shar’s Shadow Weave, whose dark veil blinds mortal divinations and shrouds hidden motives from his all-seeing gaze.',
    ],
  },
  {
    id: 'tome_false_shelf_cipher',
    title: 'Archivist’s Ledger of Exploited Passages',
    color: 'book_brown',
    renown: 15,
    note: 'A heretical Third Eye notebook admitting they did not build the lower riddle-vaults—they merely hijacked them.',
    excerpt: [
      '“We need carve no new chambers beneath the Emerald Door,” writes an anonymous Third Eye heretic in faded yellow ink. “Generations ago, the Avowed themselves built secret bypass passages and riddle-sealed reading vaults keyed to Realmslore, the Knowledge Gods, and Alaundo’s prophecies.”',
      '“When stonework collapses in the old cellars, those forgotten Avowed passages remain open to any scholar who still reads the library’s own histories—and they make ideal hiding places for our caches.”',
    ],
  },
  {
    id: 'tome_mystra_azuth',
    title: 'Of the Seven Stars and the Blue Flame',
    color: 'book_purple',
    renown: 15,
    note: 'An Inner Ward archmage’s essay on Mystra, Azuth, and the stewardship of the Weave.',
    excerpt: [
      'While Oghma and Deneir watch over written lore, the archmages of Candlekeep’s Inner Ward pay deep reverence to Mystra, Mother of All Magic—whose symbol is a ring of seven stars—and her servant Azuth, the Patron of Wizards.',
      'Azuth’s sign, a pointing hand rimmed in blue fire, adorns many of the spellbook scriptoriums where Avowed mages carefully transcribe arcane formulae for visiting seekers.',
    ],
  },
];

/**
 * Ancient Avowed riddles and lore questions created generations ago by
 * Candlekeep's own scholar-monks to seal secret passages and hidden vaults.
 * Each entry points to `clueTomeId`—a readable book guaranteed to spawn in an
 * unlocked area of the same floor so attentive players can always find the clue!
 */
export const AVOWED_RIDDLES = [
  {
    id: 'avowed_azuth_scepter',
    clueTomeId: 'tome_scepter_azuth',
    inscription: 'An ancient Avowed archivist’s glyph of silver and blue fire hums across the stone seam:',
    prompt:
      '“Before the Time of Troubles won his freedom on an oath of fealty, Savras endured centuries bound inside a magical scepter. Which patron god of wizards defeated and imprisoned him?”',
    choices: ['Azuth', 'Oghma', 'Gond', 'Kelemvor'],
    answerIndex: 0,
    successText: 'Blue fire traces the hidden archway — “History remembered is power preserved.”',
  },
  {
    id: 'avowed_alaundo',
    clueTomeId: 'tome_alaundo_chant',
    inscription: 'Weathered verses carved by generations of Avowed frame this secret threshold:',
    prompt:
      '“Savras had few famed mortal servants across Faerûn, yet one prophet made Candlekeep renowned throughout the Realms—and the Avowed still chant his visions day and night. Name him.”',
    choices: ['Alaundo the Seer', 'Elminster Aumar', 'Volothamp Geddarm', 'Stonky Noptopper'],
    answerIndex: 0,
    successText: 'A quiet chord echoes down the corridor as the ancient Avowed panel glides aside!',
  },
  {
    id: 'avowed_deneir_symbol',
    clueTomeId: 'tome_deneir_glyphs',
    inscription: 'A delicate inlay of melted wax and etched silver marks this forgotten scholar’s door:',
    prompt:
      '“Two gods revered in these halls share the emblem of an open eye—yet only one sets a lit candle above it, watching over scribes, glyphs, and cartographers beneath Oghma. Who bears that sign?”',
    choices: ['Deneir', 'Savras', 'Milil', 'Azuth'],
    answerIndex: 0,
    successText: 'A warm candle-glow ripples across the stone lintel and the latch withdraws.',
  },
  {
    id: 'avowed_oghma_symbol',
    clueTomeId: 'tome_oghma_temple',
    inscription: 'An old monastic plaque from the Temple of Oghma seals this archival passage:',
    prompt:
      '“Within the Court of Air stands Candlekeep’s grandest temple, devoted to Oghma, the Binder of What Is Known. Though he rules every library in Faerûn, what sits empty upon his holy symbol?”',
    choices: ['A blank scroll', 'An empty chalice', 'A broken quill', 'An unlit lantern'],
    answerIndex: 0,
    successText: 'The counterweighted masonry shifts smoothly — “Every great truth begins on an unwritten page.”',
  },
  {
    id: 'avowed_gond_shrine',
    clueTomeId: 'tome_gond_gears',
    inscription: 'Brass gears etched neatly into the slate doorway pose a craftsman’s test:',
    prompt:
      '“Inside Candlekeep’s Temple of Oghma stand three lesser shrines—to Deneir, to Milil, and to the four-spoked Lord of All Smiths who inspires inventors and lockmakers. Name that Wonderbringer.”',
    choices: ['Gond', 'Helm', 'Tymora', 'Lathander'],
    answerIndex: 0,
    successText: 'Hidden brass tumblers click in crisp mechanical harmony and swing the passage wide.',
  },
  {
    id: 'avowed_milil_harp',
    clueTomeId: 'tome_milil_songs',
    inscription: 'Faint musical staves run along the stone border of this secret doorway:',
    prompt:
      '“Chroniclers who preserve history in poetry and song leave offerings at a Candlekeep shrine marked by a five-stringed harp made of leaves. Which deity hears their verse?”',
    choices: ['Milil', 'Silvanus', 'Deneir', 'Savras'],
    answerIndex: 0,
    successText: 'Five soft harp notes ring from the stonework as the secret door unseals.',
  },
  {
    id: 'avowed_hearth_fire',
    clueTomeId: 'tome_hearth_wards',
    inscription: 'A ward-stone inscribed with the ancient Laws of Preservation blocks the passage:',
    prompt:
      '“Candlekeep’s Fire Suppression ward snuffs any flame larger than a single candle throughout the keep—save for one warm exception in the Court of Air. Where may a true hearthfire burn?”',
    choices: ['The Hearth', 'The Barn Door', 'The House of the Binder', 'The Emerald Door'],
    answerIndex: 0,
    successText: 'The protective ward acknowledges your answer and opens the hidden way.',
  },
  {
    id: 'avowed_miirym',
    clueTomeId: 'tome_sentinel_wyrm',
    inscription: 'Frost-rimmed draconic script warns all intruders away from this concealed vault:',
    prompt:
      '“Slain long ago for raiding Candlekeep’s treasures, an ancient silver dragon’s spirit was bound to guard the library’s deepest vaults as the Sentinel Wyrm. What is her name?”',
    choices: ['Miirym', 'Iymrith', 'Klauth', 'Tiamat'],
    answerIndex: 0,
    successText: 'A faint whisper of silver scales sweeps past as the ancient vault bolt retracts.',
  },
  {
    id: 'avowed_emerald_door',
    clueTomeId: 'tome_orders_accordance',
    inscription: 'Carved in formal Avowed script above a concealed corridor entrance:',
    prompt:
      '“Visitors who bring a unique book along the Way of the Lion are welcomed into the Court of Air—yet what famous portal guards the sole entrance into Candlekeep’s restricted Inner Ward?”',
    choices: ['The Emerald Door', 'The Amber Gate', 'The Barn Door', 'The Moonlit Arch'],
    answerIndex: 0,
    successText: 'Emerald light glints along the hidden seams as the stone doorway parts.',
  },
  {
    id: 'avowed_savras_heresy',
    clueTomeId: 'tome_heresy_1371',
    inscription: 'An old scholar’s inquiry etched beside a watchful stone relief:',
    prompt:
      '“Orthodox clergy of Savras swear to ‘conceal nothing’—rejecting secrecy even for benign motives. Which heretical 1371 DR sect of archivists defied that dogma to secretly hoard lore against Cyric?”',
    choices: [
      'The Benign Order of the Third Eye',
      'The Harpers',
      'The Order of the Gauntlet',
      'The Zhentarim',
    ],
    answerIndex: 0,
    successText: 'The ward’s inscription dims cleanly — “Truth spoken aloud breaks every hidden seal.”',
  },
  {
    id: 'avowed_feast_moon',
    clueTomeId: 'tome_feast_vision',
    inscription: 'Astronomical dials set into the secret wall await a learned scholar:',
    prompt:
      '“Once each year, orthodox followers of Savras observe ‘The Vision’—meditating for twenty-four unbroken hours amid steam or incense for a glimpse of fate. On which holy festival is it kept?”',
    choices: ['The Feast of the Moon', 'Midsummer', 'Greengrass', 'Highharvestide'],
    answerIndex: 0,
    successText: 'The lunar dial aligns with a soft click, revealing the concealed passage.',
  },
  {
    id: 'avowed_shar_shadow',
    clueTomeId: 'tome_spellplague_shar',
    inscription: 'A dark marble seal etched by an ancient archmage bars this secret threshold:',
    prompt:
      '“In 1385 DR, Cyric murdered Mystra and triggered the Spellplague with the aid of a goddess whose Shadow Weave clouds divination and hides secrets from Savras’s sight. Name her.”',
    choices: ['Shar', 'Selûne', 'Umberlee', 'Auril'],
    answerIndex: 0,
    successText: 'Clear light scatters the dark runes and swings the hidden passage open.',
  },
];

/**
 * Portrait cutscene scripts.
 * Layout convention:
 *  - NPC (A'lai Aivenmore) always stands on the BOTTOM-LEFT facing right.
 *  - Player hero (Corval or Wizbang) always stands on the BOTTOM-RIGHT facing left.
 */
export const CUTSCENES = {
  intro_corval: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep',
    lines: [
      {
        speaker: 'npc',
        text: 'Stand up straight, Shaedmokker. The council—over my formal objection—has once again decided to outsource Candlekeep’s hazards to your “Peculiar Periodicals” barely days after your return from the Fields of the Dead.',
      },
      {
        speaker: 'player',
        text: 'Er—yes, Great Reader. Still brushing rocket soot out of my feathers, actually. Wait—did you really object? Usually you’re eager to send me out of sight—uh, not that I’m complaining!',
      },
      {
        speaker: 'npc',
        text: 'Do not flatter yourself. The existence of a standing troupe of expendable errand-runners offends proper Avowed discipline. Since the Great Readers would not listen to reason, I have at least amended the mandate.',
      },
      {
        speaker: 'npc',
        text: 'Stonky Noptopper’s mechanical pests—Skitterwidgets—have built brood nests throughout the lower stacks beneath the Inner Ward, undermining stonework and collapsing doorways. You are to clear them at a measured pace—not hurl yourself blindly into unstable masonry.',
      },
      {
        speaker: 'npc',
        text: 'Search desks and chests for iron keys where chambers are bolted. Where rubble bars a hallway, look to adjoining rooms for our ancestors’ ancient Avowed riddle-passages. Mind your rations, and do not force me to file a casualty ledger with the Keeper of Tomes.',
      },
      {
        speaker: 'player',
        text: 'Clear brood nests, check side rooms for old Avowed passages, keep rations handy, and don’t die. Got it. *The Tenebris Devoratem* and I will try to keep the paperwork minimal.',
      },
    ],
  },

  intro_wizbang: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep',
    lines: [
      {
        speaker: 'npc',
        text: 'Coppertop-Bronzebeard. The Great Readers—against my dissent—have voted to dispatch the Peculiar Periodicals straight back underground so soon after the Barn Door debacle. At least they sent someone who understands clockwork.',
      },
      {
        speaker: 'player',
        text: 'Happy to assist, Great Reader! Though I still maintain Stonky’s Skitterwidgets had a clever little chassis—just terribly calibrated, self-replicating, and awfully rough on load-bearing stonework.',
      },
      {
        speaker: 'npc',
        text: 'Spare me the engineering commentary and attend to the amended brief. I struck the council’s ridiculous deadline from the order; proceed only as your supplies permit. Several doorways below have already collapsed.',
      },
      {
        speaker: 'npc',
        text: 'When rubble blocks a hall, inspect adjoining rooms for older Avowed riddle-passages, and check furnishings for iron keys. Dismantle the brood nests and return intact—I have no patience for explaining another reckless loss to the Keeper of Tomes.',
      },
      {
        speaker: 'player',
        text: 'Dismantle brood nests, watch the stonework, use the Avowed bypasses, and return with every bolt accounted for. Logged and prioritized, Great Reader!',
      },
    ],
  },

  first_tome_corval: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore (via Sending)',
    npcTitle: 'Great Reader of Candlekeep',
    lines: [
      {
        speaker: 'player',
        text: 'Uh—Great Reader? Sorry to interrupt over the Sending stone, I know you’re busy—but I just pulled a book out of a hiding spot down here. Dry, intact… with a faded yellow eye stamped inside the cover.',
      },
      {
        speaker: 'npc',
        text: 'Read me that title again, Shaedmokker! Impossible. That volume was struck from the master catalogs over a century ago as lost—wait. Did you say a faded yellow eye?',
      },
      {
        speaker: 'player',
        text: 'Yeah, right on the flyleaf, alongside marginalia dated around 1371 DR. Whoever hid it knew these lower cellars well—even tucked it near the old Avowed passages.',
      },
      {
        speaker: 'npc',
        text: 'Hmph. Do not jump to conclusions without evidence—we assumed the single vault uncovered beneath the Court of Air after that circus fiasco was an isolated anomaly. Still… bring back any other lost volumes you uncover.',
      },
      {
        speaker: 'npc',
        text: 'And take the time to read what you recover (press B), Shaedmokker. Old Candlekeep volumes have a habit of holding forgotten knowledge that may aid you in your endeavors down there.',
      },
    ],
  },

  first_tome_wizbang: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore (via Sending)',
    npcTitle: 'Great Reader of Candlekeep',
    lines: [
      {
        speaker: 'player',
        text: 'Great Reader, transmitting an anomaly: I just uncovered a hidden volume down in the lower stacks—dry, intact, and marked with a faded yellow eye stamp on the flyleaf.',
      },
      {
        speaker: 'npc',
        text: 'Confirm that catalog title at once, Wizbang! That volume has been listed as lost for more than a century. A yellow eye stamp… hmph. We believed the archive beneath the Court of Air was the only such cache.',
      },
      {
        speaker: 'player',
        text: 'The marginalia date near 1371 DR, Great Reader. It was definitely concealed on purpose, not misfiled by a clumsy novice.',
      },
      {
        speaker: 'npc',
        text: 'I will not speculate on a single specimen. Secure any other lost volumes you encounter, and take the time to read them (press B)—you may well find forgotten knowledge inside that aids you in your endeavors.',
      },
    ],
  },

  floor_2_corval: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore (via Sending)',
    npcTitle: 'Great Reader of Candlekeep',
    lines: [
      {
        speaker: 'npc',
        text: 'Shaedmokker. The ward-stones show you descended to the second underlevel. The masonry down there is centuries older and far less sound—expect heavier collapses and larger brood nests.',
      },
      {
        speaker: 'player',
        text: 'Oh, lovely. Crumbled ceilings, bigger clockwork roaches, and ancient Avowed trivia wards. At least *The Tenebris Devoratem* seems strangely eager.',
      },
      {
        speaker: 'npc',
        text: 'Keep that dreadful alabaster book aimed strictly at the constructs, and rest before your rations run thin. Also—I have been comparing the ink on that eye-stamped book against our records from beneath the Court of Air. Report immediately if you find more.',
      },
    ],
  },

  floor_2_wizbang: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore (via Sending)',
    npcTitle: 'Great Reader of Candlekeep',
    lines: [
      {
        speaker: 'npc',
        text: 'Wizbang. The ward-stones confirm you have entered the second underlevel. Expect poorer masonry, larger brood nests, and older Avowed riddle-wards.',
      },
      {
        speaker: 'player',
        text: 'Noted, Great Reader—structural degradation is already measurable down here. I’ll watch my supplies and log any further misplaced volumes.',
      },
      {
        speaker: 'npc',
        text: 'See that you do. I am cross-referencing that 1371 DR stamp against the ledgers from the Court of Air vault, and I want hard evidence before I brief the other Great Readers.',
      },
    ],
  },

  floor_tomes_complete_corval: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore (via Sending)',
    npcTitle: 'Great Reader of Candlekeep',
    lines: [
      {
        speaker: 'player',
        text: 'Great Reader! That makes three long-lost volumes recovered on this tier alone—every single one bearing that same yellow eye stamp and 1371 DR archivist ink.',
      },
      {
        speaker: 'npc',
        text: 'Three hidden caches on one underlevel… By Oghma, the records match. The Benign Order of the Third Eye did not stop at their secret archive under the Court of Air—those heretical Savrans salted stolen tomes throughout our entire lower foundation!',
      },
      {
        speaker: 'npc',
        text: 'Adequate work, Shaedmokker—I have entered a formal commendation in the Avowed ledger. Do not get cocky; check your rations and rest before descending further.',
      },
    ],
  },

  floor_tomes_complete_wizbang: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore (via Sending)',
    npcTitle: 'Great Reader of Candlekeep',
    lines: [
      {
        speaker: 'player',
        text: 'Update, Great Reader: three long-lost volumes secured on this level—all stamped with the same yellow eye and 1371 DR catalog markings.',
      },
      {
        speaker: 'npc',
        text: 'Then the conclusion is inescapable. The Benign Order of the Third Eye did not confine their hoarding to the single secret archive we uncovered beneath the Court of Air—they hid caches across the deep stacks as well.',
      },
      {
        speaker: 'npc',
        text: 'Competent work, Coppertop-Bronzebeard. Your Avowed Renown ledger has been updated accordingly. Repair and restock before you venture any deeper.',
      },
    ],
  },

  meet_modron_corval: {
    npcId: 'modron',
    npcName: 'Monodrone-417',
    npcTitle: 'Candlekeep Logistics Modron · Mechanus Detachment',
    lines: [
      {
        speaker: 'npc',
        text: 'GREETINGS, DESIGNATION: PECULIAR PERIODICAL. UNIT 417 HAS BEEN ASSIGNED TO LOWER-STACK REQUISITION DUTY ON EVERY EVEN-NUMBERED TIER. PLEASE PRESENT AUTHORIZED GOLD COINAGE.',
      },
      {
        speaker: 'player',
        text: 'Oh—right, one of the Keep’s Modrons! Wait, you’re selling potions and rations down here while Skitterwidgets are chewing through the floor?',
      },
      {
        speaker: 'npc',
        text: 'AFFIRMATIVE. ORDERLY INVENTORY DISTRIBUTION MUST CONTINUE REGARDLESS OF UNAUTHORIZED ARACHNID CONSTRUCTS. VIALS, RATIONS, KEYS, AND ARCANE CALIBRATIONS ARE AVAILABLE AT STANDARDIZED RATES.',
      },
    ],
  },

  meet_modron_wizbang: {
    npcId: 'modron',
    npcName: 'Monodrone-417',
    npcTitle: 'Candlekeep Logistics Modron · Mechanus Detachment',
    lines: [
      {
        speaker: 'npc',
        text: 'GREETINGS, FELLOW CONSTRUCT UNIT: WIZBANG. UNIT 417 MAINTAINS AN EVEN-TIER QUARTERMASTER DEPOT FOR AVOWED PERSONNEL. GOLD COINAGE MAY BE EXCHANGED FOR FIELD SUPPLIES AND CHASSIS UPGRADES.',
      },
      {
        speaker: 'player',
        text: 'Well now, a genuine Mechanus Monodrone running supply logistics! Finally someone down here whose gears actually run on schedule. Let’s see what you’ve got in stock!',
      },
      {
        speaker: 'npc',
        text: 'COMPLIMENT LOGGED UNDER: IRRELEVANT YET PLEASING. OPENING REQUISITION LEDGER.',
      },
    ],
  },

  orrin_resurrect_corval: {
    npcId: 'orrin',
    npcName: 'Avowed Adjutant Orrin Glass',
    npcTitle: 'Priest of Deneir · Peculiar Periodicals Adjutant',
    lines: [
      {
        speaker: 'npc',
        text: 'Phew… give an old man a moment to catch his breath, would you? Those stone stairs go on forever… ah, there’s my spectacles. Now hold still while I brush the diamond dust off my sleeve—*by Deneir’s candle and open eye, rise!*',
      },
      {
        speaker: 'player',
        text: 'Gah—*cough!* Orrin?! Thanks, really—though how long was I out? Feels like hours passed down here…',
      },
      {
        speaker: 'npc',
        text: 'Eh? *Flowers*? No, no, lad, there aren’t any flowers in the sub-cellars—just mold and those noisy brass beetles! Took me a good while to sort the requisition slips and hobble down here, mind you. You’re only back at half strength, so drink a vial or chew a ration before wandering off!',
      },
    ],
  },

  orrin_resurrect_wizbang: {
    npcId: 'orrin',
    npcName: 'Avowed Adjutant Orrin Glass',
    npcTitle: 'Priest of Deneir · Peculiar Periodicals Adjutant',
    lines: [
      {
        speaker: 'npc',
        text: 'Easy now… let me set my satchel down… where did I put the consecrated ink and diamond powder? Oh, right, left pocket. *By Deneir’s steady flame, spark once more, little friend!*',
      },
      {
        speaker: 'player',
        text: 'Systems… rebooting! Half power across vitality and aether reserves—whew! Much obliged, Orrin, though my internal chronometer says quite a bit of time elapsed!',
      },
      {
        speaker: 'npc',
        text: 'What’s that? *Internal thermometer*? Speak up, Wizbang, the acoustics down here are dreadful! Anyway, I got here as fast as fifty-year-old knees allow. Patch yourself up before those skitter-things come poking back around.',
      },
    ],
  },

  k9_first_deploy_wizbang: {
    npcId: 'k9',
    npcName: 'K-9',
    npcTitle: 'Steel Defender · Coppertop-Bronzebeard Construct',
    lines: [
      {
        speaker: 'npc',
        text: 'Right you are, Master Wizbang! Dreadfully dusty down here in the lower stacks, isn’t it? And those unmannered brass arachnids appear to be chewing on the stonework—most uncivilized.',
      },
      {
        speaker: 'player',
        text: 'Glad to have you on point, K-9! Keep their mandibles busy while I line up my Repeating Shot Revolver—and stay close if we need to ride!',
      },
      {
        speaker: 'npc',
        text: 'Splendid plan, sir. Force-Empowered Rend primed and calibrated. Tally-ho, Master Wizbang!',
      },
    ],
  },

  k9_first_mount_wizbang: {
    npcId: 'k9',
    npcName: 'K-9',
    npcTitle: 'Steel Defender · Coppertop-Bronzebeard Construct',
    lines: [
      {
        speaker: 'npc',
        text: 'Saddle locks engaged, Master Wizbang! Do mind your top hat on the low archways—I shall take us up to a brisk forty-foot gallop.',
      },
      {
        speaker: 'player',
        text: 'Hah! Now we’re moving! Keep your deflectors up and hold steady—let’s show Stonky’s scrap-bugs what real Coppertop-Bronzebeard firepower looks like!',
      },
      {
        speaker: 'npc',
        text: 'Quite right, sir. Deflect Attack at the ready—fire at your leisure!',
      },
    ],
  },

  intro_solana: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep · Inner Ward',
    lines: [
      {
        speaker: 'npc',
        text: 'Ah. Solana. Barefoot in the Inner Ward once again, I see. Kindly refrain from setting fire to any oak shelving while you are below—and no, you may not loose deinonychus onto the upper carpets.',
      },
      {
        speaker: 'player',
        text: '…The stone beneath us hums with metal vermin. Flame cleanses rot; the pack hunts what flees. That is enough.',
      },
      {
        speaker: 'npc',
        text: 'Blunt, yet undeniably effective. Stonky’s Skitterwidgets have nested deep beneath the stacks. Clear their Brood Nests, and if you come across any displaced Candlekeep volumes—*do not* leave them behind. Bring them back intact.',
      },
      {
        speaker: 'player',
        text: 'Pressed leaves bound in dead hide. Still, I will gather them for you. As for your lettered wards—I have no use for ink. Where old stone settles, a spider finds a seam.',
      },
      {
        speaker: 'npc',
        text: 'I… very well. Use whatever woodland ingenuity keeps you whole. Mind your rations, and do not make me answer to the Keeper of Tomes for another reckless casualty.',
      },
    ],
  },

  first_tome_solana: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep · Inner Ward',
    lines: [
      {
        speaker: 'npc',
        text: 'Hold on—Solana, tilt that toward the speaking-stone! By Deneir’s ink, where on Toril did you unearth a volume bearing an Inner Ward catalogue stamp?!',
      },
      {
        speaker: 'player',
        text: 'Beneath fallen slate. It smells of damp root and long neglect.',
      },
      {
        speaker: 'npc',
        text: 'That treatise has been missing from the catalogues for centuries! Wait… we did uncover one secret cache of the heretical Benign Order of the Third Eye beneath the Court of Air recently, yet we believed it was the only one…',
      },
      {
        speaker: 'player',
        text: 'Men hide what they fear to lose, and lose what they hide too well. I will keep the pack dry until we return.',
      },
      {
        speaker: 'npc',
        text: 'Yes—*please* keep them un-singed while you hold that fiery form! Bring up every stray volume you uncover; the Avowed will record your standing.',
      },
    ],
  },

  floor_2_solana: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep · Inner Ward',
    lines: [
      {
        speaker: 'npc',
        text: 'Solana. The ward-stones register you on the second underlevel. The masonry is damper and older down there—and the Skitterwidget nests are far larger.',
      },
      {
        speaker: 'player',
        text: '…The air grows colder. Older stone cracks deeper, and the pack catches the scent of oil.',
      },
      {
        speaker: 'npc',
        text: 'Do try not to bring an archive ceiling down upon yourself. Keep collecting any hidden volumes you pass—there is a pattern forming down there, and I intend to uncover it.',
      },
    ],
  },

  floor_tomes_complete_solana: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep · Inner Ward',
    lines: [
      {
        speaker: 'npc',
        text: 'Remarkable. Every displaced volume on that tier accounted for—and miraculously none of them reduced to ash! Wait… I recognize the yellow chalk-marks along those spines.',
      },
      {
        speaker: 'player',
        text: 'Bitter ochre, painted by nervous hands long before your time. Whoever hid them did not trust their own house.',
      },
      {
        speaker: 'npc',
        text: 'Indeed they did not. The Benign Order of the Third Eye did not stop at the Court of Air—they secreted caches throughout the lower levels. Your Avowed Renown has been raised, Solana. Rest and eat before descending further.',
      },
    ],
  },

  meet_modron_solana: {
    npcId: 'modron',
    npcName: 'Monodrone-417',
    npcTitle: 'Candlekeep Logistics Modron · Mechanus Detachment',
    lines: [
      {
        speaker: 'npc',
        text: 'GREETINGS, DESIGNATION: LARGE SYLVAN HUMANOID. UNIT 417 OPERATES AN EVEN-TIER SUPPLY DEPOT. EXCHANGE GOLD COINAGE FOR RATIONS, POTIONS, KEYS, OR FIELD CALIBRATIONS.',
      },
      {
        speaker: 'player',
        text: '…A clockwork spirit, far from its forest. Still, your wares are honest. Show me your provisions.',
      },
      {
        speaker: 'npc',
        text: 'AFFIRMATIVE. TRAVEL RATIONS AND HERBAL VIALS ARE STOCKED IN ORDERLY QUANTITIES. PLEASE DO NOT IGNITE UNIT 417.',
      },
    ],
  },

  orrin_resurrect_solana: {
    npcId: 'orrin',
    npcName: 'Avowed Adjutant Orrin Glass',
    npcTitle: 'Priest of Deneir · Peculiar Periodicals Adjutant',
    lines: [
      {
        speaker: 'npc',
        text: 'Oof… my aching back… tending to an eight-foot Firbolg on cold flagstones is no small errand for fifty-year-old knees! Ah, here is my diamond dust… *by Deneir’s steady flame, breathe again, Solana!*',
      },
      {
        speaker: 'player',
        text: '…A steady hand, old clerk. You called the ember back before it cooled. My thanks.',
      },
      {
        speaker: 'npc',
        text: 'Eh? *Called the timber back to school*? Speak up, lass, these cellars echo terribly! Took me a fair spell to hobble down those steps—you’re only at half strength, so eat a ration before you wander off!',
      },
    ],
  },

  intro_crimson: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep · Inner Ward',
    lines: [
      {
        speaker: 'npc',
        text: 'Crimson Rose. Do kindly keep that—*ahem*—flamboyant red hat out of the aisle lamps, and for Deneir’s sake keep your fiery little spirit away from the dry vellum on the upper shelves.',
      },
      {
        speaker: 'player',
        text: 'Relax, Great Reader—Sparky only chars what tries to bite us. And Fearl wasn’t using this hat anyway. Where are the constructs nesting?',
      },
      {
        speaker: 'npc',
        text: 'Throughout the lower vaults beneath the Inner Ward. Stonky’s Skitterwidgets have built Brood Nests in the older chambers. Clear them out, and recover any displaced Candlekeep volumes you find along the way.',
      },
      {
        speaker: 'player',
        text: 'Got it—clear the nests, rescue the books, try not to scorch the bindings. Don’t worry, Shadowblossom remedies travel light, and Sparky loves a good cellar hunt.',
      },
      {
        speaker: 'npc',
        text: 'Take the time to read any volumes you recover—knowledge tends to repay those who look closely. Now go on, watch your step, and do *not* burn down my archive.',
      },
    ],
  },

  first_tome_crimson: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep · Inner Ward',
    lines: [
      {
        speaker: 'npc',
        text: 'Wait a moment—Crimson Rose, hold that binding closer to the speaking-stone! By Oghma’s quill, where did you unearth a volume stamped from the old Inner Ward shelves?!',
      },
      {
        speaker: 'player',
        text: 'Tucked away where nobody was supposed to look. Barely a singe mark on it, either—you’re welcome.',
      },
      {
        speaker: 'npc',
        text: 'That treatise has been missing from the catalogues for centuries! Wait… the Avowed did uncover one hidden cache of the heretical Benign Order of the Third Eye beneath the Court of Air recently, yet we believed it was the only one…',
      },
      {
        speaker: 'player',
        text: 'People who hoard secrets rarely stop at just one hiding spot. I’ll keep an eye out for the rest while Sparky and I clear the stacks.',
      },
      {
        speaker: 'npc',
        text: 'Please do—and keep your flames aimed squarely at the constructs! Every recovered volume will be entered into the Avowed ledger in your name.',
      },
    ],
  },

  floor_2_crimson: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep · Inner Ward',
    lines: [
      {
        speaker: 'npc',
        text: 'Crimson Rose. The ward-stones place you on the second underlevel. The stonework is older down there, and the Skitterwidget broods have grown bolder.',
      },
      {
        speaker: 'player',
        text: 'I can feel the chill already—good thing my Ring of Warmth still pulls its weight. Sparky’s itching to warm the place up.',
      },
      {
        speaker: 'npc',
        text: 'Warm it up *judiciously*. Keep gathering every stray volume you discover; there is a deliberate hand behind those hidden caches, and I intend to see the whole picture.',
      },
    ],
  },

  floor_tomes_complete_crimson: {
    npcId: 'aivenmore',
    npcName: 'Great Reader A’lai Aivenmore',
    npcTitle: 'Great Reader of Candlekeep · Inner Ward',
    lines: [
      {
        speaker: 'npc',
        text: 'Well done, Crimson Rose—every last displaced volume on that tier recovered, and not a single page crisped! Look closely at the spine… yes, that pale ochre eye-mark.',
      },
      {
        speaker: 'player',
        text: 'A third-eye sigil tucked under the leather. Guess the Benign Order left more than one stash down here before they vanished.',
      },
      {
        speaker: 'npc',
        text: 'Precisely my fear. Their archivists hid caches across multiple lower vaults. I have raised your standing with the Avowed—catch your breath before heading deeper.',
      },
    ],
  },

  meet_modron_crimson: {
    npcId: 'modron',
    npcName: 'Monodrone-417',
    npcTitle: 'Candlekeep Logistics Modron · Mechanus Detachment',
    lines: [
      {
        speaker: 'npc',
        text: 'GREETINGS, DESIGNATION: HALF-ELF PYROMANCER IN STATISTICALLY IMPROBABLE RED HEADWEAR. UNIT 417 OPERATES AN EVEN-TIER SUPPLY DEPOT.',
      },
      {
        speaker: 'player',
        text: 'Hey now—it’s a *very* good hat. And don’t worry, Sparky knows the difference between a friendly Modron and a Skitterwidget. What’ve you got in stock?',
      },
      {
        speaker: 'npc',
        text: 'RATIONS, EMBER DEW VIALS, IRON KEYS, AND FIELD UPGRADES ARE AVAILABLE FOR GOLD EXCHANGE. THERMAL EMISSIONS REMAIN WITHIN TOLERABLE PARAMETERS.',
      },
    ],
  },

  orrin_resurrect_crimson: {
    npcId: 'orrin',
    npcName: 'Avowed Adjutant Orrin Glass',
    npcTitle: 'Priest of Deneir · Peculiar Periodicals Adjutant',
    lines: [
      {
        speaker: 'npc',
        text: 'Whew… my poor knees… smelled woodsmoke and rosemary all the way down the stairs and knew it had to be Crimson Rose! Hold still now—*by Deneir’s steady lamp, rise again, friend!*',
      },
      {
        speaker: 'player',
        text: 'Ugh… thanks, Orrin. Even a Shadowblossom healer needs a hand now and then. Is my hat still intact?',
      },
      {
        speaker: 'npc',
        text: 'Eh? *Did your cat get a snack?* Speak up, these vaults ring like a brass bell! Took me a good spell to hobble down here—you’re back at half strength, so chew a few berries or a ration before you press on!',
      },
    ],
  },
};

export const K9_BRITISH_BARKS = [
  'Tally-ho!',
  'Most uncivilized!',
  'Right away, sir!',
  'Cheerio, beetle!',
  'Frightfully rude!',
  'Splendid form!',
  'Mind the chassis!',
];

export const ORRIN_DEATH_QUOTES = [
  '“Eh? Speak up! Someone took a tumble in the lower stacks? Toss the diamond-dust fee in the tray and I’ll shuffle down as soon as I find my spectacles…”',
  '“What’s that—*kittens in the widgets*? Never mind, child. If you’ve coin for Deneir’s ritual components, I’ll make my way down… eventually.”',
  '“Fifty years old and still hauling prayer satchels down six flights of slate… pay the component tithe and I’ll bring you right back where you fell—half strength, mind you.”',
  '“Everyone mumbles these days! Hand over the gold for the diamond dust and incense, and I’ll be right along once I lock up the ledger.”',
];

export const MODRON_SHOP_ITEMS = [
  {
    id: 'hp_potion',
    kind: 'consumable',
    name: 'Crimson Health Vial',
    desc: 'Restores 45% Max HP in combat (Hotkey 1).',
    baseCost: 35,
    stockPerFloor: 3,
    iconPath: './assets/items/Glassware_Red_Potion_Bottle_D_1x1.png',
    tag: 'Supply',
  },
  {
    id: 'mp_potion',
    kind: 'consumable',
    name: 'Sapphire Mana Vial',
    desc: 'Restores 55% Max MP (+2 SP for Corval) (Hotkey 2).',
    baseCost: 35,
    stockPerFloor: 3,
    iconPath: './assets/items/Glassware_Blue_Potion_Bottle_D_1x1.png',
    tag: 'Supply',
  },
  {
    id: 'ration',
    kind: 'consumable',
    name: 'Travel Rations Pack',
    desc: 'Press R when safe to take a Short Rest for full HP, MP & SP.',
    baseCost: 55,
    stockPerFloor: 2,
    iconPath: './assets/items/Food_Ration_Cloth_White_F_1x1.png',
    tag: 'Rest',
  },
  {
    id: 'key',
    kind: 'consumable',
    name: 'Avowed Iron Key',
    desc: 'Unlocks a bolted iron vault door on any underlevel.',
    baseCost: 75,
    stockPerFloor: 1,
    iconPath: null,
    iconGlyph: 'key',
    tag: 'Utility',
  },
  {
    id: 'upgrade_hp',
    kind: 'upgrade',
    upgradeKey: 'maxHp',
    name: 'Mechanus Vitality Ward',
    desc: 'Permanently increases Max HP by +12 (and heals +12 HP).',
    baseCost: 95,
    stepCost: 60,
    maxLevel: 3,
    iconPath: null,
    iconGlyph: 'vitality',
    tag: 'Upgrade',
  },
  {
    id: 'upgrade_mp',
    kind: 'upgrade',
    upgradeKey: 'maxMp',
    name: 'Aether Reservoir Coil',
    desc: 'Permanently increases Max MP by +15 (and restores +15 MP).',
    baseCost: 90,
    stepCost: 55,
    maxLevel: 3,
    iconPath: null,
    iconGlyph: 'aether',
    tag: 'Upgrade',
  },
  {
    id: 'upgrade_dmg',
    kind: 'upgrade',
    upgradeKey: 'damage',
    name: 'Lawful Focus Lens',
    desc: 'Permanently increases all spell & attack damage by +2.',
    baseCost: 120,
    stepCost: 75,
    maxLevel: 3,
    iconPath: null,
    iconGlyph: 'focus',
    tag: 'Upgrade',
  },
];

export function getShopItemPrice(item, shopUpgrades = {}) {
  if (!item) return 0;
  if (item.kind === 'upgrade') {
    const tier = shopUpgrades[item.upgradeKey] || 0;
    return item.baseCost + tier * (item.stepCost || 50);
  }
  return item.baseCost;
}

/**
 * Scales Orrin Glass's Deneir ritual component fee by underlevel depth and
 * prior resurrections so it stays meaningful alongside Modron shop spending.
 */
export function getResurrectionCost(depth = 1, resurrections = 0) {
  return 50 + Math.max(0, depth - 1) * 35 + Math.max(0, resurrections) * 40;
}

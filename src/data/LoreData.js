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
        text: 'Do not look so startled, Shaedmokker. I argued—at length—against sending the Peculiar Periodicals straight back underground when you have barely returned from the Fields of the Dead.',
      },
      {
        speaker: 'player',
        text: 'Oh! Er—thank you, Great Reader? Wait—that *was* you looking out for us, right? Not just hoping the rest of us don’t blow up another tower? Because technically Stonky lit the rockets, not—',
      },
      {
        speaker: 'npc',
        text: 'Hush. I have not forgotten who pulled me clear when that alchemical abomination tore apart the Court of Air. What troubles me is the Great Readers’ habit of throwing your little troupe into every hazard so the Avowed stay safe.',
      },
      {
        speaker: 'npc',
        text: 'Yet the council voted, and the lower stacks beneath the Inner Ward are crawling with Stonky’s Skitterwidgets. Their brood nests are undermining foundations and collapsing doorways.',
      },
      {
        speaker: 'npc',
        text: 'I have tempered the mandate as far as protocol allows: clear the nests at your own pace, carry iron keys where doors are bolted, and use the ancient Avowed riddle-passages if rubble blocks a corridor. Do not be reckless.',
      },
      {
        speaker: 'player',
        text: 'Right! Smash brood nests, keep our rations handy, don’t get eaten by clockwork roaches, and report back alive. *The Tenebris Devoratem* and I can—probably—handle that.',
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
        text: 'Coppertop-Bronzebeard. Good—if the Great Readers insist on throwing another Peculiar Periodical into harm’s way so soon after the Barn Door crash, at least it is one who understands clockwork.',
      },
      {
        speaker: 'player',
        text: 'Always happy to help, Great Reader! Though I still say Stonky’s Skitterwidgets had a clever little chassis—just terribly calibrated, self-replicating, and very rude to stonework.',
      },
      {
        speaker: 'npc',
        text: 'Spare me the engineering praise and listen carefully. I have softened the council’s orders: you are not to push deeper than your supplies allow. The nests below have already collapsed several doorways.',
      },
      {
        speaker: 'npc',
        text: 'If rubble bars your way, check adjoining chambers for our ancestors’ ancient Avowed riddle-passages, and search desks or chests for iron keys. Return to the Court of Air in one piece—K-9 would be insufferable if you did not.',
      },
      {
        speaker: 'player',
        text: 'Dismantle the brood nests, watch the structural integrity, mind my rations, and come back with all bolts intact. Logged and prioritized, Great Reader!',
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
        text: 'Uh—Great Reader? Sorry to bother you on the Sending stone, I know you’re busy—but I just found a book hidden down here. Dry, intact… with a weird faded yellow eye stamped inside the cover.',
      },
      {
        speaker: 'npc',
        text: 'Wait—read me that title again, Shaedmokker! Impossible. That volume was marked lost—presumed destroyed—in the Candlekeep master catalogs more than a century ago!',
      },
      {
        speaker: 'player',
        text: 'Seriously? Because it looks like someone deliberately tucked it away down here around 1371 DR. Whoever hid it knew the lower stacks well—and maybe even used Candlekeep’s old secret chambers.',
      },
      {
        speaker: 'npc',
        text: 'Disturbing… and extraordinary. Keep your eyes open for any other lost volumes hidden on each tier—there may be more tucked into nests, false panels, or sealed rooms. And read every book you recover (press B)!',
      },
      {
        speaker: 'npc',
        text: 'Their pages preserve Candlekeep histories and temple lore that may answer our ancestors’ riddle-wards cleanly—without getting yourself shocked by a misfired glyph. Stay sharp down there, Corval.',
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
        text: 'Great Reader, transmitting an unexpected find: I just uncovered a hidden volume down in the lower stacks—completely intact, stamped with an unfamiliar faded yellow eye on the flyleaf.',
      },
      {
        speaker: 'npc',
        text: 'Hold on—confirm that title, Wizbang! By Oghma’s ink, that volume was struck from the active catalogs over a century ago as lost! How on Toril did it end up concealed beneath the Inner Ward?',
      },
      {
        speaker: 'player',
        text: 'No accidental misfiling here, Great Reader—it was stashed deliberately, and the marginalia date back near 1371 DR. Someone inside Candlekeep was hiding books down here.',
      },
      {
        speaker: 'npc',
        text: 'Then this infestation has uncovered a very old secret. Recover any other lost volumes you find—and review their pages (press B). The archival lore inside them can help you unlock our older Avowed riddle-passages safely.',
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
        text: 'Shaedmokker—report. Our ward-stones show you descended to the second underlevel. The masonry down there is far older and less stable; I told the council we should shore up the ceiling before sending anyone lower.',
      },
      {
        speaker: 'player',
        text: 'Aw, you *do* check the ward-stones for me! Er—I mean, noted, Great Reader! Crushed doorways, bigger metal roach nests, and ancient Avowed pop-quizzes. At least *The Tenebris Devoratem* seems weirdly enthusiastic.',
      },
      {
        speaker: 'npc',
        text: 'Keep that unsettling alabaster book pointed strictly at the constructs, rest whenever your rations allow, and watch for more of those mysteriously hidden volumes. Do not make me explain to the Periodicals why you got cornered.',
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
        text: 'Wizbang—the ward-stones indicate you have reached the second underlevel. Expect heavier structural damage, larger brood nests, and older Avowed riddle-wards guarding the lower halls.',
      },
      {
        speaker: 'player',
        text: 'Structural integrity is definitely degrading down here, Great Reader. I’ll keep the sidearm warm, monitor my supplies, and catalog any other lost volumes I uncover.',
      },
      {
        speaker: 'npc',
        text: 'Good. Take no needless chances—the Great Readers may forget you are not expendable, but I do not.',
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
        text: 'Great Reader! I just found a third long-lost volume on this tier—that looks like every hidden stash on this floor accounted for, and not a single singed page!',
      },
      {
        speaker: 'npc',
        text: 'Three lost volumes on a single level… whoever concealed them in 1371 DR was staggeringly thorough. I have entered an official commendation in the Avowed ledger for you, Corval. Now catch your breath before going any deeper.',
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
        text: 'Update, Great Reader: that makes three long-lost volumes recovered and logged on this level. Whoever hid these beneath the stacks left quite a trail.',
      },
      {
        speaker: 'npc',
        text: 'Remarkable work, Coppertop-Bronzebeard. I have logged a Renown commendation with the Avowed and begun cross-referencing that yellow eye stamp in the upper archives. Mind your plating if you proceed downward.',
      },
    ],
  },
};

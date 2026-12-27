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
  { min: 0, corvalTitle: 'Provisionally Tolerated', wizbangTitle: 'Contracted Artificer' },
  { min: 30, corvalTitle: 'Provisional Scribe', wizbangTitle: 'Avowed Contractor' },
  { min: 75, corvalTitle: 'Restored Acolyte', wizbangTitle: 'Honored Artificer' },
  { min: 135, corvalTitle: 'Trusted Archivist', wizbangTitle: 'Keeper’s Engineer' },
  { min: 210, corvalTitle: 'Keeper’s Confidant', wizbangTitle: 'Inner Ward Specialist' },
  { min: 300, corvalTitle: 'Warden of the Stacks', wizbangTitle: 'Champion of Candlekeep' },
];

export function getRenownRank(renown, heroId = 'corval') {
  let rank = AVOWED_RENOWN_RANKS[0];
  for (const r of AVOWED_RENOWN_RANKS) {
    if (renown >= r.min) rank = r;
  }
  return heroId === 'wizbang' ? rank.wizbangTitle : rank.corvalTitle;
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
        text: 'Do not mistake this summons for forgiveness, Shaedmokker. Your expulsion under the Orders of Accordance remains firmly on record.',
      },
      {
        speaker: 'player',
        text: 'Er—yes, Great Reader. Obviously. Though if memory serves, that treatise *was* misfiled under “Applied Evocation”—uh, not that I’m arguing! Please continue.',
      },
      {
        speaker: 'npc',
        text: 'I have neither the patience nor the hours for excuses. Weeks after Stonky Noptopper’s ludicrous Barn Door fiasco, his metallic pests—Skitterwidgets—have begun building brood nests in the lower stacks.',
      },
      {
        speaker: 'npc',
        text: 'Worse, their burrowing exposed stolen catalogs tied to a *heretical* Savran cult—the Benign Order of the Third Eye. Even orthodox priests of Savras condemn them for hoarding and hiding books in defiance of truth.',
      },
      {
        speaker: 'player',
        text: 'Wait—the heretics infiltrated the Avowed and stashed missing volumes inside Candlekeep’s *own* old hidden vaults? And some hallways have collapsed under the nests… so we’ll need the old Avowed riddle passages and keys to get around!',
      },
      {
        speaker: 'npc',
        text: 'Precisely. Smash the brood nests, read the books you recover—they hold Candlekeep’s histories and may answer our ancestors’ riddle-wards—and return every hidden tome for Avowed Renown. Now go.',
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
        text: 'Ah, the autognome artificer. Good. I prefer competence over theatrics, and I am told you understand mechanical abominations.',
      },
      {
        speaker: 'player',
        text: 'Constructs are my specialty, Great Reader! Stonky’s Skitterwidgets are clever little chassis—almost Gondar in spirit—just terribly calibrated and self-replicating.',
      },
      {
        speaker: 'npc',
        text: 'Spare me the engineering admiration and dismantle them. Their brood nests have collapsed entire doorways in the lower stacks beneath the Inner Ward.',
      },
      {
        speaker: 'npc',
        text: 'While down there, recover any hidden tomes stashed by the Benign Order of the Third Eye—a heretical cult of Savras that broke orthodox dogma to secretly hoard knowledge inside Candlekeep’s own ancient riddle-vaults.',
      },
      {
        speaker: 'player',
        text: 'Smash brood nests, find iron keys, read recovered books to solve ancient Avowed riddle bypasses, and return every missing tome. Logged and prioritized!',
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
        text: 'Uh—Great Reader? Can you hear me on this Sending stone? I just pulled a book with a faded yellow eye-stamp out of the lower stacks… and the pages are packed with Candlekeep history.',
      },
      {
        speaker: 'npc',
        text: 'Then the heretics truly did hide our own volumes in the old cellars. Unlike true devotees of Savras—who despise secrecy—the Benign Order of the Third Eye hoarded lore in silence after 1371 DR.',
      },
      {
        speaker: 'player',
        text: 'You know, hiding library books *inside* the library’s own forgotten Avowed passages is weirdly clever. Er—not that I approve! Should I actually read these as I find them?',
      },
      {
        speaker: 'npc',
        text: 'Of course you should read them, Shaedmokker! Press B to inspect any recovered tome—generations-old Avowed riddle-wards test Realmslore, our temple gods, and Alaundo’s prophecies. Three tomes lie hidden on each level.',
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
        text: 'Great Reader, transmitting update: I’ve recovered one of the volumes concealed by the Benign Order of the Third Eye—heretical Savran stamp on the flyleaf, full archival text intact.',
      },
      {
        speaker: 'npc',
        text: 'Excellent. True worshippers of Savras condemn such hoarding, yet the heretics clearly exploited our ancestors’ secret Avowed chambers to conceal three volumes on every tier.',
      },
      {
        speaker: 'npc',
        text: 'Review the books you collect (press B)—their passages preserve the very history and divine lore needed to unseal our older riddle-bypass doors when rubble blocks your path.',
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
        text: 'You are still alive, Shaedmokker? Refreshing. Our ward-stones indicate the masonry grows far more unstable below the first tier—expect crushed doorways and thicker brood nests.',
      },
      {
        speaker: 'player',
        text: 'Oh, wonderful. Collapsed hallways, bigger metal roach nests, and ancient Avowed pop-quizzes on pantheon trivia. At least *The Tenebris Devoratem* seems weirdly enthusiastic.',
      },
      {
        speaker: 'npc',
        text: 'Keep that dreadful alabaster book pointed at the constructs, mind your rations before resting, and bring back the remaining missing tomes.',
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
        text: 'You have reached the second underlevel, artificer. Expect collapsed passages, larger brood nests, and older Avowed riddle-wards guarding the forgotten chambers.',
      },
      {
        speaker: 'player',
        text: 'Structural integrity down here is definitely degrading, Great Reader. I’ll keep the aether sidearm warm and read every recovered tome as I go.',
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
        text: 'That’s all three hidden volumes on this floor accounted for, Great Reader! Not a single singed page—well, except the ones *The Tenebris Devoratem* accidentally glanced at.',
      },
      {
        speaker: 'npc',
        text: 'Impressive—for you. I have entered a commendation into the Avowed ledger. Keep up this standard of diligence and we may yet have a civil conversation about your library privileges.',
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
        text: 'All three missing volumes on this level have been secured and cataloged, Great Reader.',
      },
      {
        speaker: 'npc',
        text: 'Exemplary precision. I have logged a Renown bonus with the Avowed. Proceed downward when ready.',
      },
    ],
  },
};

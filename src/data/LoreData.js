/**
 * Narrative lore, Avowed Renown ranks, Benign Order of the Third Eye hidden tomes,
 * Savras divination riddles, and character portrait cutscene scripts.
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

export function getNextRenownThreshold(renown) {
  for (const r of AVOWED_RENOWN_RANKS) {
    if (renown < r.min) return r.min;
  }
  return null;
}

/**
 * Restricted volumes hidden throughout Candlekeep's lower levels centuries ago
 * by Avowed archivists secretly belonging to the Benign Order of the Third Eye
 * (worshippers of Savras preparing against Cyric, the god of lies).
 */
export const THIRD_EYE_TOMES = [
  {
    id: 'savras_lens',
    title: 'Treatise of the Unblinking Lens',
    color: 'book_yellow',
    renown: 15,
    note: 'Stamped inside the cover with a golden eye — an Order archivist’s notes on piercing Cyric’s illusions.',
  },
  {
    id: 'chronicle_1371',
    title: 'Annals of the Watching Year (1371 DR)',
    color: 'book_blue',
    renown: 15,
    note: 'Records the quiet arrival of crystal-robed scribes seeking to shelter prophetic lore inside Candlekeep.',
  },
  {
    id: 'cyric_web',
    title: 'Catalog of the Dark Sun’s Falsehoods',
    color: 'book_black',
    renown: 15,
    note: 'A guarded index of Cyricite deceptions sealed away so no liar could alter its pages.',
  },
  {
    id: 'crystal_brow',
    title: 'Rites of the Crystal Brow',
    color: 'book_purple',
    renown: 15,
    note: 'Describes the clear-gemstone vestments and forehead eye-tattoos worn by Savras’s secret strategists.',
  },
  {
    id: 'scepter_fragments',
    title: 'Echoes of the All-Seeing Scepter',
    color: 'book_red',
    renown: 15,
    note: 'Divination tables cross-referenced against restricted Inner Ward call numbers.',
  },
  {
    id: 'verdicts_of_fate',
    title: 'Verdicts of Inevitable Fate',
    color: 'book_green',
    renown: 15,
    note: 'Bound in emerald calfskin; marginalia in yellow ink warns of a reckoning yet to come.',
  },
  {
    id: 'false_shelf_ledger',
    title: 'Ledger of the False-Back Shelves',
    color: 'book_brown',
    renown: 15,
    note: 'An innocuous custodian’s inventory whose cipher reveals dozens of hidden Third Eye book caches.',
  },
  {
    id: 'soothsayers_almanac',
    title: 'The Soothsayer’s Marginalia',
    color: 'book_yellow',
    renown: 15,
    note: 'Filled with crisp geometric star charts annotated by an anonymous Savran judge.',
  },
  {
    id: 'unspoken_oaths',
    title: 'Oaths of the Benign Watchers',
    color: 'book_blue',
    renown: 15,
    note: 'Swears its reader to safeguard truth, lore, and strategy against the Prince of Lies.',
  },
  {
    id: 'mirror_of_truth',
    title: 'Reflections That Cannot Lie',
    color: 'book_purple',
    renown: 15,
    note: 'Instructions for grinding clear quartz lenses that expose shapechangers and forged scripts.',
  },
  {
    id: 'vault_cipher_iv',
    title: 'Fourth Cipher of the Inner Stacks',
    color: 'book_black',
    renown: 15,
    note: 'Re-indexed under a mundane agricultural title so the Great Readers would overlook it.',
  },
  {
    id: 'crimson_omen',
    title: 'Omens of the Shattered Sun',
    color: 'book_red',
    renown: 15,
    note: 'Prophetic verses describing schemes of Cyric thwarted by quiet archivists in high towers.',
  },
  {
    id: 'verdant_augury',
    title: 'Auguries of Root and Stone',
    color: 'book_green',
    renown: 15,
    note: 'Notes on reading fate in hairline cracks across Candlekeep’s oldest slate foundations.',
  },
  {
    id: 'archivist_confession',
    title: 'Confession of a Yellow-Robed Scribe',
    color: 'book_brown',
    renown: 15,
    note: '“We did not steal from Candlekeep; we hid her truest swords where lies could never dull them.”',
  },
  {
    id: 'third_eye_atlas',
    title: 'Atlas of Hidden Sightlines',
    color: 'book_yellow',
    renown: 15,
    note: 'Maps secret wall niches and forgotten storage chambers beneath the Emerald Door.',
  },
  {
    id: 'prism_commentary',
    title: 'Commentaries on the Prism of Savras',
    color: 'book_blue',
    renown: 15,
    note: 'Smells faintly of old wax and ozone; its clasp opens only to honest hands.',
  },
  {
    id: 'shadow_audit',
    title: 'Audit of Missing Folios (Vol. IX)',
    color: 'book_red',
    renown: 15,
    note: 'Great Reader Aivenmore has been hunting this exact catalog for twelve years.',
  },
  {
    id: 'quiet_strategist',
    title: 'Maxims of the Quiet Strategist',
    color: 'book_purple',
    renown: 15,
    note: 'Essays on patience, foresight, and why archivists outlast conquerors.',
  },
];

/**
 * Savras & Candlekeep divination riddles sealing locked Third Eye vault doors.
 */
export const SAVRAS_RIDDLES = [
  {
    id: 'riddle_savras',
    inscription: 'Inscribed upon the iron lock is an open eye inlaid with clear crystal:',
    prompt:
      '“Cloaked in yellow, marked upon the brow, we gather lore against the Prince of Lies. Speak the name of the All-Seeing Lord who guides our Order.”',
    choices: ['Savras', 'Cyric', 'Bane', 'Bhaal'],
    answerIndex: 0,
    successText: 'The crystal eye flashes golden — Savras’s ward recognizes the truth and unlatches!',
  },
  {
    id: 'riddle_cyric',
    inscription: 'A silver plaque beneath a Third Eye sigil gleams in the lantern light:',
    prompt:
      '“Since 1371 DR our archivists have hoarded truth and strategy for one coming war. Which god of falsehood and madness do we prepare to oppose?”',
    choices: ['Mystra', 'Cyric', 'Oghma', 'Deneir'],
    answerIndex: 1,
    successText: 'The iron bolts retract cleanly — “Know the liar, and his webs unravel.”',
  },
  {
    id: 'riddle_book',
    inscription: 'Fine Gnomish and Common script curves around the keyhole:',
    prompt:
      '“I have a spine without bones, leaves without roots, and voices that speak in silence long after their authors turn to dust. What am I?”',
    choices: ['A Skeleton Key', 'A Tome', 'A Candle', 'A Gargoyle'],
    answerIndex: 1,
    successText: 'A quiet chime echoes through the stone as the archive lock clicks open.',
  },
  {
    id: 'riddle_knowledge',
    inscription: 'An etching of a clear crystal lens glows above the door frame:',
    prompt:
      '“I weigh nothing in a vault, cannot be dulled by rust, and grow greater every time I am given away. What built the towers of Candlekeep?”',
    choices: ['Gold', 'Knowledge', 'Iron', 'Secrecy'],
    answerIndex: 1,
    successText: 'The Third Eye glyph warms with amber light and releases the bolt.',
  },
  {
    id: 'riddle_shadow',
    inscription: 'Charred parchment nailed beside the lock poses a quiet test:',
    prompt:
      '“I walk beside you in lantern light, vanish completely in pitch dark, and slip beneath locked iron doors without ever turning a key. What am I?”',
    choices: ['A Shadow', 'A Whisper', 'Smoke', 'A Memory'],
    answerIndex: 0,
    successText: 'The seal parts with a crisp metallic snap.',
  },
  {
    id: 'riddle_footsteps',
    inscription: 'A worn stone lintel bears an Avowed watchman’s riddle:',
    prompt:
      '“The more of me you take down Candlekeep’s silent corridors, the more of me you leave behind. What am I?”',
    choices: ['Torches', 'Pages', 'Footsteps', 'Hours'],
    answerIndex: 2,
    successText: 'The lock tumbler turns smoothly, granting passage into the sealed chamber.',
  },
  {
    id: 'riddle_candle',
    inscription: 'Wax drips from an alcove beneath the engraved sigil of an eye:',
    prompt:
      '“Tall I stand in my youth, short I grow in my age; I feed on my own body so scholars may read the page. What am I?”',
    choices: ['An Hourglass', 'A Candle', 'A Quill', 'A Chimney'],
    answerIndex: 1,
    successText: 'A faint whiff of beeswax drifts out as the warded door unseals.',
  },
  {
    id: 'riddle_mirror',
    inscription: 'A polished quartz disk is inset into the iron door:',
    prompt:
      '“I look straight at you yet have no eyes, speak no word yet reveal every disguise, and shatter if struck by a careless hand. What am I?”',
    choices: ['A Mirror', 'A Scroll', 'A Clock', 'A Bell'],
    answerIndex: 0,
    successText: 'The quartz disk shimmers clear and the heavy iron latch slides back.',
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
        text: 'Worse still, their burrowing exposed false-backed shelves and warded chambers dating back centuries. Volumes missing from our catalogs—marked with a yellow eye of Savras—are hidden down there.',
      },
      {
        speaker: 'player',
        text: 'Wait—the Benign Order of the Third Eye? Here, inside the Avowed? That’s… actually kind of brilliant, in a deeply alarming sort of way. I mean—I’ll fetch them! If I don’t get electrocuted first.',
      },
      {
        speaker: 'npc',
        text: 'Destroy the brood nests, cull the constructs, and recover every hidden Third Eye tome you find. Restore enough of Candlekeep’s property, and I may even reconsider your standing with the Avowed. Now go.',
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
        text: 'Constructs are my specialty, Great Reader! Stonky’s Skitterwidgets are clever little chassis, just terribly calibrated—and apparently self-replicating.',
      },
      {
        speaker: 'npc',
        text: 'Spare me the engineering admiration and dismantle them. Their brood nests are tearing through the lower stacks beneath the Inner Ward.',
      },
      {
        speaker: 'npc',
        text: 'While you are down there, keep an optical sensor open for hidden books bearing a yellow-and-crystal Third Eye emblem. Centuries ago, secret Savran archivists concealed restricted volumes throughout these vaults.',
      },
      {
        speaker: 'player',
        text: 'Smash brood nests, solve locked vault wards, and return the hidden books to the Avowed. Consider it logged and prioritized!',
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
        text: 'Uh—Great Reader? Can you hear me on this Sending stone? I just pulled a book with a yellow crystal-eye stamp right out of the stacks… and the flyleaf mentions preparing for a war with Cyric.',
      },
      {
        speaker: 'npc',
        text: 'As I suspected. The Benign Order of the Third Eye infiltrated our ranks after 1371 DR—archivists devoted to Savras, hoarding lore they feared would fall to liars.',
      },
      {
        speaker: 'player',
        text: 'Honestly, hiding books inside a library is almost poetic. Not that I endorse unauthorized shelving! Does this, uh… count toward my Avowed Renown?',
      },
      {
        speaker: 'npc',
        text: 'Hmph. Credit has been duly noted in my ledger. There are three hidden tomes concealed on each level—check furniture, locked riddle vaults, and the brood nests themselves. Do not miss a single volume.',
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
        text: 'Great Reader, transmitting update: I’ve recovered one of those hidden Third Eye volumes. Yellow ink, Savras sigil, catalog numbers scrubbed clean.',
      },
      {
        speaker: 'npc',
        text: 'Excellent. The Benign Order of the Third Eye operated quietly among the Avowed for generations, hiding lore to counter Cyric’s schemes.',
      },
      {
        speaker: 'npc',
        text: 'Each lower level appears to conceal three such volumes—tucked inside furniture, sealed behind Savran riddle doors, or buried in Skitterwidget brood nests. Recover them all for full Avowed Renown.',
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
        text: 'You are still alive, Shaedmokker? Refreshing. Our ward-stones indicate the masonry grows far more unstable below the first tier.',
      },
      {
        speaker: 'player',
        text: 'Oh, wonderful. Cracked floors, bigger metal roach nests, and centuries-old divination traps. Honestly, my parents’ curio shop never prepared me for this… though *The Tenebris Devoratem* seems weirdly enthusiastic.',
      },
      {
        speaker: 'npc',
        text: 'Keep that dreadful alabaster book pointed at the constructs, mind your rations before resting, and bring back the remaining Third Eye tomes.',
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
        text: 'You have reached the second underlevel, artificer. Expect thicker brood nests and tighter Savran riddle seals guarding the older archives.',
      },
      {
        speaker: 'player',
        text: 'Structural integrity down here is definitely degrading, Great Reader. I’ll keep the aether sidearm warm and log every Third Eye tome I extract.',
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
        text: 'That’s all three hidden Third Eye volumes on this floor accounted for, Great Reader! Not a single singed page—well, except the ones *The Tenebris Devoratem* accidentally glanced at.',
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
        text: 'All three Third Eye volumes on this level have been secured and cataloged, Great Reader.',
      },
      {
        speaker: 'npc',
        text: 'Exemplary precision. I have logged a Renown bonus with the Avowed. Proceed downward when ready.',
      },
    ],
  },
};

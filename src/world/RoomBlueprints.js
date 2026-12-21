/**
 * Curated Candlekeep Lower Levels room & hallway blueprints across depths.
 * Each depth tier defines its stairwell/landing names, corridor names, and a
 * deep pool of distinct, lore-grounded chambers. Cross-floor deduplication in
 * DungeonGenerator ensures rooms do not repeat floor-to-floor, except for a
 * few natural utility staples marked `allowRepeatAcrossFloors: true` which may
 * occasionally reappear at reduced weight.
 */

export const FLOOR_BLUEPRINTS = {
  1: {
    entry: {
      name: 'Inner Ward Stairwell',
      note: 'Flagstone landing beneath the Emerald Door',
      furnitureTags: ['crate', 'barrel'],
    },
    exit: {
      name: 'Restricted Vault Stairwell',
      note: 'Heavy stone steps descending to the locked vaults',
      furnitureTags: ['crate', 'barrel'],
    },
    halls: [
      { name: 'Lower Stacks Gallery', note: 'Main vaulted passage beneath the Inner Ward' },
      { name: 'North Cloister Corridor', note: 'Quiet stone hall lined with archive doors' },
      { name: 'South Service Passage', note: 'Connecting hall to storage and living quarters' },
    ],
    rooms: [
      { name: 'Avowed Sleeping Quarters', note: 'Narrow cots and oak footlockers for junior scribes', size: 'medium', furnitureTags: ['bed', 'chest', 'rug'], allowRepeatAcrossFloors: true },
      { name: 'Dry Goods Storage', note: 'Sacks of grain, salted rations, and sealed barrels', size: 'medium', furnitureTags: ['barrel', 'crate', 'sack'], allowRepeatAcrossFloors: true },
      { name: 'Parchment Storage', note: 'Climate-kept racks of rolled vellum and calfskin', size: 'medium', furnitureTags: ['scroll_rack', 'table'], allowRepeatAcrossFloors: true },
      { name: 'Novice Reading Hall', note: 'Quiet dark-oak pews beneath warm brass sconces', size: 'large', furnitureTags: ['pew', 'bookshelf'] },
      { name: 'Scribe’s Scriptorium', note: 'Slanted copying desks and ink-stained chairs', size: 'large', furnitureTags: ['desk', 'chair', 'bookshelf'] },
      { name: 'Bookbinding Workshop', note: 'Presses, waxed twine, and leather trimmings', size: 'large', furnitureTags: ['workbench', 'table', 'chair'] },
      { name: 'Ink & Quill Vault', note: 'Shelves of iron-gall ink flasks and goose quills', size: 'small', furnitureTags: ['desk', 'bookshelf', 'crate'] },
      { name: 'Candle & Tallow Cellar', note: 'Stacks of beeswax tapers for the library lanterns', size: 'small', furnitureTags: ['crate', 'barrel'] },
      { name: 'Linen & Robe Closet', note: 'Folded Avowed vestments and custodial aprons', size: 'small', furnitureTags: ['wardrobe', 'chest'] },
      { name: 'Cataloging Room', note: 'Ledger desks and stacked acquisition crates', size: 'medium', furnitureTags: ['desk', 'bookshelf', 'crate'] },
      { name: 'Avowed Washroom', note: 'Stone wash basins and wooden rinsing tubs', size: 'small', furnitureTags: ['basin', 'barrel'] },
      { name: 'Cloister Refectory', note: 'Long oak dining tables where junior scribes break fast', size: 'large', furnitureTags: ['table', 'chair'] },
      { name: 'Quiet Study Chapel', note: 'Rows of dark pews dedicated to Oghma and Deneir', size: 'medium', furnitureTags: ['pew', 'bookshelf'] },
      { name: 'Vellum Curing Room', note: 'Chalk-dusted racks and drying tables for fresh hides', size: 'medium', furnitureTags: ['scroll_rack', 'workbench'] },
      { name: 'Heraldry & Genealogy Annex', note: 'Tall cabinets of noble lineages and coastal charters', size: 'medium', furnitureTags: ['bookshelf', 'desk'] },
      { name: 'Steward’s Counting House', note: 'Locked chests and accounting desks for tithe records', size: 'small', furnitureTags: ['desk', 'chair', 'chest'] },
      { name: 'Novice Dormitory', note: 'Lined cots with patchwork blankets for newly inducted Avowed', size: 'large', furnitureTags: ['bed', 'chest', 'rug'] },
    ],
  },
  2: {
    entry: {
      name: 'Vault Access Landing',
      note: 'Reinforced threshold into the Restricted Vaults',
      furnitureTags: ['crate', 'chest'],
    },
    exit: {
      name: 'Custodial Service Stairwell',
      note: 'Narrow steps leading down toward the custodial tunnels',
      furnitureTags: ['crate', 'barrel'],
    },
    halls: [
      { name: 'Ironbound Vault Gallery', note: 'Dusty main corridor of the restricted stacks' },
      { name: 'North Reliquary Hall', note: 'Vaulted wing for sealed folios and maps' },
      { name: 'South Archive Corridor', note: 'Echoing corridor lined with iron doors' },
    ],
    rooms: [
      { name: 'Restricted Folio Vault', note: 'Locked shelves housing rare and volatile tomes', size: 'large', furnitureTags: ['bookshelf', 'desk', 'chest'] },
      { name: 'Map & Chart Archive', note: 'Wide oak tables covered in rolled Sword Coast charts', size: 'medium', furnitureTags: ['scroll_rack', 'table'] },
      { name: 'Conservator’s Workroom', note: 'Delicate brushes, adhesives, and magnifying lenses', size: 'medium', furnitureTags: ['workbench', 'table', 'chair'] },
      { name: 'Sealed Scroll Chamber', note: 'Stone cubbies packed with wax-stamped cylinders', size: 'small', furnitureTags: ['scroll_rack', 'chest'] },
      { name: 'Avowed Watch Post', note: 'Warden desk and logbook monitoring vault entry', size: 'small', furnitureTags: ['desk', 'chair'] },
      { name: 'Old Lantern Room', note: 'Rows of brass oil lamps and replacement wicks', size: 'small', furnitureTags: ['crate', 'barrel'] },
      { name: 'Treatise Annex', note: 'Towering stacks of forgotten scholarly volumes', size: 'large', furnitureTags: ['bookshelf', 'desk'] },
      { name: 'Archivist’s Parlour', note: 'Plush reading chair, red carpet, and private shelves', size: 'medium', furnitureTags: ['desk', 'bookshelf', 'chair'] },
      { name: 'Wax Seal & Stamp Vault', note: 'Cupboards of colored sealing wax and bronze signets', size: 'small', furnitureTags: ['wardrobe', 'chest'] },
      { name: 'Planar Lore Stack', note: 'Bound accounts of outer realms and astral crossings', size: 'large', furnitureTags: ['bookshelf', 'scroll_rack'] },
      { name: 'Translation Alcove', note: 'Lexicons and twin desks for deciphering dead tongues', size: 'medium', furnitureTags: ['desk', 'chair', 'bookshelf'] },
      { name: 'Great Reader’s Lecture Room', note: 'Tiered wooden pews facing a master reading stand', size: 'large', furnitureTags: ['pew', 'bookshelf'] },
      { name: 'Astronomical Chart Room', note: 'Star tables and rolled celestial ephemerides', size: 'medium', furnitureTags: ['scroll_rack', 'table'] },
      { name: 'Overnight Warden Bunkroom', note: 'Off-duty cots for the vault’s night-watch scribes', size: 'medium', furnitureTags: ['bed', 'chest'] },
      { name: 'Rare Bestiary Stack', note: 'Illustrated leather folios on constructs and monsters', size: 'medium', furnitureTags: ['bookshelf', 'desk'] },
      { name: 'Vestment & Cloakroom', note: 'Tall dark wardrobes holding ceremonial Reader robes', size: 'small', furnitureTags: ['wardrobe', 'chest'] },
    ],
  },
  3: {
    entry: {
      name: 'Service Stairwell Landing',
      note: 'Cold masonry steps descending into the custodial works',
      furnitureTags: ['crate', 'barrel'],
    },
    exit: {
      name: 'Breached Grate Chamber',
      note: 'Bent iron floor bars gaping down into the foundations',
      furnitureTags: ['rubble', 'crate'],
    },
    halls: [
      { name: 'Custodial Trunkway', note: 'Utility passage connecting workrooms and stores' },
      { name: 'North Drainage Gallery', note: 'Damp flagstone hall smelling of oil and rust' },
      { name: 'South Maintenance Hall', note: 'Scuffed tunnel bearing metallic skitter-marks' },
    ],
    rooms: [
      { name: 'Custodial Sleeping Quarters', note: 'Spare cots and hooks hung with gray work smocks', size: 'medium', furnitureTags: ['bed', 'wardrobe', 'chest'] },
      { name: 'Broom & Supply Depot', note: 'Mops, lye buckets, and stacked custodial crates', size: 'small', furnitureTags: ['crate', 'barrel'] },
      { name: 'Lamp Oil Cistern', note: 'Copper drums and stone basins for hall sconces', size: 'small', furnitureTags: ['basin', 'barrel'] },
      { name: 'Repair Bench Alcove', note: 'Hammers, hinges, and iron door-fitting spares', size: 'medium', furnitureTags: ['workbench', 'table', 'crate'] },
      { name: 'Scrap & Timber Store', note: 'Salvaged planks, mortar sacks, and iron brackets', size: 'large', furnitureTags: ['crate', 'barrel', 'sack'] },
      { name: 'Ash & Coal Bin', note: 'Soot-blackened stone bunker feeding upper hearths', size: 'small', furnitureTags: ['barrel', 'crate'] },
      { name: 'Cistern Pump Room', note: 'Damp stone chamber echoing with dripping pipes', size: 'large', furnitureTags: ['basin', 'barrel'] },
      { name: 'Tool & Key Closet', note: 'Tall utility cupboards and scattered iron hardware', size: 'small', furnitureTags: ['wardrobe', 'chest'] },
      { name: 'Custodial Laundry', note: 'Soaking tubs and stone washbasins for Avowed robes', size: 'medium', furnitureTags: ['basin', 'barrel'] },
      { name: 'Stonemason’s Workbay', note: 'Chisels, mortar tubs, and dressed slate blocks', size: 'large', furnitureTags: ['workbench', 'table', 'crate'] },
      { name: 'Cellarer’s Pantry', note: 'Salted pork casks, grain sacks, and dried apples', size: 'medium', furnitureTags: ['barrel', 'sack', 'crate'] },
      { name: 'Pipe & Valve Store', note: 'Spare brass couplings and packed lead fittings', size: 'small', furnitureTags: ['crate', 'barrel'] },
      { name: 'Custodian Break Room', note: 'Worn wooden table and mismatched chairs by the flue', size: 'medium', furnitureTags: ['table', 'chair'] },
      { name: 'Smock & Boot Locker', note: 'Heavy oak wardrobes smelling of polish and tallow', size: 'small', furnitureTags: ['wardrobe', 'chest'] },
      { name: 'Old Assembly Hall', note: 'Dusty pews where custodial shifts once gathered', size: 'large', furnitureTags: ['pew', 'crate'] },
    ],
  },
  4: {
    entry: {
      name: 'Collapsed Grate Landing',
      note: 'Shattered stone beneath the custodial tunnel breach',
      furnitureTags: ['rubble', 'crate'],
    },
    exit: {
      name: 'Deep Sump Grate',
      note: 'Torn metal grating dropping into the deepest nest',
      furnitureTags: ['rubble'],
    },
    halls: [
      { name: 'Foundation Conduit', note: 'Scorched stone passage beneath the Barn Door' },
      { name: 'North Booster Gallery', note: 'Soot-streaked corridor warped by heat' },
      { name: 'South Structural Hall', note: 'Cracked bedrock hall echoing with metallic squeals' },
    ],
    rooms: [
      { name: 'Rocket Exhaust Sump', note: 'Charred stone slabs blackened from the test firing', size: 'large', furnitureTags: ['rubble', 'barrel'] },
      { name: 'Assembly Tool Crib', note: 'Abandoned wrenches, gears, and riveted plate', size: 'medium', furnitureTags: ['workbench', 'crate'] },
      { name: 'Metalworking Bay', note: 'Splintered benches and scorched iron scraps', size: 'large', furnitureTags: ['workbench', 'table', 'crate'] },
      { name: 'Soot-Stained Storeroom', note: 'Cracked crates dusted with ash and grease', size: 'medium', furnitureTags: ['crate', 'barrel'] },
      { name: 'Reinforced Foundation Vault', note: 'Heavy load-bearing masonry supporting the tower', size: 'medium', furnitureTags: ['crate', 'rubble'] },
      { name: 'Machinist’s Alcove', note: 'Drafting desk littered with copper shavings', size: 'small', furnitureTags: ['desk', 'chair'] },
      { name: 'Cooling Cistern', note: 'Stagnant dark water coated in oily sheen', size: 'medium', furnitureTags: ['basin', 'barrel'] },
      { name: 'Scrap Sorting Pen', note: 'Heaps of bent iron stripped by skitterwidgets', size: 'small', furnitureTags: ['rubble', 'crate'] },
      { name: 'Gnomish Drafting Study', note: 'Skewed shelves of scorched mechanical diagrams', size: 'medium', furnitureTags: ['scroll_rack', 'desk'] },
      { name: 'Riveting & Plate Bay', note: 'Broken worktables strewn with brass fasteners', size: 'large', furnitureTags: ['workbench', 'crate'] },
      { name: 'Construct Calibration Room', note: 'Arc-scarred flagstones and toppled parts bins', size: 'medium', furnitureTags: ['workbench', 'rubble'] },
      { name: 'Night-Shift Bunk Alcove', note: 'Dusty cots abandoned after the Barn Door quake', size: 'medium', furnitureTags: ['bed', 'chest'] },
      { name: 'Fuel Cask Reserve', note: 'Banded barrels of volatile alchemical spirits', size: 'small', furnitureTags: ['barrel', 'crate'] },
      { name: 'Slag & Clinker Pit', note: 'Cooled cinder piles and shattered slate blocks', size: 'small', furnitureTags: ['rubble'] },
    ],
  },
  5: {
    entry: {
      name: 'Sub-Foundation Entry',
      note: 'Jagged breach into Candlekeep’s deepest bedrock',
      furnitureTags: ['rubble'],
    },
    exit: {
      name: 'Lower Nesting Grate',
      note: 'Chewed iron grate descending even further below',
      furnitureTags: ['rubble'],
    },
    halls: [
      { name: 'Chittering Gallery', note: 'Cracked subterranean hall alive with metal clicks' },
      { name: 'North Burrow Passage', note: 'Broken stonework scarred by construct claws' },
      { name: 'South Ruined Conduit', note: 'Dark stone gallery littered with shed brass plates' },
    ],
    rooms: [
      { name: 'Kiddywidget Nursery', note: 'Warm stone alcove filled with metallic squealing', size: 'medium', furnitureTags: ['rubble', 'crate'] },
      { name: 'Collapsed Archive', note: 'Ruined shelving buried beneath fallen masonry', size: 'large', furnitureTags: ['bookshelf', 'rubble'] },
      { name: 'Scrap Hoard Chamber', note: 'Piles of stolen lanterns, hinges, and brass trim', size: 'medium', furnitureTags: ['rubble', 'crate', 'barrel'] },
      { name: 'Abandoned Cistern', note: 'Cracked subterranean reservoir now dry and grimy', size: 'large', furnitureTags: ['basin', 'rubble'] },
      { name: 'Overrun Storage Vault', note: 'Splintered crates from decades-old library stores', size: 'medium', furnitureTags: ['crate', 'barrel'] },
      { name: 'Cracked Foundation Hall', note: 'Deep bedrock chamber humming with static', size: 'large', furnitureTags: ['rubble'] },
      { name: 'Shed-Shell Alcove', note: 'Small pocket lined with discarded metal carapaces', size: 'small', furnitureTags: ['rubble'] },
      { name: 'Sunken Reading Crypt', note: 'Water-stained pews half-buried in fallen slate', size: 'large', furnitureTags: ['pew', 'rubble'] },
      { name: 'Gnawed Provisions Vault', note: 'Torn grain sacks and splintered hardwood casks', size: 'medium', furnitureTags: ['barrel', 'sack', 'crate'] },
      { name: 'Broken Scriptorium', note: 'Cracked slate floor strewn with splintered desks', size: 'medium', furnitureTags: ['workbench', 'rubble'] },
      { name: 'Bedrock Drainage Sump', note: 'Deep stone trough ringed with crumbling rubble', size: 'medium', furnitureTags: ['basin', 'rubble'] },
      { name: 'Static Nesting Hollow', note: 'Crackling den where adult skitterwidgets brood', size: 'small', furnitureTags: ['rubble', 'crate'] },
      { name: 'Forgotten Relic Cellar', note: 'Sealed chests forgotten beneath the earliest tower', size: 'small', furnitureTags: ['chest', 'crate', 'rubble'] },
      { name: 'Old Keeper’s Undercroft', note: 'Ancient dark bookcases surviving in the deep gloom', size: 'large', furnitureTags: ['bookshelf', 'rubble'] },
    ],
  },
};

const DEEP_HALL_VARIANTS = [
  [
    { name: 'Deep Warren Gallery', note: 'Subterranean passage vibrating with metallic skittering' },
    { name: 'North Bedrock Tunnel', note: 'Fractured slate hall scarred by lightning arcs' },
    { name: 'South Nesting Passage', note: 'Low vaulted tunnel littered with chewed brass' },
  ],
  [
    { name: 'Undercroft Spine', note: 'Ancient foundation gallery beneath Candlekeep’s roots' },
    { name: 'North Seam Corridor', note: 'Cracked masonry corridor leaking cold drafts' },
    { name: 'South Static Trench', note: 'Dark stone walkway smelling of ozone and rust' },
  ],
];

/**
 * Returns the floor blueprint set for the given depth. For depths beyond 5,
 * rotates hallway names and builds an expanded candidate room pool spanning
 * deep & foundation tiers so floors remain varied.
 */
export function getFloorBlueprintSet(depth) {
  const clamped = Math.min(Math.max(1, depth), 5);
  const base = FLOOR_BLUEPRINTS[clamped] || FLOOR_BLUEPRINTS[5];

  if (depth <= 5) {
    // Also provide adjacent-tier spillover rooms so cross-floor dedupe never runs dry
    const spillover = [];
    if (FLOOR_BLUEPRINTS[clamped - 1]) spillover.push(...FLOOR_BLUEPRINTS[clamped - 1].rooms);
    if (FLOOR_BLUEPRINTS[clamped + 1]) spillover.push(...FLOOR_BLUEPRINTS[clamped + 1].rooms);
    return {
      ...base,
      spilloverRooms: spillover,
    };
  }

  const hallSet = DEEP_HALL_VARIANTS[(depth - 6) % DEEP_HALL_VARIANTS.length];
  return {
    entry: {
      name: `Sub-Level ${depth} Breach`,
      note: 'Ragged floor opening descending from the upper warren',
      furnitureTags: ['rubble'],
    },
    exit: {
      name: `Level ${depth} Sump Grate`,
      note: 'Wrenched iron bars leading even deeper underground',
      furnitureTags: ['rubble'],
    },
    halls: hallSet,
    rooms: [...FLOOR_BLUEPRINTS[5].rooms, ...FLOOR_BLUEPRINTS[4].rooms],
    spilloverRooms: [...FLOOR_BLUEPRINTS[3].rooms],
  };
}

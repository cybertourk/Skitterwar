/**
 * Curated Candlekeep Lower Levels room & hallway blueprints per depth.
 * Each blueprint defines the room's architectural purpose, display name,
 * brief atmospheric note, preferred size class, and `furnitureTags`
 * ready for automatic furniture placement once furniture sprites are added.
 */

export const FLOOR_BLUEPRINTS = {
  1: {
    entry: {
      name: 'Inner Ward Stairwell',
      note: 'Flagstone landing beneath the Emerald Door',
      furnitureTags: ['lantern_stand', 'signpost'],
    },
    exit: {
      name: 'Restricted Vault Stairwell',
      note: 'Heavy stone steps descending to the locked vaults',
      furnitureTags: ['crate', 'lantern_stand'],
    },
    halls: [
      { name: 'Lower Stacks Gallery', note: 'Main vaulted passage beneath the Inner Ward' },
      { name: 'North Cloister Corridor', note: 'Quiet stone hall lined with archive doors' },
      { name: 'South Service Passage', note: 'Connecting hall to storage and living quarters' },
    ],
    rooms: [
      { name: 'Avowed Sleeping Quarters', note: 'Narrow cots and oak footlockers for junior scribes', size: 'medium', furnitureTags: ['bed', 'chest', 'rug'] },
      { name: 'Dry Goods Storage', note: 'Sacks of grain, salted rations, and sealed barrels', size: 'medium', furnitureTags: ['barrel', 'crate', 'sack'] },
      { name: 'Parchment Storage', note: 'Climate-kept racks of rolled vellum and calfskin', size: 'medium', furnitureTags: ['bookshelf', 'scroll_rack', 'table'] },
      { name: 'Ink & Quill Vault', note: 'Shelves of iron-gall ink flasks and goose quills', size: 'small', furnitureTags: ['shelf', 'crate', 'desk'] },
      { name: 'Bookbinding Workshop', note: 'Presses, waxed twine, and leather trimmings', size: 'large', furnitureTags: ['workbench', 'table', 'bookshelf'] },
      { name: 'Scribe’s Scriptorium', note: 'Slanted copying desks beneath brass candle sconces', size: 'large', furnitureTags: ['desk', 'chair', 'bookshelf'] },
      { name: 'Candle & Tallow Cellar', note: 'Stacks of beeswax tapers for the library lanterns', size: 'small', furnitureTags: ['crate', 'barrel'] },
      { name: 'Linen & Robe Closet', note: 'Folded Avowed vestments and custodial aprons', size: 'small', furnitureTags: ['wardrobe', 'chest'] },
      { name: 'Cataloging Room', note: 'Ledger tables and stacked acquisition crates', size: 'medium', furnitureTags: ['desk', 'bookshelf', 'crate'] },
      { name: 'Avowed Washroom', note: 'Stone basins and copper water ewers', size: 'small', furnitureTags: ['basin', 'barrel'] },
    ],
  },
  2: {
    entry: {
      name: 'Vault Access Landing',
      note: 'Reinforced threshold into the Restricted Vaults',
      furnitureTags: ['lantern_stand', 'chest'],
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
      { name: 'Restricted Folio Vault', note: 'Locked cages housing rare and volatile tomes', size: 'large', furnitureTags: ['bookshelf', 'desk', 'chest'] },
      { name: 'Map & Chart Archive', note: 'Wide oak tables covered in rolled coastal charts', size: 'medium', furnitureTags: ['table', 'scroll_rack'] },
      { name: 'Parchment Storage', note: 'Aged vellum bundles dusted with preservative chalk', size: 'medium', furnitureTags: ['scroll_rack', 'crate', 'shelf'] },
      { name: 'Dry Goods Storage', note: 'Emergency provisions stocked for long lock-ins', size: 'medium', furnitureTags: ['barrel', 'crate', 'sack'] },
      { name: 'Conservator’s Workroom', note: 'Delicate brushes, adhesives, and magnifying lenses', size: 'medium', furnitureTags: ['workbench', 'desk', 'shelf'] },
      { name: 'Sealed Scroll Chamber', note: 'Stone cubbies packed with wax-stamped cylinders', size: 'small', furnitureTags: ['scroll_rack', 'chest'] },
      { name: 'Avowed Watch Post', note: 'Guard desk and logbook monitoring vault entry', size: 'small', furnitureTags: ['desk', 'chair', 'weapon_rack'] },
      { name: 'Old Lantern Room', note: 'Rows of brass oil lamps and replacement wicks', size: 'small', furnitureTags: ['shelf', 'barrel'] },
      { name: 'Avowed Sleeping Quarters', note: 'Off-duty bunks for the overnight vault wardens', size: 'medium', furnitureTags: ['bed', 'chest'] },
      { name: 'Treatise Annex', note: 'Towering stacks of forgotten scholarly volumes', size: 'large', furnitureTags: ['bookshelf', 'table'] },
    ],
  },
  3: {
    entry: {
      name: 'Service Stairwell Landing',
      note: 'Cold masonry steps descending into the custodial works',
      furnitureTags: ['crate', 'lantern_stand'],
    },
    exit: {
      name: 'Breached Grate Chamber',
      note: 'Bent iron floor bars gaping down into the foundations',
      furnitureTags: ['debris', 'crate'],
    },
    halls: [
      { name: 'Custodial Trunkway', note: 'Utility passage connecting workrooms and stores' },
      { name: 'North Drainage Gallery', note: 'Damp flagstone hall smelling of oil and rust' },
      { name: 'South Maintenance Hall', note: 'Scuffed tunnel bearing metallic skitter-marks' },
    ],
    rooms: [
      { name: 'Custodial Sleeping Quarters', note: 'Spare cots and hooks hung with gray work smocks', size: 'medium', furnitureTags: ['bed', 'wardrobe', 'chest'] },
      { name: 'Broom & Supply Depot', note: 'Mops, lye buckets, and stacked custodial crates', size: 'small', furnitureTags: ['crate', 'barrel', 'shelf'] },
      { name: 'Dry Goods Storage', note: 'Gnawed supply sacks and overturned provision casks', size: 'medium', furnitureTags: ['barrel', 'crate', 'sack'] },
      { name: 'Lamp Oil Cistern', note: 'Copper drums and funnels for refilling hall sconces', size: 'small', furnitureTags: ['barrel', 'crate'] },
      { name: 'Repair Bench Alcove', note: 'Hammers, hinges, and iron door-fitting spares', size: 'medium', furnitureTags: ['workbench', 'crate'] },
      { name: 'Scrap & Timber Store', note: 'Salvaged planks, mortar sacks, and iron brackets', size: 'large', furnitureTags: ['crate', 'barrel', 'debris'] },
      { name: 'Ash & Coal Bin', note: 'Soot-blackened stone bunker feeding upper hearths', size: 'small', furnitureTags: ['debris', 'barrel'] },
      { name: 'Cistern Pump Room', note: 'Damp stone chamber echoing with dripping pipes', size: 'large', furnitureTags: ['barrel', 'workbench'] },
      { name: 'Tool & Key Closet', note: 'Empty pegboards and scattered iron hardware', size: 'small', furnitureTags: ['shelf', 'chest'] },
    ],
  },
  4: {
    entry: {
      name: 'Collapsed Grate Landing',
      note: 'Shattered stone beneath the custodial tunnel breach',
      furnitureTags: ['debris', 'crate'],
    },
    exit: {
      name: 'Deep Sump Grate',
      note: 'Torn metal grating dropping into the deepest nest',
      furnitureTags: ['debris'],
    },
    halls: [
      { name: 'Foundation Conduit', note: 'Scorched stone passage beneath the Barn Door' },
      { name: 'North Booster Gallery', note: 'Soot-streaked corridor warped by heat' },
      { name: 'South Structural Hall', note: 'Cracked bedrock hall echoing with metallic squeals' },
    ],
    rooms: [
      { name: 'Rocket Exhaust Sump', note: 'Charred stone slabs blackened from the test firing', size: 'large', furnitureTags: ['debris', 'barrel'] },
      { name: 'Assembly Tool Crib', note: 'Abandoned wrenches, gears, and riveted plate', size: 'medium', furnitureTags: ['workbench', 'crate'] },
      { name: 'Metalworking Bay', note: 'Cold anvil blocks and scorched iron scraps', size: 'large', furnitureTags: ['workbench', 'anvil', 'crate'] },
      { name: 'Soot-Stained Storeroom', note: 'Cracked crates dusted with ash and grease', size: 'medium', furnitureTags: ['crate', 'barrel'] },
      { name: 'Reinforced Foundation Vault', note: 'Heavy load-bearing masonry supporting the tower', size: 'medium', furnitureTags: ['crate', 'debris'] },
      { name: 'Machinist’s Alcove', note: 'Drafting table littered with copper shavings', size: 'small', furnitureTags: ['desk', 'workbench'] },
      { name: 'Cooling Cistern', note: 'Stagnant dark water coated in oily sheen', size: 'medium', furnitureTags: ['barrel', 'debris'] },
      { name: 'Scrap Sorting Pen', note: 'Heaps of bent iron stripped by skitterwidgets', size: 'small', furnitureTags: ['debris', 'crate'] },
    ],
  },
  5: {
    entry: {
      name: 'Sub-Foundation Entry',
      note: 'Jagged breach into Candlekeep’s deepest bedrock',
      furnitureTags: ['debris'],
    },
    exit: {
      name: 'Lower Nesting Grate',
      note: 'Chewed iron grate descending even further below',
      furnitureTags: ['debris'],
    },
    halls: [
      { name: 'Chittering Gallery', note: 'Cracked subterranean hall alive with metal clicks' },
      { name: 'North Burrow Passage', note: 'Broken stonework scarred by construct claws' },
      { name: 'South Ruined Conduit', note: 'Dark stone gallery littered with shed brass plates' },
    ],
    rooms: [
      { name: 'Kiddywidget Nursery', note: 'Warm stone alcove filled with metallic squealing', size: 'medium', furnitureTags: ['debris', 'crate'] },
      { name: 'Collapsed Archive', note: 'Ruined shelving buried beneath fallen masonry', size: 'large', furnitureTags: ['bookshelf', 'debris'] },
      { name: 'Scrap Hoard Chamber', note: 'Piles of stolen lanterns, hinges, and brass trim', size: 'medium', furnitureTags: ['debris', 'crate', 'barrel'] },
      { name: 'Abandoned Cistern', note: 'Cracked subterranean reservoir now dry and grimy', size: 'large', furnitureTags: ['debris', 'barrel'] },
      { name: 'Overrun Storage Vault', note: 'Splintered crates from decades-old library stores', size: 'medium', furnitureTags: ['crate', 'barrel'] },
      { name: 'Cracked Foundation Hall', note: 'Deep bedrock chamber humming with static', size: 'large', furnitureTags: ['debris'] },
      { name: 'Shed-Shell Alcove', note: 'Small pocket lined with discarded metal carapaces', size: 'small', furnitureTags: ['debris'] },
    ],
  },
};

export function getFloorBlueprintSet(depth) {
  return FLOOR_BLUEPRINTS[Math.min(Math.max(1, depth), 5)] || FLOOR_BLUEPRINTS[5];
}

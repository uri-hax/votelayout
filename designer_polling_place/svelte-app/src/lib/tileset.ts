export enum TileType {
  WALL = 'wall',
  FLOOR = 'floor',
  EQUIPMENT = 'equipment',
  MARKER = 'marker',
  EMPTY = 'empty'
}

// add a single source of truth for tile labels
export const TileLabels = {
  EXTERIOR_WALL: 'Exterior Wall',
  DIAGONAL_WALL: 'Diagonal Wall',
  INTERIOR_WALL: 'Interior Wall',
  CLOSED_DOOR: 'Closed Door',
  WINDOW: 'Window',
  ELECTRIC_OUTLET: 'Electric Outlet',
  VOTING_BOOTH: 'Voting Booth',
  VOTER_POSITION: 'Voter Position',
  ACCESSIBLE_VOTING_BOOTH: 'Accessible Voting Booth',
  BALLOT_SCANNER: 'Ballot Scanner',
  ELECTION_WORKER: 'Election Worker',
  SUPERVISOR: 'Supervisor',
  CLERK: 'Clerk',
  MODERATOR: 'Moderator',
  TABLE: 'Table',
  ENTRANCE: 'Entrance',
  EXIT: 'Exit',
  FLOOR: 'Floor',
  SINGLE: 'Single',
  DOUBLE: 'Double',
  POLL_PRINT_LOCKER: 'Poll Print Locker'
} as const;

export type TileLabel = typeof TileLabels[keyof typeof TileLabels];

export interface TileInfo {
  x: number; // column 
  y: number; // row 
  type: TileType;
  label?: TileLabel;
}

export interface TilesetDefinition {
  imageUrl: string;
  tileWidth: number;
  tileHeight: number;
  columns: number;
  rows: number;
  tiles: TileInfo[];
}

export const defaultTileset: TilesetDefinition = {
  imageUrl: '/assets/final_v5_b_and_w.png',
  tileWidth: 32,
  tileHeight: 32,
  columns: 6,
  rows: 21,
  tiles: [
    { x: 0, y: 0, type: TileType.WALL, label: TileLabels.EXTERIOR_WALL },

    { x: 0, y: 1, type: TileType.WALL, label: TileLabels.DIAGONAL_WALL },
    { x: 0, y: 2, type: TileType.WALL, label: TileLabels.DIAGONAL_WALL },
    { x: 0, y: 3, type: TileType.WALL, label: TileLabels.DIAGONAL_WALL },
    { x: 0, y: 4, type: TileType.WALL, label: TileLabels.DIAGONAL_WALL },

    { x: 0, y: 5, type: TileType.WALL, label: TileLabels.INTERIOR_WALL },
    { x: 0, y: 6, type: TileType.WALL, label: TileLabels.INTERIOR_WALL },

    { x: 0, y: 7, type: TileType.WALL, label: TileLabels.CLOSED_DOOR },
    { x: 0, y: 8, type: TileType.WALL, label: TileLabels.CLOSED_DOOR },

    { x: 0, y: 9, type: TileType.WALL, label: TileLabels.WINDOW },
    { x: 0, y: 10, type: TileType.WALL, label: TileLabels.WINDOW },

    { x: 0, y: 11, type: TileType.EQUIPMENT, label: TileLabels.ELECTRIC_OUTLET },
    { x: 0, y: 12, type: TileType.EQUIPMENT, label: TileLabels.VOTING_BOOTH },

    { x: 0, y: 13, type: TileType.MARKER, label: TileLabels.VOTER_POSITION },
    { x: 0, y: 14, type: TileType.MARKER, label: TileLabels.ACCESSIBLE_VOTING_BOOTH },

    { x: 0, y: 15, type: TileType.EQUIPMENT, label: TileLabels.BALLOT_SCANNER },

    { x: 0, y: 16, type: TileType.MARKER, label: TileLabels.ELECTION_WORKER },
    { x: 0, y: 17, type: TileType.MARKER, label: TileLabels.SUPERVISOR },
    { x: 0, y: 18, type: TileType.MARKER, label: TileLabels.CLERK },
    { x: 0, y: 19, type: TileType.MARKER, label: TileLabels.MODERATOR },
    { x: 0, y: 20, type: TileType.MARKER, label: TileLabels.TABLE },
    //bottom-right corner, floor tiles.
    { x: 5, y: 18, type: TileType.FLOOR, label: TileLabels.ENTRANCE },
    { x: 5, y: 19, type: TileType.FLOOR, label: TileLabels.EXIT },
    { x: 5, y: 20, type: TileType.FLOOR, label: TileLabels.FLOOR },
  ]
};


export const onongadaTileset: TilesetDefinition = {
  imageUrl: '/assets/final_v5_b_and_w_ONONDAGA.png',
  tileWidth: 32,
  tileHeight: 32,
  columns: 6,
  rows: 21,
  tiles: [
    { x: 0, y: 0, type: TileType.WALL, label: TileLabels.EXTERIOR_WALL },

    { x: 0, y: 1, type: TileType.WALL, label: TileLabels.DIAGONAL_WALL },
    { x: 0, y: 2, type: TileType.WALL, label: TileLabels.DIAGONAL_WALL },
    { x: 0, y: 3, type: TileType.WALL, label: TileLabels.DIAGONAL_WALL },
    { x: 0, y: 4, type: TileType.WALL, label: TileLabels.DIAGONAL_WALL },

    { x: 0, y: 5, type: TileType.WALL, label: TileLabels.INTERIOR_WALL },
    { x: 0, y: 6, type: TileType.WALL, label: TileLabels.INTERIOR_WALL },

    { x: 0, y: 7, type: TileType.WALL, label: TileLabels.CLOSED_DOOR },
    { x: 0, y: 8, type: TileType.WALL, label: TileLabels.CLOSED_DOOR },

    { x: 0, y: 9, type: TileType.WALL, label: TileLabels.WINDOW },
    { x: 0, y: 10, type: TileType.WALL, label: TileLabels.WINDOW },

    { x: 0, y: 11, type: TileType.EQUIPMENT, label: TileLabels.ELECTRIC_OUTLET },
    { x: 0, y: 12, type: TileType.EQUIPMENT, label: TileLabels.VOTING_BOOTH },

    { x: 0, y: 13, type: TileType.MARKER, label: TileLabels.VOTER_POSITION },
    { x: 0, y: 14, type: TileType.MARKER, label: TileLabels.ACCESSIBLE_VOTING_BOOTH },

    { x: 0, y: 15, type: TileType.EQUIPMENT, label: TileLabels.BALLOT_SCANNER },
    { x: 0, y: 16, type: TileType.EQUIPMENT, label: TileLabels.BALLOT_SCANNER },
    { x: 0, y: 17, type: TileType.EQUIPMENT, label: TileLabels.POLL_PRINT_LOCKER },

    { x: 0, y: 18, type: TileType.MARKER, label: TileLabels.SINGLE },
    { x: 0, y: 19, type: TileType.MARKER, label: TileLabels.DOUBLE },
    { x: 0, y: 20, type: TileType.MARKER, label: TileLabels.TABLE },
    //bottom-right corner, floor tiles.
    { x: 5, y: 18, type: TileType.FLOOR, label: TileLabels.ENTRANCE },
    { x: 5, y: 19, type: TileType.FLOOR, label: TileLabels.EXIT },
    { x: 5, y: 20, type: TileType.FLOOR, label: TileLabels.FLOOR },
  ]
};

export const allTilesets: TilesetDefinition[] = [defaultTileset, onongadaTileset];
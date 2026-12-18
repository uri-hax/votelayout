// src/lib/helpMessages.ts

export const helpMessages = {
	//Everything before ~ is a title, everything after is the message.
	grid: `
  Canvas/Grid~This is the main area of the vote layout web app. Here you can design the layout for the voting space. Select a tile to draw an asset. Shift-select to delete an asset.
    `.trim(),

	designAssets: `
  Design Assets (Tiles)~These are located on the left side of the layout design view. 
  
  Different tiles that can be placed on a grid. You can pick any tile you want. Tiles are automatically divided into different layers such as Walls, Ground, Equipment, and Markers. Layers can be placed on top of each other—for example, you can put an electric outlet on top of a wall or a supervisor on top of a table.
  
  Walls layer includes interior/extior walls and windows. Ground includes entrance, exit, and floor tiles. Equipment includes tiles like: voting booth, ballot scanner, electric outlet, and table.  
  
  Lastly, Markers include where to stand to vote, supervisor, clerk, moderator, accessible voting booth icon, and the position of an election worker.
    `.trim(),

	gridView: ` 
  Toggle Grid View~Here you can turn on and off the grid view. Upon clicking this button, all the grid lines will disappear.  
  
  Pressing the button again will bring them back.
    `.trim(),

	drawmode:
		`Draw Tile~Draw mode allows you to draw on individual tiles in the layout design, you can click and hold your cursor to draw what you have selected in the left hand column. If you have access to a keyboard, holding shift while selecting a tile will delete it.
    `.trim(),

	linemode: `
  Line~The auto line mode allows you to create lines using any asset. It works as follows: pick a tile and put it on the grid. Next, click in another spot (horizontally, vertically, or diagonally) on the grid. All the space between these two tiles will be filled with the tile of your choosing. If you click somewhere else again, it will continue to build a new line and connect it to the first. If you would like to stop and start from a different position, simply click at the end of your line twice. 
    `.trim(),
	clickpathmode: `
  Click Paths~The click path mode allows you to create paths by clicking on the grid and dragging it. It works as follows: click anywhere on the grid. Next, move your cursor to draw the path. Click on the middle of the path to bend it on the grid and click on the end points of the path to extend the path. 
    `.trim(),
  anchorpathmode: `
  Anchor Paths~The anchor path mode allows you to create paths with anchor points. It works as follows: click anywhere on the grid to draw one anchor point and then click anywhere else to draw another anchor point and a path will be drawn between the two anchor points. Click on the middle of the path to bend it on the grid and click on the end points of the path to extend the path.
    `.trim(),
  freehandpathmode: `
  Freehand Paths~The freehand path mode allows you to create paths by drawing freehand on the grid. It works as follows: just click anywhere on the grid and hold down your mouse button to draw a path. 
    `.trim(),
  pathgoogleslidemode: `
  Google Slides Paths~The Google Slides path mode allows you to create paths that align with Google Slides. It works as follows: click anywhere on the grid and a default size path will be drawn akin to the Google Slides path. You can click on the middle of the path to bend it on the grid and click on the end points of the path to extend the path.
    `.trim(),

	deletemode: `
  Erase Tile~Erase mode works similarly to draw mode but instead of drawing tiles, it deletes them. It deletes anything you choose. Be careful—in case of a mistake, use the Undo feature. If you have multiple tiles in one spot, it will remove the topmost tile first .
  `.trim(),

	move: `
    Move Tile~Move allows you to select, drag, and move around assets on the grid. If you want move out of the grid the selected asset will stop moving. If you have multiple assets on top of each other, it will move them from top to bottom in order: Markers->Equipments->Walls->Floors.
    `.trim(),

	enlargetile: `
    Enlarge 1 Tile~Enlarge Tile allows you to select and increase the size of 1 tile one at a time.
    `.trim(),

	fillfloor: `
    Fill Floor~Fill Floor allows you to automatically fill the floor in any enclosed shape. The shape must be enclosed by walls, windows, and/or doors.
    `.trim(),

  annotate: `
    Annotate~Annotate allows you to overlay text on the tile map. Use it to label rooms, mark zones, or leave comments directly on your design.
    `.trim(),

  help: `~Welcome to Vote Layout Designer Help!\n 
  Press on any feature, grid, or button to find out more about the feature, how to use it, and learn more.\n  
  To quit the help menu, simply press the help button once again.
    `.trim(),

	view: `
  Toggle Layers View~Some tiles belong to different layers, such as the exterior wall belonging to Walls and the table belonging to Equipment.  
  
  By clicking on this option, a dropdown menu will appear. You can hide any layer you like—or all of them.  
  
  You can bring them back either by clicking "Show All" or clicking the same layer again. The eye icon indicates if something is hidden.
    `.trim(),

	undo: `
  Undo Button~It takes one performed action back like it never happened. If you accidentally filled the floor, cleared out your work, or even drew something incorrectly, you can use this feature to take a step or a couple back.
    `.trim(),

	redo: `
  Redo Button~You can redo an action that you pressed undo for. As long as you did not add anything to the grid, you can redo all your undos.
    `.trim(),

	clear: ` 
  Clear Button~This feature clears your current design; it removes all the tiles from the grid. If you have not saved your design, you can still use the Undo button to restore it.
    `.trim(),

	roomPresets:
		`Design Templates~Here you will find a dropdown full of different rooms that a template has been created for. Simply click on this button, then you will have a dropdown menu from which you can choose a preset template.  
  
  You can modify them however you wish. Once you refresh the page, they will return to their normal state unless you save your desgin.
    `.trim(),

	pdf: `
  Export PDF~With this feature, you can convert your design to PDF format and then print it.  
  
  A new tab will appear with the design ready to save.
    `.trim(),

	share: `
  Save and Share~Save a layout design to the database. Do not worry, the web app automatically saves every change to the database. You can also share this layout design with other users, so they can view or edit the design.
    `.trim(),

	notesToggle: `
  Toggle View Notes~This will show or hide the notes panel on the right hand side of the screen.
    `.trim(),

	notes: `
  Notes~Here you can write any notes you would like for your layout design. Maybe the number of tables, electric outlets, or workers at a polling location. These notes will be saved with your design and can be printed out as well.
    `.trim()
};

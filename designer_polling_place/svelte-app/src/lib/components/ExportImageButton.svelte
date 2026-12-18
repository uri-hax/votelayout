<script lang="ts">
	import { customAlert } from '$lib/features/alert';
	import { helpMessages } from '$lib/features/helpMessages';
	import { stateUpdate } from '$lib/state';
	import { gridOff, gridOn } from '$lib/dom';
	import { mapInfo, getDiagramScaleText } from '$lib/stores/items.svelte';
	import { draw, drawFullMap } from '$lib/features/draw';
	import { drawArrow, drawPathLines } from '$lib/features/pathCreation';
	import { getCoords, getCanvas, getPathCanvas } from '$lib/dom';

	export function cropCanvasToData(canvas: HTMLCanvasElement): HTMLCanvasElement {
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('Could not get 2D context');

		const { width, height } = canvas;
		const imageData = ctx.getImageData(0, 0, width, height).data;

		let top = height,
			bottom = 0,
			left = width,
			right = 0;
		let found = false;

		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const index = (y * width + x) * 4;
				const alpha = imageData[index + 3];
				if (alpha > 0) {
					// non-transparent pixel ;)
					if (x < left) left = x;
					if (x > right) right = x;
					if (y < top) top = y;
					if (y > bottom) bottom = y;
					found = true;
				}
			}
		}

		if (!found) {
			console.warn('No non-transparent pixels found — returning original canvas');
			return canvas;
		}

		const croppedWidth = right - left + 1;
		const croppedHeight = bottom - top + 1;

		console.log({
			x1: left,
			x2: right,

			y1: top,
			y2: bottom,

			width: croppedWidth,

			height: croppedHeight
		});

		const croppedCanvas = document.createElement('canvas');
		croppedCanvas.width = croppedWidth;
		croppedCanvas.height = croppedHeight;

		const croppedCtx = croppedCanvas.getContext('2d');
		if (!croppedCtx) throw new Error('Could not get cropped canvas context');

		croppedCtx.drawImage(
			canvas,
			left,
			top,
			croppedWidth,
			croppedHeight,
			0,
			0,
			croppedWidth,
			croppedHeight
		);

		return croppedCanvas;
	}

	function oldHTML(data: string, dispW: number, dispH: number, notes: string) {
		return `<!doctype html>
        <html>
        <head><title>Exported Diagram</title></head>
        <body style="margin:0;padding:1em;font-family:monospace">
            <!-- scaled-down image -->
            <img
            src="${data}"
            width="${dispW}"
            height="${dispH}"
            style="display:block;max-width:100%;height:auto"
            alt="export"
            />
            <div style="margin-top:1em;white-space:pre-wrap;">
            <h3>Notes</h3>
            ${notes}
            </div>
        </body>
        </html>`;
	}

	function cleanNotes(notes: string): string {
		const noNotesMsg = '(there were no notes)';
		let fmtNotes = notes || noNotesMsg;
		if (fmtNotes !== noNotesMsg) {
			const lines = fmtNotes
				.split(/\r?\n/)
				.map((line) => line.trim())
				.filter((line) => line !== '');
			fmtNotes = lines.join('; ');
			fmtNotes = fmtNotes.replace(/;;+/g, ';'); // in case someone had ; in notes
		}
		return fmtNotes.trim();
	}

	function newHTML(
		data: string,
		dispW: number,
		dispH: number,
		notes: string,
		croppedWidth: number,
		croppedHeight: number,
		name: string,
		description: string,
		diagramscale: string
	) {
		return `
<!doctype html>
<html>
<head>
  <title>Exported Diagram</title>
  <style>
    html, body {
      margin: 0;
      padding: 0;
      font-family: monospace;
    }

    @media print {
      @page {
        size: landscape;
        margin: 0.0in;
      }
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }

    .layout {
      display: flex;
      flex-direction: row;
      align-items: flex-start;
    }

    .main-content {
      width: 75%;
      padding: 1em;
      box-sizing: border-box;
    }

    .image-container {
      width: 100%;
      max-height: 80%;
    }

    .image-container img {
      width: 100%;
      height: auto;
      display: block;
      max-height: 80vh;
      object-fit: contain;
    }

    .notes {
      margin-top: 1em;
      white-space: pre-wrap;
    }

    .sidebar {
      width: 20%;
      padding: 1em;
      box-sizing: border-box;
      border-left: 1px solid #ccc;
    }
    @media print {
      .no-print {
        display: none !important;
      }
    }
    .print-button {
      margin: 20px 20px 20px 20px;
      font-family: monospace;
      font-size: 14px;
      cursor: pointer;
      border: 0;
      color: #fff;
      font-weight: 900 !important;
      border-radius: 3px;
      outline: 0;
      padding: 16px 16px;
      background: #3e4f66;
      border-top: 4px solid transparent !important;
      border-bottom: 4px solid #142034 !important;
    }
  </style>
</head>
<body>
  <button class="no-print print-button" onclick="window.print()">Click this button to print PDF (then select Save)</button>
  <div class="layout">
    <div class="main-content">
      <div class="image-container">
        <img src="${data}" width="${dispW}" height="${dispH}" alt="export" />
      </div>
      <div class="notes">
        <h4>Notes</h4>${notes}</div>
        
    </div>
    <div class="sidebar">
      <h4>Legend</h4>
      <img src="/assets/legend.png"  width="140px" alt="legend_for_design_assets" />
      <p><strong>Diagram Scale:</strong> ${diagramscale}</p>
      <p><strong>Dimensions:</strong> ${croppedWidth}ft x ${croppedHeight}ft (WxL)</p>
      <h4>Town/City Name</h4>
      <p>${name}</p>
      <h4>Other Information</h4>
      <p>${description}</p>
    </div>
  </div>
</body>
</html>
        `;
	}

	//converts data to image:data string and pipes into new browser tab
	export const exportImage = (): void => {
		if (stateUpdate.helpMode) {
			customAlert(helpMessages.pdf);
			return;
		}

		//Return grid off and draw full map before exporting.
		gridOff();
		drawFullMap();
		// ys: I think we can just use getCanvas() here instead of doing querySelector again.
		const canvas = getCanvas();
		if (!canvas) return;
		const pathCanvas = getPathCanvas();
		if (!pathCanvas) {
			return;
		}

		// ys: I think we don't need to redraw here because we already have the cropped canvases.
		// draw();

		// Merge anvas and pathCanvas so that paths are included in the export
		const mergedCanvas = document.createElement('canvas');

		mergedCanvas.width = canvas.width;

		mergedCanvas.height = canvas.height;

		const mctx = mergedCanvas.getContext('2d');

		if (mctx === null) return;
		mctx.drawImage(canvas, 0, 0);
		mctx.drawImage(pathCanvas, 0, 0);
		const croppedMergedCanvas = cropCanvasToData(mergedCanvas);

		//After getting the cropped canvas, draw only what we can see+padding.
		gridOn();
		const croppedWidth =
			Math.round(croppedMergedCanvas.width / 51.2) * parseFloat(mapInfo.diagramscale);
		const croppedHeight =
			Math.round(croppedMergedCanvas.height / 51.2) * parseFloat(mapInfo.diagramscale);

		const data = croppedMergedCanvas.toDataURL();

		const image = new Image();
		image.src = data;

		const newWindow = window.open('');
		if (!newWindow) return;

		const cssW = canvas.clientWidth;
		const cssH = canvas.clientHeight;
		const maxWebPageWidth = 960; // TODO MAX EXPORT WIDTH
		const scale = Math.min(1, maxWebPageWidth / cssW);
		const dispW = Math.floor(cssW * scale);
		const dispH = Math.floor(cssH * scale);

		const notes = cleanNotes(mapInfo.notes);
		console.log(mapInfo.name, mapInfo.description);

		newWindow.document.write(
			newHTML(
				data,
				dispW,
				dispH,
				notes,
				croppedWidth,
				croppedHeight,
				mapInfo.name,
				mapInfo.description,
				getDiagramScaleText()
			)
		);
		newWindow.document.close();
	};
</script>

<!-- Button to export to PDF -->
<button class="gold-button btn-font" on:click={exportImage}>
	<i class="fa-solid fa-file-pdf"></i> PDF
</button>

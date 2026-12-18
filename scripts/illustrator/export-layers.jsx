// export-layers.jsx
//
// Exports every keyboard in overlays.ai as its own SVG, with the label text
// and leader lines removed, plus a manifest.json that records what was found
// in each one (label text and position, leader line endpoints, alignment
// crosshair, anything skipped). A keyboard is any group sitting directly in a
// layer or sublayer, hidden or not.
//
// The source document is never modified: geometry is copied into a temporary
// document per layer, exported, and that document is closed without saving.
//
// Usage:
//   1. Open overlays.ai in Illustrator and make it the active document.
//   2. File > Scripts > Other Script... (Cmd+F12) and pick this file.
//   3. Output goes to <repo>/source/ai-export/ (svg/*.svg + manifest.json)
//      unless you choose another folder. Old SVGs in svg/ are deleted first.
//
// Coordinates in manifest.json are in points, in Illustrator's document
// coordinate system, alongside the artboard rect in the same system.
// The SVGs are clipped to the artboard, 1 SVG unit = 1pt.

#target illustrator

(function () {
	if (app.documents.length === 0) {
		alert('Open overlays.ai first, then run this script.');
		return;
	}

	var src = app.activeDocument;

	// ---- Output folder ---------------------------------------------------
	var repoDir = File($.fileName).parent.parent.parent;
	var outDir = new Folder(repoDir.fsName + '/source/ai-export');
	var useDefault = confirm(
		'Export each keyboard group in "' + src.name + '" to:\n\n' +
			outDir.fsName +
			'\n\nClick No to choose a different folder.'
	);
	if (!useDefault) {
		outDir = Folder.selectDialog('Choose an export folder');
		if (!outDir) return;
	}
	ensureFolder(outDir);
	var svgDir = new Folder(outDir.fsName + '/svg');
	ensureFolder(svgDir);
	var oldSvgs = svgDir.getFiles('*.svg');
	for (var o = 0; o < oldSvgs.length; o++) oldSvgs[o].remove();

	// ---- Settings --------------------------------------------------------
	var LEADER_TOL = 10; // pt: leader endpoint this close to a text frame = leader
	var CROSS_MIN_LEN = 10; // pt: the "+" alignment mark has 5mm (14.17pt) arms;
	var CROSS_MAX_LEN = 40; // pt: shorter crossings are key details, not the mark
	var CROSS_MID_TOL = 2; // pt: arms' midpoints must coincide within this

	var prevCS = app.coordinateSystem;
	var prevUIL = app.userInteractionLevel;
	app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
	app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;

	var abIndex = src.artboards.getActiveArtboardIndex();
	var ab = rect4(src.artboards[abIndex].artboardRect);
	var abW = Math.abs(ab[2] - ab[0]);
	var abH = Math.abs(ab[1] - ab[3]);

	var layerJson = [];
	var warnings = [];
	var usedNames = {};

	// One "unit" per keyboard: every group sitting directly in a layer or sublayer
	// (hidden or not: the keyboards are normally all hidden but one). Loose
	// non-group items in a layer are gathered into one unit named after the layer.
	var units = collectUnits();
	var nLayers = units.length;

	var progress = makeProgress(nLayers);

	try {
		for (var i = 0; i < nLayers; i++) {
			var unit = units[i];
			progress.update(i, unit.name);
			var info = processLayer(unit);
			layerJson.push(toJSON(info));
			if (info.warnings.length) {
				warnings.push(unit.name + ': ' + info.warnings.join('; '));
			}
		}
	} catch (e) {
		warnings.push('FATAL at item ' + (i + 1) + ': ' + e + ' (line ' + e.line + ')');
	} finally {
		progress.close();
		app.coordinateSystem = prevCS;
		app.userInteractionLevel = prevUIL;
		app.activeDocument = src;
	}

	var manifest =
		'{\n' +
		'"source": ' + toJSON(src.fullName.fsName) + ',\n' +
		'"exportedAt": ' + toJSON(new Date().toString()) + ',\n' +
		'"illustratorVersion": ' + toJSON(app.version) + ',\n' +
		'"units": "pt",\n' +
		'"coordinateSystem": "document",\n' +
		'"artboardRect": ' + toJSON(ab) + ',\n' +
		'"warnings": ' + toJSON(warnings) + ',\n' +
		'"layers": [\n' + layerJson.join(',\n') + '\n]\n}\n';
	writeText(new File(outDir.fsName + '/manifest.json'), manifest);

	alert(
		'Processed ' + layerJson.length + ' of ' + nLayers + ' items to\n' +
			outDir.fsName +
			(warnings.length
				? '\n\n' + warnings.length + ' item(s) with warnings (see manifest.json):\n' +
					warnings.slice(0, 12).join('\n') +
					(warnings.length > 12 ? '\n...' : '')
				: '\n\nNo warnings.')
	);

	// =====================================================================

	function collectUnits() {
		var out = [];
		var seen = {};
		for (var i = 0; i < src.layers.length; i++) collectFromLayer(src.layers[i], '', out, seen);
		return out;
	}

	function collectFromLayer(layer, path, out, seen) {
		var name = path ? path + '/' + layer.name : layer.name;
		var loose = [];
		var j;
		for (j = 0; j < layer.pageItems.length; j++) {
			var it = layer.pageItems[j];
			if (seen[it.uuid]) continue;
			if (it.parent.typename !== 'Layer') continue; // nested: handled via its group
			seen[it.uuid] = true;
			if (it.typename === 'GroupItem' && !it.clipped) {
				out.push({ group: it, items: it.pageItems, layerPath: name, hidden: it.hidden, name: it.name });
			} else if (!it.hidden) {
				loose.push(it);
			}
		}
		if (loose.length) {
			out.push({ group: null, items: loose, layerPath: name, hidden: !layer.visible, name: layer.name });
		}
		for (j = 0; j < layer.layers.length; j++) collectFromLayer(layer.layers[j], name, out, seen);
	}

	function processLayer(unit) {
		var acc = {
			leaves: [],
			tree: [],
			visited: {},
			hiddenItems: 0,
			hiddenSublayers: []
		};
		for (var u = 0; u < unit.items.length; u++) walkItem(unit.items[u], false, acc);

		var texts = [];
		var opens = [];
		var geom = [];
		var skipped = {};
		var k;

		for (k = 0; k < acc.leaves.length; k++) {
			var leaf = acc.leaves[k];
			var it = leaf.item;
			if (leaf.type === 'TextFrame') {
				texts.push(leaf);
			} else if (leaf.type === 'PathItem') {
				if (!it.closed) opens.push(leaf);
				else geom.push(leaf);
			} else if (leaf.type === 'CompoundPathItem' || leaf.type === 'GroupItem') {
				geom.push(leaf);
			} else {
				skipped[leaf.type] = (skipped[leaf.type] || 0) + 1;
			}
		}

		// Text frames
		var labels = [];
		for (k = 0; k < texts.length; k++) {
			var tf = texts[k].item;
			var size = null;
			try {
				size = tf.textRange.characterAttributes.size;
			} catch (e1) {}
			labels.push({
				text: String(tf.contents),
				bounds: rect4(tf.geometricBounds),
				fontSize: size
			});
		}

		// Alignment crosshair: two short, open, 2-point paths crossing at their midpoints
		var anchors = [];
		var isAnchor = {};
		for (var a = 0; a < opens.length; a++) {
			for (var b = a + 1; b < opens.length; b++) {
				if (isAnchor[a] || isAnchor[b]) continue;
				var c = crossCenter(opens[a].item, opens[b].item);
				if (c) {
					isAnchor[a] = isAnchor[b] = true;
					anchors.push(c);
				}
			}
		}

		// Leader lines: open paths with an endpoint at a text frame, or in a "label" sublayer
		var leaders = [];
		var linked = {};
		for (k = 0; k < opens.length; k++) {
			if (isAnchor[k]) continue;
			var p = opens[k].item;
			var pts = p.pathPoints;
			var first = pt2(pts[0].anchor);
			var last = pt2(pts[pts.length - 1].anchor);
			var hit = -1;
			var textEnd = null;
			var kbEnd = null;
			for (var t = 0; t < labels.length && hit < 0; t++) {
				if (nearRect(first, labels[t].bounds, LEADER_TOL)) {
					hit = t; textEnd = first; kbEnd = last;
				} else if (nearRect(last, labels[t].bounds, LEADER_TOL)) {
					hit = t; textEnd = last; kbEnd = first;
				}
			}
			if (hit >= 0) linked[hit] = true;
			if (hit >= 0 || opens[k].inLabel) {
				leaders.push({
					label: hit,
					keyboardEnd: kbEnd || first,
					labelEnd: textEnd || last,
					points: pts.length
				});
			} else {
				geom.push(opens[k]);
			}
		}

		// Text with no leader line is part of the drawing (e.g. "R" encoder marks): keep it
		var nLabels = 0;
		for (k = 0; k < labels.length; k++) {
			if (linked[k]) {
				nLabels++;
			} else {
				labels[k].inDrawing = true;
				geom.push(texts[k]);
			}
		}

		// Export geometry
		// File name: the group's name in the Layers panel, else its label text
		var baseName = unit.name || (labels.length ? labels[0].text : '') || 'item';
		var fname = uniqueName(safeName(baseName));
		var exported = false;
		var warn = [];
		var dupErrors = 0;

		if (geom.length) {
			var doc = app.documents.add(DocumentColorSpace.RGB, abW, abH);
			try {
				doc.artboards[0].artboardRect = ab;
				var dl = doc.layers[0];
				dl.name = baseName;
				for (k = 0; k < geom.length; k++) {
					try {
						var d = geom[k].item.duplicate(dl, ElementPlacement.PLACEATEND);
						d.hidden = false;
						d.locked = false;
						d.position = geom[k].item.position;
					} catch (e2) {
						dupErrors++;
					}
				}
				doc.exportFile(new File(svgDir.fsName + '/' + fname + '.svg'), ExportType.SVG, svgOptions());
				exported = true;
			} finally {
				doc.close(SaveOptions.DONOTSAVECHANGES);
				app.activeDocument = src;
			}
		}

		if (!geom.length) warn.push('no geometry');
		if (dupErrors) warn.push(dupErrors + ' item(s) failed to copy');
		if (nLabels === 0) warn.push('no label with a leader line');
		if (nLabels > 1) warn.push(nLabels + ' labels with leader lines');
		if (anchors.length === 0) warn.push('no crosshair');
		if (anchors.length > 1) warn.push(anchors.length + ' crosshairs');
		if (acc.hiddenItems) warn.push(acc.hiddenItems + ' hidden item(s) skipped');
		if (acc.hiddenSublayers.length) warn.push('hidden sublayer(s) skipped: ' + acc.hiddenSublayers.join(', '));
		for (var s in skipped) if (skipped.hasOwnProperty(s)) warn.push(skipped[s] + ' ' + s + ' skipped');

		return {
			name: unit.name,
			layer: unit.layerPath,
			isGroup: !!unit.group,
			file: exported ? 'svg/' + fname + '.svg' : null,
			hidden: unit.hidden,
			geometryItems: geom.length,
			labels: labels,
			leaders: leaders,
			anchors: anchors,
			sublayers: acc.tree,
			warnings: warn
		};
	}

	function walkItem(item, inLabel, acc) {
		var id = item.uuid;
		if (acc.visited[id]) return;
		acc.visited[id] = true;
		if (insideClippedGroup(item)) return; // taken whole with its group
		if (item.hidden) {
			acc.hiddenItems++;
			return;
		}
		var type = item.typename;
		if (type === 'GroupItem' && !item.clipped) {
			for (var j = 0; j < item.pageItems.length; j++) walkItem(item.pageItems[j], inLabel, acc);
			return;
		}
		acc.leaves.push({ item: item, type: type, inLabel: inLabel });
	}

	function insideClippedGroup(item) {
		var p = item.parent;
		while (p && p.typename === 'GroupItem') {
			if (p.clipped) return true;
			p = p.parent;
		}
		return false;
	}

	function crossCenter(p, q) {
		if (p.pathPoints.length !== 2 || q.pathPoints.length !== 2) return null;
		var p0 = pt2(p.pathPoints[0].anchor), p1 = pt2(p.pathPoints[1].anchor);
		var q0 = pt2(q.pathPoints[0].anchor), q1 = pt2(q.pathPoints[1].anchor);
		var lp = dist(p0, p1), lq = dist(q0, q1);
		if (lp < CROSS_MIN_LEN || lq < CROSS_MIN_LEN || lp > CROSS_MAX_LEN || lq > CROSS_MAX_LEN) return null;
		var mp = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
		var mq = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2];
		if (dist(mp, mq) > CROSS_MID_TOL) return null;
		var dot = ((p1[0] - p0[0]) * (q1[0] - q0[0]) + (p1[1] - p0[1]) * (q1[1] - q0[1])) / (lp * lq);
		if (Math.abs(dot) > 0.2) return null;
		return { center: [(mp[0] + mq[0]) / 2, (mp[1] + mq[1]) / 2], armLength: (lp + lq) / 2 };
	}

	function svgOptions() {
		var o = new ExportOptionsSVG();
		trySet(o, 'embedRasterImages', false);
		trySet(o, 'cssProperties', SVGCSSPropertyLocation.PRESENTATIONATTRIBUTES);
		trySet(o, 'coordinatePrecision', 3);
		trySet(o, 'documentEncoding', SVGDocumentEncoding.UTF8);
		trySet(o, 'DTD', SVGDTDVersion.SVG1_1);
		trySet(o, 'fontType', SVGFontType.OUTLINEFONT);
		trySet(o, 'preserveEditability', false);
		trySet(o, 'includeFileInfo', false);
		trySet(o, 'includeUnusedStyles', false);
		trySet(o, 'compressed', false);
		trySet(o, 'artBoardClipping', true);
		trySet(o, 'saveMultipleArtboards', false);
		return o;
	}

	// ---- Helpers ---------------------------------------------------------

	function trySet(obj, key, val) {
		try {
			obj[key] = val;
		} catch (e) {}
	}

	function rect4(r) {
		return [r[0], r[1], r[2], r[3]];
	}

	function pt2(p) {
		return [p[0], p[1]];
	}

	function dist(a, b) {
		var dx = a[0] - b[0], dy = a[1] - b[1];
		return Math.sqrt(dx * dx + dy * dy);
	}

	// r = [left, top, right, bottom]; works whichever way y points
	function nearRect(p, r, tol) {
		var x0 = Math.min(r[0], r[2]) - tol, x1 = Math.max(r[0], r[2]) + tol;
		var y0 = Math.min(r[1], r[3]) - tol, y1 = Math.max(r[1], r[3]) + tol;
		return p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
	}

	function safeName(s) {
		var n = String(s).replace(/^\s+|\s+$/g, '').replace(/[^A-Za-z0-9_\-]+/g, '_');
		return n || 'layer';
	}

	function uniqueName(n) {
		var key = n.toLowerCase();
		if (!usedNames[key]) {
			usedNames[key] = 1;
			return n;
		}
		usedNames[key]++;
		return n + '_' + usedNames[key];
	}

	function ensureFolder(f) {
		if (!f.exists && !f.create()) throw new Error('Cannot create folder ' + f.fsName);
	}

	function writeText(file, text) {
		file.encoding = 'UTF-8';
		file.lineFeed = 'Unix';
		if (!file.open('w')) throw new Error('Cannot write ' + file.fsName);
		file.write(text);
		file.close();
	}

	// Minimal JSON encoder (ExtendScript is ES3: no JSON object)
	function toJSON(v) {
		if (v === null || v === undefined) return 'null';
		var t = typeof v;
		if (t === 'number') return isFinite(v) ? String(Math.round(v * 1000) / 1000) : 'null';
		if (t === 'boolean') return v ? 'true' : 'false';
		if (t === 'string') {
			return (
				'"' +
				v
					.replace(/\\/g, '\\\\')
					.replace(/"/g, '\\"')
					.replace(/\r\n|\r|\n/g, '\\n')
					.replace(/\t/g, '\\t')
					.replace(/[\x00-\x1f]/g, '') +
				'"'
			);
		}
		var out = [], i;
		if (v instanceof Array) {
			for (i = 0; i < v.length; i++) out.push(toJSON(v[i]));
			return '[' + out.join(',') + ']';
		}
		for (i in v) if (v.hasOwnProperty(i)) out.push(toJSON(i) + ':' + toJSON(v[i]));
		return '{' + out.join(',') + '}';
	}

	function makeProgress(total) {
		var w = null;
		try {
			w = new Window('palette', 'Exporting layers');
			w.bar = w.add('progressbar', undefined, 0, total);
			w.bar.preferredSize.width = 320;
			w.label = w.add('statictext', undefined, '');
			w.label.preferredSize.width = 320;
			w.show();
		} catch (e) {
			w = null;
		}
		return {
			update: function (i, name) {
				if (!w) return;
				w.bar.value = i;
				w.label.text = (i + 1) + ' / ' + total + '  ' + name;
				w.update();
			},
			close: function () {
				if (w) w.close();
			}
		};
	}
})();

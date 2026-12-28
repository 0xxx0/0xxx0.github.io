(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GlyphCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const GRID_MAX = 8;
  const REQUIRED_SEMANTICS = ["identity", "operation", "jurisdiction", "limit"];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function round(value, places = 4) {
    const scale = 10 ** places;
    return Math.round((Number(value) + Number.EPSILON) * scale) / scale;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number(value)));
  }

  function fnv1a(text) {
    let hash = 0x811c9dc5;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function stableSort(value) {
    if (Array.isArray(value)) return value.map(stableSort);
    if (value && typeof value === "object") {
      return Object.keys(value)
        .sort()
        .reduce((result, key) => {
          result[key] = stableSort(value[key]);
          return result;
        }, {});
    }
    return value;
  }

  function contentHash(value) {
    const copy = clone(value);
    delete copy.contentHash;
    return `fnv1a:${fnv1a(JSON.stringify(stableSort(copy)))}`;
  }

  function defaultManifest() {
    const now = new Date().toISOString();
    const manifest = {
      schema: "sinder.glyph-manifest/0.1",
      id: "glyph-untitled-001",
      title: "Untitled glyph",
      semantics: {
        identity: "",
        operation: "",
        jurisdiction: "",
        limit: "",
      },
      geometry: {
        grid: 9,
        sizeMm: 40,
        marginMm: 4,
        defaultStrokeMm: 1.6,
        minimumToolWidthMm: 1.2,
        maximumComponents: 1,
      },
      primitives: [],
      lineage: {
        parentId: null,
        transforms: [],
        sources: [],
      },
      status: "draft",
      createdAt: now,
      updatedAt: now,
      contentHash: "",
    };
    manifest.contentHash = contentHash(manifest);
    return manifest;
  }

  function exampleManifest() {
    const manifest = defaultManifest();
    manifest.id = "glyph-return-path-001";
    manifest.title = "Return Path";
    manifest.semantics = {
      identity: "A path that can return after interruption",
      operation: "Redirect movement toward an inspectable centre",
      jurisdiction: "Navigation and coordination prompts",
      limit: "Does not authorize action outside the marked context",
    };
    manifest.primitives = [
      { id: "p01", type: "line", a: { x: 1, y: 1 }, b: { x: 7, y: 1 }, strokeMm: 1.6 },
      { id: "p02", type: "line", a: { x: 7, y: 1 }, b: { x: 7, y: 7 }, strokeMm: 1.6 },
      { id: "p03", type: "line", a: { x: 7, y: 7 }, b: { x: 3, y: 7 }, strokeMm: 1.6 },
      { id: "p04", type: "line", a: { x: 3, y: 7 }, b: { x: 3, y: 4 }, strokeMm: 1.6 },
      { id: "p05", type: "line", a: { x: 3, y: 4 }, b: { x: 5, y: 4 }, strokeMm: 1.6 },
      { id: "p06", type: "dot", c: { x: 5, y: 4 }, radius: 0.42, strokeMm: 1.6 },
    ];
    manifest.lineage.sources = ["SINDER-cross-thread-field-map-v0.1#survivor-fragments"];
    manifest.updatedAt = new Date().toISOString();
    manifest.contentHash = contentHash(manifest);
    return manifest;
  }

  function pointInGrid(point) {
    return point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y)) &&
      Number(point.x) >= 0 && Number(point.x) <= GRID_MAX &&
      Number(point.y) >= 0 && Number(point.y) <= GRID_MAX;
  }

  function mapPoint(point, geometry) {
    const usable = geometry.sizeMm - geometry.marginMm * 2;
    return {
      x: geometry.marginMm + (Number(point.x) / GRID_MAX) * usable,
      y: geometry.marginMm + (Number(point.y) / GRID_MAX) * usable,
    };
  }

  function primitiveBounds(primitive, geometry) {
    if (primitive.type === "line") {
      const a = mapPoint(primitive.a, geometry);
      const b = mapPoint(primitive.b, geometry);
      const pad = Number(primitive.strokeMm) / 2;
      return {
        minX: Math.min(a.x, b.x) - pad,
        minY: Math.min(a.y, b.y) - pad,
        maxX: Math.max(a.x, b.x) + pad,
        maxY: Math.max(a.y, b.y) + pad,
      };
    }
    const c = mapPoint(primitive.c, geometry);
    const usable = geometry.sizeMm - geometry.marginMm * 2;
    const gridUnitMm = usable / GRID_MAX;
    const radius = Number(primitive.radius || 0.4) * gridUnitMm + Number(primitive.strokeMm || 0) / 2;
    return { minX: c.x - radius, minY: c.y - radius, maxX: c.x + radius, maxY: c.y + radius };
  }

  function orientation(a, b, c) {
    const value = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y);
    if (Math.abs(value) < 1e-9) return 0;
    return value > 0 ? 1 : 2;
  }

  function onSegment(a, b, c) {
    return b.x <= Math.max(a.x, c.x) + 1e-9 && b.x + 1e-9 >= Math.min(a.x, c.x) &&
      b.y <= Math.max(a.y, c.y) + 1e-9 && b.y + 1e-9 >= Math.min(a.y, c.y);
  }

  function segmentsIntersect(p1, q1, p2, q2) {
    const o1 = orientation(p1, q1, p2);
    const o2 = orientation(p1, q1, q2);
    const o3 = orientation(p2, q2, p1);
    const o4 = orientation(p2, q2, q1);
    if (o1 !== o2 && o3 !== o4) return true;
    if (o1 === 0 && onSegment(p1, p2, q1)) return true;
    if (o2 === 0 && onSegment(p1, q2, q1)) return true;
    if (o3 === 0 && onSegment(p2, p1, q2)) return true;
    return o4 === 0 && onSegment(p2, q1, q2);
  }

  function distance(a, b) {
    return Math.hypot(Number(a.x) - Number(b.x), Number(a.y) - Number(b.y));
  }

  function distancePointToSegment(point, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (dx === 0 && dy === 0) return distance(point, a);
    const t = clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
    return distance(point, { x: a.x + t * dx, y: a.y + t * dy });
  }

  function primitivesTouch(a, b) {
    if (a.type === "line" && b.type === "line") return segmentsIntersect(a.a, a.b, b.a, b.b);

    const pointShape = a.type === "line" ? b : a;
    const other = a.type === "line" ? a : b;
    if (other.type === "line") {
      const radius = Number(pointShape.radius || 0.4);
      const d = distancePointToSegment(pointShape.c, other.a, other.b);
      if (pointShape.type === "ring") return Math.abs(d - radius) <= 0.55;
      return d <= radius + 0.3;
    }

    const centerDistance = distance(a.c, b.c);
    const radiusA = Number(a.radius || 0.4);
    const radiusB = Number(b.radius || 0.4);
    if (a.type === "ring" && b.type === "ring") return Math.abs(centerDistance - (radiusA + radiusB)) <= 0.55;
    return centerDistance <= radiusA + radiusB + 0.3;
  }

  function connectedComponents(primitives) {
    const parent = primitives.map((_, index) => index);
    function find(index) {
      let value = index;
      while (parent[value] !== value) {
        parent[value] = parent[parent[value]];
        value = parent[value];
      }
      return value;
    }
    function union(a, b) {
      const rootA = find(a);
      const rootB = find(b);
      if (rootA !== rootB) parent[rootB] = rootA;
    }
    for (let a = 0; a < primitives.length; a += 1) {
      for (let b = a + 1; b < primitives.length; b += 1) {
        if (primitivesTouch(primitives[a], primitives[b])) union(a, b);
      }
    }
    return new Set(primitives.map((_, index) => find(index))).size;
  }

  function analyse(manifest) {
    const geometry = manifest.geometry;
    const primitives = manifest.primitives || [];
    const strokes = primitives.map((primitive) => Number(primitive.strokeMm || geometry.defaultStrokeMm));
    const bounds = primitives.map((primitive) => primitiveBounds(primitive, geometry));
    const mergedBounds = bounds.length ? {
      minX: Math.min(...bounds.map((bound) => bound.minX)),
      minY: Math.min(...bounds.map((bound) => bound.minY)),
      maxX: Math.max(...bounds.map((bound) => bound.maxX)),
      maxY: Math.max(...bounds.map((bound) => bound.maxY)),
    } : null;
    const edgeClearanceMm = mergedBounds ? Math.min(
      mergedBounds.minX,
      mergedBounds.minY,
      geometry.sizeMm - mergedBounds.maxX,
      geometry.sizeMm - mergedBounds.maxY,
    ) : geometry.sizeMm;
    return {
      primitiveCount: primitives.length,
      components: primitives.length ? connectedComponents(primitives) : 0,
      minimumStrokeMm: strokes.length ? Math.min(...strokes) : null,
      edgeClearanceMm: round(edgeClearanceMm, 2),
      closedRingCount: primitives.filter((primitive) => primitive.type === "ring").length,
      boundsMm: mergedBounds ? Object.fromEntries(Object.entries(mergedBounds).map(([key, value]) => [key, round(value, 2)])) : null,
    };
  }

  function validateManifest(manifest) {
    const errors = [];
    const warnings = [];
    if (!manifest || typeof manifest !== "object") return { ok: false, errors: ["Manifest is not an object."], warnings, analysis: null };
    if (manifest.schema !== "sinder.glyph-manifest/0.1") errors.push("Unsupported manifest schema.");
    if (!manifest.id || !/^[a-z0-9][a-z0-9-]*$/i.test(manifest.id)) errors.push("ID must contain letters, numbers, or hyphens.");
    for (const key of REQUIRED_SEMANTICS) {
      if (!manifest.semantics || !String(manifest.semantics[key] || "").trim()) errors.push(`Missing semantic field: ${key}.`);
    }
    const geometry = manifest.geometry || {};
    if (!(Number(geometry.sizeMm) > 0)) errors.push("Physical size must be positive.");
    if (!(Number(geometry.marginMm) >= 0 && Number(geometry.marginMm) < Number(geometry.sizeMm) / 2)) errors.push("Margin must fit inside the physical size.");
    if (!(Number(geometry.minimumToolWidthMm) > 0)) errors.push("Minimum tool width must be positive.");
    const primitives = Array.isArray(manifest.primitives) ? manifest.primitives : [];
    if (!primitives.length) errors.push("At least one primitive is required.");
    const ids = new Set();
    for (const primitive of primitives) {
      if (!primitive.id || ids.has(primitive.id)) errors.push(`Primitive ID is missing or duplicated: ${primitive.id || "(empty)"}.`);
      ids.add(primitive.id);
      if (!['line', 'dot', 'ring'].includes(primitive.type)) errors.push(`Unsupported primitive type: ${primitive.type}.`);
      if (primitive.type === "line" && (!pointInGrid(primitive.a) || !pointInGrid(primitive.b))) errors.push(`${primitive.id}: line points must remain on the 9×9 grid.`);
      if ((primitive.type === "dot" || primitive.type === "ring") && !pointInGrid(primitive.c)) errors.push(`${primitive.id}: centre must remain on the 9×9 grid.`);
      if ((primitive.type === "dot" || primitive.type === "ring") && !(Number(primitive.radius) > 0)) errors.push(`${primitive.id}: radius must be positive.`);
      if (!(Number(primitive.strokeMm || geometry.defaultStrokeMm) > 0)) errors.push(`${primitive.id}: stroke width must be positive.`);
    }
    const analysis = analyse(manifest);
    if (analysis.minimumStrokeMm !== null && analysis.minimumStrokeMm < Number(geometry.minimumToolWidthMm)) {
      errors.push(`Minimum stroke ${analysis.minimumStrokeMm} mm is below the tool limit ${geometry.minimumToolWidthMm} mm.`);
    }
    if (analysis.components > Number(geometry.maximumComponents || 1)) {
      warnings.push(`${analysis.components} disconnected components exceed the preferred maximum of ${geometry.maximumComponents || 1}.`);
    }
    if (analysis.edgeClearanceMm < Number(geometry.marginMm) / 2) warnings.push("Geometry approaches the fabrication edge margin.");
    if (analysis.closedRingCount > 0) warnings.push(`${analysis.closedRingCount} closed ring(s) may create loose stencil islands; add bridges or choose relief/print output.`);
    if (manifest.contentHash && manifest.contentHash !== contentHash(manifest)) warnings.push("Stored content hash is stale; save/export will refresh it.");
    return { ok: errors.length === 0, errors, warnings, analysis };
  }

  function transformPoint(point, transform) {
    const x = Number(point.x);
    const y = Number(point.y);
    if (transform === "rotate90") return { x: GRID_MAX - y, y: x };
    if (transform === "reflectX") return { x: GRID_MAX - x, y };
    if (transform === "reflectY") return { x, y: GRID_MAX - y };
    return { x, y };
  }

  function transformManifest(manifest, transform) {
    if (!['rotate90', 'reflectX', 'reflectY'].includes(transform)) throw new Error(`Unsupported transform: ${transform}`);
    const result = clone(manifest);
    result.lineage = result.lineage || { parentId: null, transforms: [], sources: [] };
    if (!result.lineage.parentId) result.lineage.parentId = manifest.id;
    result.lineage.transforms = [...(result.lineage.transforms || []), transform];
    result.primitives = result.primitives.map((primitive) => {
      const next = clone(primitive);
      if (next.type === "line") {
        next.a = transformPoint(next.a, transform);
        next.b = transformPoint(next.b, transform);
      } else {
        next.c = transformPoint(next.c, transform);
      }
      return next;
    });
    result.updatedAt = new Date().toISOString();
    result.contentHash = contentHash(result);
    return result;
  }

  function escapeXml(value) {
    return String(value).replace(/[<>&"']/g, (character) => ({
      '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
    })[character]);
  }

  function svgForManifest(input, options = {}) {
    const manifest = clone(input);
    manifest.updatedAt = new Date().toISOString();
    manifest.contentHash = contentHash(manifest);
    const validation = validateManifest(manifest);
    if (!validation.ok && !options.allowInvalid) throw new Error(validation.errors.join(" "));
    const geometry = manifest.geometry;
    const elements = manifest.primitives.map((primitive) => {
      const width = Number(primitive.strokeMm || geometry.defaultStrokeMm);
      if (primitive.type === "line") {
        const a = mapPoint(primitive.a, geometry);
        const b = mapPoint(primitive.b, geometry);
        return `<line id="${escapeXml(primitive.id)}" x1="${round(a.x)}" y1="${round(a.y)}" x2="${round(b.x)}" y2="${round(b.y)}" stroke="#000" stroke-width="${round(width)}" stroke-linecap="round"/>`;
      }
      const c = mapPoint(primitive.c, geometry);
      const radiusMm = Number(primitive.radius || 0.4) * (geometry.sizeMm - geometry.marginMm * 2) / GRID_MAX;
      if (primitive.type === "dot") return `<circle id="${escapeXml(primitive.id)}" cx="${round(c.x)}" cy="${round(c.y)}" r="${round(radiusMm)}" fill="#000"/>`;
      return `<circle id="${escapeXml(primitive.id)}" cx="${round(c.x)}" cy="${round(c.y)}" r="${round(radiusMm)}" fill="none" stroke="#000" stroke-width="${round(width)}"/>`;
    });
    const metadata = escapeXml(JSON.stringify({
      id: manifest.id,
      title: manifest.title,
      semantics: manifest.semantics,
      lineage: manifest.lineage,
      contentHash: manifest.contentHash,
      validation: validation.analysis,
    }));
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${geometry.sizeMm}mm" height="${geometry.sizeMm}mm" viewBox="0 0 ${geometry.sizeMm} ${geometry.sizeMm}" role="img" aria-labelledby="title desc">\n<title id="title">${escapeXml(manifest.title)}</title>\n<desc id="desc">${escapeXml(manifest.semantics.identity)}. Operation: ${escapeXml(manifest.semantics.operation)}.</desc>\n<metadata>${metadata}</metadata>\n<g fill="none">${elements.join("")}</g>\n</svg>`;
  }

  function refreshManifest(manifest) {
    const result = clone(manifest);
    result.updatedAt = new Date().toISOString();
    result.contentHash = contentHash(result);
    return result;
  }

  return {
    GRID_MAX,
    REQUIRED_SEMANTICS,
    analyse,
    clone,
    contentHash,
    defaultManifest,
    exampleManifest,
    mapPoint,
    refreshManifest,
    svgForManifest,
    transformManifest,
    validateManifest,
  };
});

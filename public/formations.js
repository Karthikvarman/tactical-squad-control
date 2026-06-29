
const Formations = {
  getOffsets(type, spacing) {
    const d = spacing || 130;

    switch (type.toLowerCase()) {
      case 'wedge':
        return [
          [0, 0],
          [-d * 0.8, -d * 0.8],
          [-d * 0.8, d * 0.8]
        ];
      case 'line':
        return [
          [0, 0],
          [0, -d],
          [0, d]
        ];
      case 'column':
        return [
          [0, 0],
          [-d, 0],
          [-d * 2, 0]
        ];
      case 'circle':
        const angleBeta = (2 * Math.PI) / 3;
        const angleGamma = (4 * Math.PI) / 3;
        const r = d * 0.8;
        return [
          [r, 0],
          [r * Math.cos(angleBeta), r * Math.sin(angleBeta)],
          [r * Math.cos(angleGamma), r * Math.sin(angleGamma)]
        ];
      default:
        return [[0,0], [-d, 0], [d, 0]];
    }
  },

  computePositions(type, center, heading, spacing) {
    const [cx, cy] = center;
    const offsets = this.getOffsets(type, spacing);
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);

    return offsets.map(([dx, dy]) => {
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      return [cx + rx, cy + ry];
    });
  }
};

window.Formations = Formations;

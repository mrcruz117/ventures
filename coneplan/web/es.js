const pies = (n) => `${Math.round(n).toLocaleString('en-US')} pies`;

export function crewSummaryEs(p) {
  const m = Object.fromEntries(p.measurements.map((x) => [x.label.replace(/ [A-C]( \/ [A-C])*$/, ''), x.value]));
  const rows = [];
  if (p.kind === 'sidewalk') {
    rows.push(['Acera cerrada (closed sidewalk)', pies(m['Closed sidewalk length'])]);
    if (m['Temporary walkway width']) rows.push(['Paso peatonal temporal, ancho (walkway width)', '60 pulgadas (mínimo 48)']);
    else rows.push(['Desvío peatonal (detour)', 'Cruzar la calle y regresar por los cruces peatonales']);
    rows.push(['Barricada peatonal, altura (barricade height)', 'mínimo 32 pulgadas']);
    return { rows, signs: p.signs.map((s) => [s.code, s.text]) };
  }
  rows.push(['Transición (taper)', pies(m['Taper (L)'])]);
  rows.push(['Espacio de protección (buffer space)', pies(m['Buffer space'])]);
  rows.push(['Área de trabajo (work area)', pies(m['Work area'])]);
  rows.push(['Transición final (downstream taper)', pies(m['Downstream taper'])]);
  rows.push(['Conos en la transición: uno cada', pies(m['Cone spacing in taper'])]);
  rows.push(['Conos en el resto de la zona: uno cada', pies(m['Cone spacing along buffer and work area'])]);
  const dev = p.equipment.find((e) => e.item.startsWith('Cones or drums'));
  if (dev) rows.push(['Conos o tambores (cones or drums)', String(dev.qty)]);
  const fl = p.equipment.find((e) => e.item.startsWith('Flagger'));
  if (fl) rows.push(['Abanderados (flaggers)', String(fl.qty)]);
  const signs = p.signs.map((s) => [s.code, `${pies(s.distanceBeforeTaper)} antes de la transición`]);
  return { rows, signs };
}

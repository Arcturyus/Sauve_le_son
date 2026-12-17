const inks = ['#ea5133', '#f78b32', '#ffc042', '#2a9990', '#24374b']

// Each stripe follows the same pair of curves, offset like a printed ribbon.
function side(mirrored) {
  const shape = 'M-15 5 C145 5, 194 93, 332 93 H505'
  return `<svg class="ribbon ${mirrored ? 'right' : 'left'}" viewBox="0 0 520 163" preserveAspectRatio="none">
    <g fill="none" stroke-width="12.4">
      ${inks.map((color,i)=>`<path d="${shape}" stroke="${color}" transform="translate(0 ${12*i+4})"/>`).join('')}
    </g>
  </svg>`
}

const bursts = `<svg class="bursts" viewBox="0 0 100 90">
  <path fill="#ed542f" d="M60 4 Q61 28 83 30 Q62 32 60 56 Q57 32 36 30 Q57 28 60 4"/>
  <path fill="#213348" d="M27 37 Q28 52 41 53 Q28 54 27 69 Q26 54 13 53 Q26 52 27 37"/>
  <path fill="#f3a528" d="M83 56 Q84 66 93 67 Q84 68 83 78 Q82 68 73 67 Q82 66 83 56"/>
</svg>`

export function ribbons() {
  return `${side(false)}${side(true)}<div class="sparkles">${bursts}${bursts}</div>`
}

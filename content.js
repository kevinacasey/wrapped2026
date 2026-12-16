// Photo order, titles, and optional locations come from photos/<month>/titles.txt.
window.WRAPPED = {
  year: '2026',
  slideDuration: 2600, // Plus a 300 ms fade: about 2.9 seconds per photo.
  music: { source: null, volume: 0.25 },
  months: [
    { id: 'january', label: 'January', short: 'Jan', color: '#2963b5', font: "'Bodoni Moda', Georgia, serif", style: 'normal', weight: 600 },
    { id: 'february', label: 'February', short: 'Feb', color: '#b9447d', font: "'Caveat', cursive", style: 'normal', weight: 700 },
    { id: 'march', label: 'March', short: 'Mar', color: '#577d32', font: "'Fraunces', Georgia, serif", style: 'italic', weight: 600 },
    { id: 'april', label: 'April', short: 'Apr', color: '#19814f', font: "'DM Sans', Arial, sans-serif", style: 'normal', weight: 700 },
    { id: 'may', label: 'May', short: 'May', color: '#9b5686', font: "'Bodoni Moda', Georgia, serif", style: 'italic', weight: 600 },
    { id: 'june', label: 'June', short: 'Jun', color: '#a16a19', font: "'Fraunces', Georgia, serif", style: 'normal', weight: 600 },
    { id: 'july', label: 'July', short: 'Jul', color: '#be473a', font: "'DM Sans', Arial, sans-serif", style: 'italic', weight: 700 },
    { id: 'august', label: 'August', short: 'Aug', color: '#b86025', font: "'Caveat', cursive", style: 'normal', weight: 600 },
    { id: 'september', label: 'September', short: 'Sep', color: '#857019', font: "Georgia, serif", style: 'italic', weight: 400 },
    { id: 'october', label: 'October', short: 'Oct', color: '#bb5528', font: "'Fraunces', Georgia, serif", style: 'italic', weight: 700 },
    { id: 'november', label: 'November', short: 'Nov', color: '#815546', font: "Georgia, serif", style: 'normal', weight: 400 },
    { id: 'december', label: 'December', short: 'Dec', color: '#247264', font: "'DM Sans', Arial, sans-serif", style: 'normal', weight: 700 },
  ],
  willow: { id: 'willow', label: 'Willow', color: '#a84c7a', font: "'Caveat', cursive", style: 'normal', weight: 700 },
}

// Captions and photos are built from photos/<chapter>/titles.txt.
// This file controls the story's wording and the optional replacement song.
window.WRAPPED = {
  year: '2026',
  title: 'Our year, on repeat.',
  dedication: 'For my favorite person.',
  ending: 'More of this. More of us.',
  music: { source: null, title: 'Our little soundtrack', volume: 0.25 },
  chapters: [
    { id: 'meals', label: 'Meals', kicker: 'The good stuff', headline: ['A year', 'at the', 'table.'], note: 'The meals. The company. The memories.', color: 'orange' },
    { id: 'trips', label: 'Trips', kicker: 'Out of office, together', headline: ['A little', 'further', 'together.'], note: 'The places that became part of our story.', color: 'blue' },
    { id: 'willow', label: 'Willow', kicker: 'Our favorite little roommate', headline: ['The year,', 'according', 'to Willow.'], note: 'A whole chapter for a very important cat.', color: 'pink' },
    { id: 'events', label: 'Events', kicker: 'Worth circling on the calendar', headline: ['The days', 'we made', 'memories.'], note: 'The occasions, big and small.', color: 'lime' },
  ],
}

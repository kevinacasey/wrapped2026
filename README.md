# 2026 Wrapped!!!

Website: https://kevinacasey.github.io/wrapped2026/

Start plays January through December. A month button starts at that month; Willow plays separately. Photos fade about every 2.9 seconds. Prev/Next change photos immediately, Pause stops the slideshow, and Home returns to the calendar. December ends at Stats. Music starts from the first Start/month click.

## Photos and captions

Put photos in `photos/january/` through `photos/december/`, or `photos/willow/`. Name them `jan1.jpg`, `jan2.jpg`, `feb1.jpg`, etc. Photos play in numeric filename order: jan1, jan2, jan10.

The `captions.csv` file in the project root is prefilled with your photo filenames. Enter captions in its caption column:

```csv
filename,caption,location
jan1,Your first caption,
jan2,"A caption, including a comma","Boston, MA"
feb1.jpg,Another caption,
willow1,Willow,
```

The required columns are `filename` and `caption`. `location` is optional; when supplied, it animates onto the photo as plain text. Captions appear below photos.

- Filenames work with or without an extension, regardless of capitalization.
- Quote text containing commas; spreadsheet software does this when exporting CSV.
- CSV row order does not change photo order.
- For duplicate filenames in different months, use `january/image1.jpg`.
- Missing captions leave the photo unlabeled.

Build the website copies:

```powershell
python -m pip install -r requirements-tools.txt
python tools/build_gallery.py
```

For HEIC files, also install `pillow-heif`. The builder fixes orientation, resizes copies, and strips embedded metadata. Originals remain local; generated copies, captions, and any locations are public.

Commit and push the CSV files, `assets/gallery.json`, `assets/photos/`, and any `assets/audio/` files to update GitHub Pages.

## Monthly soundtracks

Put one soundtrack in each month folder, using its abbreviation:

```text
photos/january/jan_song.mp3
photos/february/feb_song.mp3
photos/march/mar_song.mp3
```

Use jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, or dec. Willow can use `photos/willow/willow_song.mp3`. Full names such as `february_song.mp3` also work. MP3 or M4A is recommended; WAV, AAC, OGG, Opus, and FLAC are recognized when the browser can decode them.

Tracks loop during their month, continue across its photos, and restart when returning from another month. Mute persists between months. Months without a soundtrack use the original instrumental. Run the same gallery builder to publish added tracks; original files remain in their local folders.

## Stats

Edit `stats.csv` in the project root. Keep the stat names; enter values in the value column, including any units:

```csv
stat,value
states_traveled,"MA, NY, ME"
longest_bike_ride,48 miles
longest_walk,12 miles
furthest_destination,Your destination
total_miles_biked,
new_cities_visited,
trips_taken,
concerts_attended,
```

These are examples; the actual file starts blank. Stats appears after December and has its own button on Home. Unfilled values show "Not entered". Run the gallery builder after editing either CSV or adding soundtracks.

April's `apr2.MP4` stays local and is excluded from the slideshow.

## Preview

```powershell
python -m http.server 5196 --bind 127.0.0.1
```

Open http://127.0.0.1:5196. Until any real photos are built, labeled test illustrations are used. Adding real photos disables all test images. Edit `content.js` for colors, timing, or a replacement music file.

## Checks

```powershell
python -m unittest discover -s tests -p "test_*.py"
npm install
npx playwright install chromium
npm test
```
